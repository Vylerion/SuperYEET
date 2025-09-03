
'use client';
import type { FC } from 'react';
import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useToast } from "@/hooks/use-toast";
import { useAmmo } from '@/hooks/useAmmo';
import { usePhysX } from '@/hooks/usePhysX';
import { useVehicle } from '@/hooks/useVehicle';
import { useConstraints } from '@/hooks/useConstraints';
import type { PhysicsEngine, PhysicsParams, SelectedPart, VehicleControls } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, Upload } from 'lucide-react';
import { Progress } from './ui/progress';

interface ViewerProps {
  mapFile: File | null;
  vehicleFile: File | null;
  physicsEngine: PhysicsEngine;
  physicsParams: PhysicsParams;
  vehicleControls: VehicleControls;
  onPartSelect: (part: SelectedPart | null) => void;
  onPhysxReady: () => void;
  onVehicleLoad: (isLoaded: boolean) => void;
  onAmmoError: () => void;
  onEngineLoadProgress: (progress: number) => void;
  engineLoadingProgress: number;
}

interface CaliperInfo {
    mesh: THREE.Mesh;
    initialRelativePos: THREE.Vector3;
    wheelIndex: number;
    isFront: boolean;
}

const GROUND_PLANE_NAME = 'default_ground_plane';

const Viewer: FC<ViewerProps> = ({ mapFile, vehicleFile, physicsEngine, physicsParams, vehicleControls, onPartSelect, onPhysxReady, onVehicleLoad, onAmmoError, onEngineLoadProgress, engineLoadingProgress }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  
  const { ammo, error: ammoError, isLoaded: ammoIsLoaded } = useAmmo();
  const { physx, isAvailable: physxIsAvailable, isLoaded: physxIsLoaded, error: physxError } = usePhysX();
  
  const [loading, setLoading] = useState<{map: boolean, vehicle: boolean}>({map: false, vehicle: false});
  const [mapModel, setMapModel] = useState<THREE.Group | null>(null);
  const [vehicleModel, setVehicleModel] = useState<THREE.Group | null>(null);

  const sceneRef = useRef<THREE.Scene>();
  const rendererRef = useRef<THREE.WebGLRenderer>();
  const cameraRef = useRef<THREE.PerspectiveCamera>();
  const controlsRef = useRef<OrbitControls>();
  const raycasterRef = useRef(new THREE.Raycaster());
  const pointerRef = useRef(new THREE.Vector2());
  const highlightedObjRef = useRef<{ object: THREE.Mesh, originalEmissive: number } | null>(null);

  const physicsWorldRef = useRef<any>(null);
  const rigidBodiesRef = useRef<THREE.Mesh[]>([]);
  const clockRef = useRef(new THREE.Clock());
  
  const calipersRef = useRef<CaliperInfo[]>([]);


  const { vehicle, vehicleReady, createVehicle, updateVehicle, cleanupVehicle } = useVehicle(ammo);
  
  useEffect(() => {
    onEngineLoadProgress(0); // Reset on engine change
  }, [physicsEngine, onEngineLoadProgress]);

  useEffect(() => {
    let loaded = false;
    if (physicsEngine === 'ammo') {
      loaded = ammoIsLoaded;
    } else if (physicsEngine === 'physx') {
      loaded = physxIsLoaded;
    }
    onEngineLoadProgress(loaded ? 100 : 50); // 50 for script loaded, 100 for instance ready
  }, [physicsEngine, ammoIsLoaded, physxIsLoaded, onEngineLoadProgress]);


  // Notify parent component if PhysX is available
  useEffect(() => {
    if (physxIsAvailable === true) {
      onPhysxReady();
    }
  }, [physxIsAvailable, onPhysxReady]);

  useEffect(() => {
    onVehicleLoad(vehicleReady);
  }, [vehicleReady, onVehicleLoad]);

  // Handle physics engine errors
  useEffect(() => {
    if (ammoError) {
      onAmmoError();
    }
    if (physxError) toast({ variant: 'destructive', title: 'PhysX Error', description: `${physxError}` });
  }, [ammoError, physxError, toast, onAmmoError]);
  
  // Update vehicle physics based on params
  useEffect(() => {
      if (vehicleReady && vehicle && updateVehicle) {
          updateVehicle(physicsParams, vehicleControls);
      }
  }, [physicsParams, vehicleControls, vehicleReady, vehicle, updateVehicle])

  // Initialize Three.js scene, camera, renderer, and controls
  useEffect(() => {
    const currentMount = mountRef.current;
    if (!currentMount) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0xDFE9F5);
    scene.fog = new THREE.Fog(0xDFE9F5, 25, 150);

    const camera = new THREE.PerspectiveCamera(50, currentMount.clientWidth / currentMount.clientHeight, 0.1, 1000);
    camera.position.set(6, 4, 10);
    cameraRef.current = camera;
    
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;
    currentMount.appendChild(renderer.domElement);
    
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.minDistance = 2;
    controls.maxDistance = 50;
    controls.target.set(0, 1, 0);
    controlsRef.current = controls;

    const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 4);
    dirLight.position.set(8, 10, 5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 4096;
    dirLight.shadow.mapSize.height = 4096;
    dirLight.shadow.camera.top = 30;
    dirLight.shadow.camera.bottom = -30;
    dirLight.shadow.camera.left = -30;
    dirLight.shadow.camera.right = 30;
    scene.add(dirLight);
    
    const hemiLight = new THREE.HemisphereLight(0xffffbb, 0x080820, 1);
    scene.add(hemiLight);

    const handleResize = () => {
        if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
        renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
        camera.aspect = mountRef.current.clientWidth / mountRef.current.clientHeight;
        camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', handleResize);

    const animate = () => {
      requestAnimationFrame(animate);
      const deltaTime = clockRef.current.getDelta();

      if (physicsWorldRef.current && (ammo || physx)) {
         if (physicsEngine === 'ammo' && ammo) {
            physicsWorldRef.current.stepSimulation(deltaTime, 10);

            // If vehicle exists, update it
            if(vehicleReady && vehicle) {
                const tm = vehicle.getChassisWorldTransform();
                const p = tm.getOrigin();
                const q = tm.getRotation();
                const chassis = rigidBodiesRef.current.find(b => b.userData.isChassis);
                if (chassis) {
                    chassis.position.set(p.x(), p.y(), p.z());
                    chassis.quaternion.set(q.x(), q.y(), q.z(), q.w());
                }

                for (let i = 0; i < vehicle.getNumWheels(); i++) {
                    vehicle.updateWheelTransform(i, true);
                    const wheelTm = vehicle.getWheelInfo(i).get_m_worldTransform();
                    const wheelP = wheelTm.getOrigin();
                    const wheelQ = wheelTm.getRotation();
                    const wheelMesh = rigidBodiesRef.current.find(b => b.userData.wheelIndex === i);
                    if(wheelMesh) {
                        wheelMesh.position.set(wheelP.x(), wheelP.y(), wheelP.z());
                        wheelMesh.quaternion.set(wheelQ.x(), wheelQ.y(), wheelQ.z(), wheelQ.w());
                    }

                    // Update caliper transform
                    const caliperInfo = calipersRef.current.find(c => c.wheelIndex === i);
                    if (caliperInfo) {
                        const wheelTransform = vehicle.getWheelInfo(i).get_m_worldTransform();
                        const wheelPosition = wheelTransform.getOrigin();
                        const wheelRotation = wheelTransform.getRotation();
                        const chassisQuat = new THREE.Quaternion(q.x(), q.y(), q.z(), q.w());

                        let finalCaliperQuat = chassisQuat;

                        if (caliperInfo.isFront) {
                            const wheelQuatTHREE = new THREE.Quaternion(wheelRotation.x(), wheelRotation.y(), wheelRotation.z(), wheelRotation.w());
                            const wheelEuler = new THREE.Euler().setFromQuaternion(wheelQuatTHREE, 'YZX');
                            
                            const steeringQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), wheelEuler.y);
                            
                            finalCaliperQuat = new THREE.Quaternion().copy(chassisQuat).multiply(steeringQuat);
                        }

                        caliperInfo.mesh.position.set(wheelPosition.x(), wheelPosition.y(), wheelPosition.z());
                        caliperInfo.mesh.quaternion.copy(finalCaliperQuat);
                        
                        const offset = caliperInfo.initialRelativePos.clone().applyQuaternion(finalCaliperQuat);
                        caliperInfo.mesh.position.add(offset);
                    }
                }
            }
            
            // General rigid body update (non-vehicle parts)
            for(const obj of rigidBodiesRef.current) {
              if (obj.userData.isVehiclePart) continue;

              const body = obj.userData.physicsBody;
              if (body && body.getMotionState) { // Is rigid body
                const motionState = body.getMotionState();
                if (motionState) {
                  const transform = new ammo.btTransform();
                  motionState.getWorldTransform(transform);
                  const pos = transform.getOrigin();
                  const quat = transform.getRotation();
                  obj.position.set(pos.x(), pos.y(), pos.z());
                  obj.quaternion.set(quat.x(), quat.y(), quat.z(), quat.w());
                }
              } else if(body && body.get_m_nodes) { // Is soft body
                  const geometry = obj.geometry;
                  const positionAttribute = geometry.getAttribute('position');
                  const softBodyNodes = body.get_m_nodes();
                  for (let j = 0, jl = softBodyNodes.count(); j < jl; j++) {
                      const node = softBodyNodes.at(j);
                      const nodePos = node.get_m_x();
                      positionAttribute.setXYZ(j, nodePos.x(), nodePos.y(), nodePos.z());
                  }
                  positionAttribute.needsUpdate = true;
                  geometry.computeVertexNormals();
              }
            }
            
         } else if (physicsEngine === 'physx' && physx) {
            physx.stepSimulation(deltaTime);
            for(const obj of rigidBodiesRef.current) {
                const id = obj.userData.physicsId;
                if(!id) continue;
                const transform = physx.getTransform(id);
                if (transform) {
                    obj.position.set(transform.position.x, transform.position.y, transform.position.z);
                    obj.quaternion.set(transform.quaternion.x, transform.quaternion.y, transform.quaternion.z, transform.quaternion.w);
                }
            }
         }
      }
      
      const chassis = rigidBodiesRef.current.find(b => b.userData.isChassis);
      if(cameraRef.current && controlsRef.current && vehicleReady && chassis) {
        const offset = new THREE.Vector3(0, 2.5, 7);
        offset.applyQuaternion(chassis.quaternion);
        offset.add(chassis.position);
        cameraRef.current.position.lerp(offset, 0.1);
        controlsRef.current.target.lerp(chassis.position, 0.1);
      }

      controlsRef.current.update();
      renderer.render(scene, cameraRef.current);
    };
    animate();
    
    return () => {
      window.removeEventListener('resize', handleResize);
      if (currentMount && renderer.domElement) {
        currentMount.removeChild(renderer.domElement);
      }
      if (physicsWorldRef.current) {
        if(physicsEngine === 'physx' && physx) physx.cleanupPhysX();
        physicsWorldRef.current = null;
      }
    };
  // PhysX/Ammo are added as deps to re-init GL aniamtion loop
  }, [vehicleReady, ammo, physx]);

  const removeGroundPlane = () => {
    const scene = sceneRef.current;
    if (!scene) return;
    
    const ground = scene.getObjectByName(GROUND_PLANE_NAME);
    if (ground) {
        // Remove from Three.js scene
        scene.remove(ground);
        // Remove from physics world
        if (ground.userData.physicsBody && physicsWorldRef.current) {
            physicsWorldRef.current.removeRigidBody(ground.userData.physicsBody);
        }
    }
  };


  const createGroundPlane = () => {
    const scene = sceneRef.current;
    if (!scene || scene.getObjectByName(GROUND_PLANE_NAME)) return;
    
    // Visual plane (optional, but good for debugging)
    const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(1000, 1000),
        new THREE.MeshStandardMaterial({ color: 0xcfcfcf, side: THREE.DoubleSide })
    );
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    plane.name = GROUND_PLANE_NAME;
    scene.add(plane);
    
    // Physics plane
    if (physicsEngine === 'ammo' && ammo) {
        const transform = new ammo.btTransform();
        transform.setIdentity();
        transform.setOrigin(new ammo.btVector3(0, 0, 0));
        const shape = new ammo.btStaticPlaneShape(new ammo.btVector3(0, 1, 0), 0);
        const motionState = new ammo.btDefaultMotionState(transform);
        const body = new ammo.btRigidBody(new ammo.btRigidBodyConstructionInfo(0, motionState, shape, new ammo.btVector3(0, 0, 0)));
        physicsWorldRef.current.addRigidBody(body);
        plane.userData.physicsBody = body;
    } else if (physicsEngine === 'physx' && physx) {
        const id = physx.createRigidBody(
            { position: { x: 0, y: 0, z: 0 }, quaternion: { x: 0, y: 0, z: 0, w: 1 } },
            { x: 500, y: 0.1, z: 500 }, // A thin, large box for the ground
            0 // Static object
        );
        plane.userData.physicsId = id;
    }
  };

  // Setup physics world based on selected engine
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    
    cleanupVehicle();
    onVehicleLoad(false);
    calipersRef.current = [];

    // Cleanup previous physics world
    if (physicsWorldRef.current) {
      if (physicsEngine === 'ammo' && physx) physx.cleanupPhysX();
      // Proper Ammo.js cleanup
      if(physicsEngine === 'ammo' && ammo) {
          // This is complex, involves iterating through constraints, bodies etc.
      }
      physicsWorldRef.current = null;
    }
    
    // Clear old physics data from meshes
    rigidBodiesRef.current.forEach(mesh => {
        delete mesh.userData.physicsBody;
        delete mesh.userData.physicsId;
        delete mesh.userData.isChassis;
        delete mesh.userData.wheelIndex;
        delete mesh.userData.isEngine;
        delete mesh.userData.isDetachable;
        delete mesh.userData.isVehiclePart;
    });
    rigidBodiesRef.current = [];


    if (physicsEngine === 'physx' && physx) {
        physx.initPhysX();
        physicsWorldRef.current = physx; // Store the module itself as the "world"
    } else if (physicsEngine === 'ammo' && ammo) {
        const collisionConfiguration = new ammo.btDefaultCollisionConfiguration();
        const dispatcher = new ammo.btCollisionDispatcher(collisionConfiguration);
        const overlappingPairCache = new ammo.btDbvtBroadphase();
        const solver = new ammo.btSequentialImpulseConstraintSolver();
        const world = new ammo.btSoftRigidDynamicsWorld(dispatcher, overlappingPairCache, solver, collisionConfiguration, new ammo.btSoftBodySolver());
        world.setGravity(new ammo.btVector3(0, -9.81, 0));
        world.getWorldInfo().set_m_gravity(new ammo.btVector3(0, -9.81, 0));
        physicsWorldRef.current = world;
    }

    // Create the ground plane as soon as the physics world is ready
    if (physicsWorldRef.current) {
        createGroundPlane();
    }

    if (mapModel) {
      createPhysicsBodiesForModel(mapModel, 'map');
    }
    if (vehicleModel) {
      createPhysicsBodiesForModel(vehicleModel, 'vehicle');
    }

  }, [physicsEngine, ammo, physx, mapModel, vehicleModel]);


  const createPhysicsBodiesForModel = (targetModel: THREE.Group, type: 'map' | 'vehicle') => {
    if (!physicsWorldRef.current || !targetModel || !(ammo || physx)) return;

    if (type === 'vehicle') {
        cleanupVehicle();
        onVehicleLoad(false);
        calipersRef.current = [];

        const DETACHABLE_PARTS = ['door', 'bumper', 'hood', 'glass', 'engine'];

        const vehicleParts: { chassis?: THREE.Mesh, wheels: THREE.Mesh[], other: THREE.Mesh[], calipers: THREE.Mesh[] } = { wheels: [], other: [], calipers: [] };

        targetModel.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.userData.isVehiclePart = true;
            const name = mesh.name.toLowerCase();
            if (name.includes('wheel')) {
                vehicleParts.wheels.push(mesh);
            } else if (name.includes('caliper')) {
                vehicleParts.calipers.push(mesh);
            } else if (name.includes('chassis') || name.includes('body')) {
                if (!vehicleParts.chassis) vehicleParts.chassis = mesh;
                else vehicleParts.other.push(mesh);
            } else if (DETACHABLE_PARTS.some(partName => name.includes(partName))) {
                vehicleParts.other.push(mesh);
            }
            else {
                vehicleParts.other.push(mesh);
            }
          }
        });
        
        if (physicsEngine === 'ammo' && ammo && createVehicle && vehicleParts.chassis && vehicleParts.wheels.length >= 2) {
          const chassisBody = createVehicle(physicsWorldRef.current, vehicleParts.chassis, vehicleParts.wheels, physicsParams);
          rigidBodiesRef.current.push(vehicleParts.chassis);
          rigidBodiesRef.current.push(...vehicleParts.wheels);

          // Attach other parts visually
          if (chassisBody) {
              vehicleParts.other.forEach(part => {
                  (vehicleParts.chassis as THREE.Mesh).attach(part);
              });
          }

          for (const caliper of vehicleParts.calipers) {
              const caliperName = caliper.name.toLowerCase();
              let closestWheel: THREE.Mesh | null = null;
              let minDistance = Infinity;
              for (const wheel of vehicleParts.wheels) {
                  const distance = caliper.position.distanceTo(wheel.position);
                  if (distance < minDistance) {
                      minDistance = distance;
                      closestWheel = wheel;
                  }
              }
              if (closestWheel && closestWheel.userData.wheelIndex !== undefined) {
                  const wheelIndex = closestWheel.userData.wheelIndex;
                  const isFront = vehicle.getWheelInfo(wheelIndex).get_m_bIsFrontWheel();
                  
                  const isFrontCaliper = caliperName.includes('front');
                  const isRearCaliper = caliperName.includes('rear');

                  if ((isFront && isFrontCaliper) || (!isFront && isRearCaliper)) {
                    const initialRelativePos = caliper.position.clone().sub(closestWheel.position);
                    calipersRef.current.push({ mesh: caliper, initialRelativePos, wheelIndex, isFront });
                  } else {
                     vehicleParts.other.push(caliper);
                  }
              } else {
                vehicleParts.other.push(caliper);
              }
          }

        } else { 
          const allMeshes = [vehicleParts.chassis, ...vehicleParts.wheels, ...vehicleParts.other, ...vehicleParts.calipers].filter(Boolean) as THREE.Mesh[];
          createGenericPhysicsBodies(allMeshes, true);
        }
    } else if (type === 'map') {
        const allMeshes: THREE.Mesh[] = [];
        targetModel.traverse(child => {
            if((child as THREE.Mesh).isMesh) allMeshes.push(child as THREE.Mesh);
        });
        createGenericPhysicsBodies(allMeshes, false);
    }
  }

  const createGenericPhysicsBody = (mesh: THREE.Mesh, mass: number): any | null => {
      if (!physicsWorldRef.current || !ammo) return null;
      const name = mesh.name.toLowerCase();

      if (physicsEngine === 'ammo') {
          const transform = new ammo.btTransform();
          transform.setIdentity();
          transform.setOrigin(new ammo.btVector3(mesh.position.x, mesh.position.y, mesh.position.z));
          transform.setRotation(new ammo.btQuaternion(mesh.quaternion.x, mesh.quaternion.y, mesh.quaternion.z, mesh.quaternion.w));
          
          let body;
          if (name.startsWith('soft_')) {
              const softBodyHelpers = new ammo.btSoftBodyHelpers();
              const softBody = softBodyHelpers.CreateFromTriMesh(
                  physicsWorldRef.current.getWorldInfo(),
                  mesh.geometry.attributes.position.array,
                  mesh.geometry.index.array,
                  mesh.geometry.index.count / 3,
                  true
              );
              const sbConfig = softBody.get_m_cfg();
              sbConfig.set_viterations(40);
              sbConfig.set_piterations(40);
              sbConfig.set_kDP(1 - physicsParams.softness);
              softBody.setTotalMass(mass, true);
              softBody.setPose(true, false);
              physicsWorldRef.current.addSoftBody(softBody, 1, -1);
              body = softBody;
          } else {
              const shape = new ammo.btBoxShape(new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()).multiplyScalar(0.5));
              const localInertia = new ammo.btVector3(0, 0, 0);
              if (mass > 0) shape.calculateLocalInertia(mass, localInertia);
              
              const motionState = new ammo.btDefaultMotionState(transform);
              const rbInfo = new ammo.btRigidBodyConstructionInfo(mass, motionState, shape, localInertia);
              const rigidBody = new ammo.btRigidBody(rbInfo);
              physicsWorldRef.current.addRigidBody(rigidBody);
              body = rigidBody;
          }
          mesh.userData.physicsBody = body;
          rigidBodiesRef.current.push(mesh);
          return body;
      }
      return null;
  }

  const createGenericPhysicsBodies = (meshes: THREE.Mesh[], isDynamic: boolean) => {
      for(const mesh of meshes) {
        const mass = isDynamic ? (physicsParams.mass / 10) : 0;
        if (physicsEngine === 'physx' && physx) {
            const worldPos = new THREE.Vector3();
            const worldQuat = new THREE.Quaternion();
            mesh.getWorldPosition(worldPos);
            mesh.getWorldQuaternion(worldQuat);

            const boundingBox = new THREE.Box3().setFromObject(mesh);
            const size = new THREE.Vector3();
            boundingBox.getSize(size);

            const id = physx.createRigidBody(
              { position: worldPos, quaternion: worldQuat },
              { x: size.x * 0.5, y: size.y * 0.5, z: size.z * 0.5 },
              mass
            );
            mesh.userData.physicsId = id;
            rigidBodiesRef.current.push(mesh);
        } else {
            createGenericPhysicsBody(mesh, mass);
        }
      }
  }

  const loadModel = (file: File, type: 'map' | 'vehicle') => {
      const scene = sceneRef.current;
      if (!file || !scene) return;
      
      const reader = new FileReader();
      reader.onload = (event) => {
        if (!event.target?.result) return;
        setLoading(prev => ({...prev, [type]: true}));
        
        new GLTFLoader().parse(event.target.result as ArrayBuffer, '', (gltf) => {
          const loadedModel = gltf.scene;

          if (type === 'vehicle') {
              // Reset old vehicle
              if (vehicleModel) scene.remove(vehicleModel);
              setVehicleModel(null);
              // Center and scale vehicle model
              const box = new THREE.Box3().setFromObject(loadedModel);
              const size = box.getSize(new THREE.Vector3());
              const center = box.getCenter(new THREE.Vector3());
              const scale = 4 / Math.max(size.x, size.y, size.z);
              loadedModel.scale.multiplyScalar(scale);
              loadedModel.position.x -= center.x * scale;
              loadedModel.position.y -= center.y * scale;
              loadedModel.position.z -= center.z * scale;
              loadedModel.position.y += 1.0;
          }

          if (type === 'map') {
              if (mapModel) scene.remove(mapModel);
              setMapModel(null);
              removeGroundPlane();
          }

          loadedModel.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              child.material.envMapIntensity = 0.5;
            }
          });
          scene.add(loadedModel);
          
          if(type === 'map') setMapModel(loadedModel);
          if(type === 'vehicle') setVehicleModel(loadedModel);

          setLoading(prev => ({...prev, [type]: false}));
        }, (error) => {
          console.error(error);
          toast({ variant: 'destructive', title: 'Loading Error', description: `Could not load the ${type} GLB file.` });
          setLoading(prev => ({...prev, [type]: false}));
        });
      };
      reader.readAsArrayBuffer(file);
  }

  useEffect(() => {
    if (mapFile) loadModel(mapFile, 'map');
  }, [mapFile]);

  useEffect(() => {
    if(vehicleFile) loadModel(vehicleFile, 'vehicle');
  }, [vehicleFile]);
  
  // Handle mouse move and click for part selection
  useEffect(() => {
    const currentMount = mountRef.current;
    const modelsToIntersect = [mapModel, vehicleModel].filter(m => m !== null) as THREE.Group[];
    if (!currentMount || !cameraRef.current) return;

    const onPointerMove = (event: PointerEvent) => {
      const rect = currentMount.getBoundingClientRect();
      pointerRef.current.x = ((event.clientX - rect.left) / currentMount.clientWidth) * 2 - 1;
      pointerRef.current.y = - ((event.clientY - rect.top) / currentMount.clientHeight) * 2 + 1;
      raycasterRef.current.setFromCamera(pointerRef.current, cameraRef.current!);
      
      const objectsToTest = modelsToIntersect.length > 0 ? modelsToIntersect : sceneRef.current?.children || [];
      const intersects = raycasterRef.current.intersectObjects(objectsToTest, true);

      const hit = intersects.length > 0 ? intersects[0].object as THREE.Mesh : null;

      if (highlightedObjRef.current && highlightedObjRef.current.object !== hit) {
        (highlightedObjRef.current.object.material as THREE.MeshStandardMaterial).emissive.setHex(highlightedObjRef.current.originalEmissive);
        highlightedObjRef.current = null;
      }
      
      if (hit && hit.material && (hit.material as THREE.MeshStandardMaterial).emissive && !highlightedObjRef.current) {
         highlightedObjRef.current = {
             object: hit,
             originalEmissive: (hit.material as THREE.MeshStandardMaterial).emissive.getHex()
         };
         (hit.material as THREE.MeshStandardMaterial).emissive.setHex(0xff8c00); // DarkOrange
      }
    };
    
    const onClick = () => {
        if (highlightedObjRef.current) {
            const part = highlightedObjRef.current.object;
            const name = part.name;
            let type: SelectedPart['type'] = 'other';
            if(part.userData.isChassis) type = 'chassis';
            else if (part.userData.wheelIndex !== undefined) type = 'wheel';
            else if (name.toLowerCase().startsWith('soft')) type = 'soft';
            else if (part.userData.isDetachable) type = 'detachable';
            else if (part.userData.isEngine) type = 'engine';
            else if (name.toLowerCase().includes('caliper')) type = 'caliper';
            else if (part.userData.physicsBody || part.userData.physicsId !== undefined) type = 'rigid';
            
            const body = part.userData.physicsBody;
            let mass = 0;
            if(physicsEngine === 'ammo' && ammo) {
              if (vehicleReady && vehicle && (type === 'chassis' || type === 'wheel')) {
                 mass = vehicle.getRigidBody().getMass();
                 if(type === 'wheel') mass = 0; // Wheels don't have separate mass in this sim
              } else if(body) {
                const invMass = body.getInvMass ? body.getInvMass() : 0;
                mass = invMass === 0 ? 0 : 1/invMass;
              }
            } else if (physicsEngine === 'physx') {
                mass = physicsParams.mass; // Fallback for PhysX
            }
            
            onPartSelect({ name, type, mass });
        } else {
            onPartSelect(null);
        }
    };

    currentMount.addEventListener('pointermove', onPointerMove);
    currentMount.addEventListener('click', onClick);
    return () => {
      currentMount.removeEventListener('pointermove', onPointerMove);
      currentMount.removeEventListener('click', onClick);
      if (highlightedObjRef.current) {
         (highlightedObjRef.current.object.material as THREE.MeshStandardMaterial).emissive.setHex(highlightedObjRef.current.originalEmissive);
      }
    };
  }, [mapModel, vehicleModel, onPartSelect, physicsEngine, physicsParams.mass, vehicle, vehicleReady, ammo, physx]);
  
  const showLoadingOverlay = loading.map || loading.vehicle;
  const showInitialMessage = !vehicleFile && !loading.vehicle;
  const showAmmoError = physicsEngine === 'ammo' && ammoError;
  const showProgressBar = engineLoadingProgress > 0 && engineLoadingProgress < 100;

  return (
    <div ref={mountRef} className="w-full h-full relative cursor-grab active:cursor-grabbing">
      {(showLoadingOverlay || showInitialMessage || showAmmoError) && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10 p-4">
          <div className="text-center space-y-4 max-w-md">
            {showAmmoError ? (
                <>
                    <AlertCircle className="w-16 h-16 text-destructive mx-auto" />
                    <h3 className="text-xl font-semibold text-destructive">Physics Engine Failed to Load</h3>
                    <p className="text-sm text-muted-foreground">
                        Could not initialize the Ammo.js physics engine. Please ensure the required 
                        <code className="font-mono bg-muted p-1 rounded-sm">ammo.wasm.wasm</code> file is present in the 
                        <code className="font-mono bg-muted p-1 rounded-sm">public/ammo/</code> directory.
                    </p>
                </>
            ) : showInitialMessage ? (
                 <>
                    <Upload className="w-16 h-16 text-muted-foreground/50 mx-auto" />
                    <h3 className="text-xl font-semibold text-muted-foreground">Load a Vehicle to Begin</h3>
                    <p className="text-sm text-muted-foreground">Use the panel on the left to load a .glb vehicle file. You can optionally load a map as well.</p>
                 </>
            ) : (
                <>
                    <Skeleton className="w-64 h-40 mx-auto" />
                    <p className="text-lg font-semibold text-muted-foreground animate-pulse">
                        {loading.map ? 'Loading map...' : 'Loading vehicle...'}
                    </p>
                </>
            )}
          </div>
        </div>
      )}
      {showProgressBar && (
        <div className="absolute bottom-0 left-0 right-0 p-4 z-20">
            <Progress value={engineLoadingProgress} className="w-full" />
            <p className="text-center text-sm text-muted-foreground mt-2">Initializing physics engine...</p>
        </div>
      )}
    </div>
  );
};

export default Viewer;
