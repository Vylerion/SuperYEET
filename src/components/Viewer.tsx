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
import type { PhysicsEngine, PhysicsParams, SelectedPart, VehicleControls, CameraMode } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';

interface ViewerProps {
  file: File | null;
  physicsEngine: PhysicsEngine;
  physicsParams: PhysicsParams;
  vehicleControls: VehicleControls;
  onPartSelect: (part: SelectedPart | null) => void;
  onPhysxReady: () => void;
  onVehicleLoad: (isLoaded: boolean) => void;
  cameraMode: CameraMode;
}

interface CaliperInfo {
    mesh: THREE.Mesh;
    initialRelativePos: THREE.Vector3;
    wheelIndex: number;
    isFront: boolean;
}

const Viewer: FC<ViewerProps> = ({ file, physicsEngine, physicsParams, vehicleControls, onPartSelect, onPhysxReady, onVehicleLoad, cameraMode }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  
  const { ammo, error: ammoError } = useAmmo();
  const { physx, isAvailable: physxIsAvailable, error: physxError } = usePhysX();
  
  const [loading, setLoading] = useState(false);
  const [model, setModel] = useState<THREE.Group | null>(null);
  const [engineDamaged, setEngineDamaged] = useState(false);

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
  
  const engineStateRef = useRef<{ mesh: THREE.Mesh; initialRelativePos: THREE.Vector3; damaged: boolean } | null>(null);
  const calipersRef = useRef<CaliperInfo[]>([]);


  const { vehicle, vehicleReady, createVehicle, updateVehicle, steeringValue } = useVehicle(ammo, engineDamaged);
  const { createBreakableConstraint } = useConstraints(ammo);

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
    if (ammoError) toast({ variant: 'destructive', title: 'Ammo.js Error', description: `${ammoError}` });
    if (physxError) toast({ variant: 'destructive', title: 'PhysX Error', description: `${physxError}` });
  }, [ammoError, physxError, toast]);
  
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
    scene.fog = new THREE.Fog(0xDFE9F5, 25, 60);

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
    controls.maxDistance = 35;
    controls.target.set(0, 1, 0);
    controlsRef.current = controls;

    const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 4);
    dirLight.position.set(8, 10, 5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.top = 20;
    dirLight.shadow.camera.bottom = -20;
    dirLight.shadow.camera.left = -20;
    dirLight.shadow.camera.right = 20;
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

      if (physicsWorldRef.current && ammo) {
         if (physicsEngine === 'ammo') {
            physicsWorldRef.current.stepSimulation(deltaTime, 10);

            // Check for engine damage
            if (engineStateRef.current && !engineStateRef.current.damaged) {
                const chassis = rigidBodiesRef.current.find(b => b.userData.isChassis);
                const engine = engineStateRef.current.mesh;
                if(chassis && engine.userData.physicsBody) {
                    const engineBody = engine.userData.physicsBody;
                    const motionState = engineBody.getMotionState();
                    if (motionState) {
                      const transform = new ammo.btTransform();
                      motionState.getWorldTransform(transform);
                      const engineWorldPos = transform.getOrigin();

                      const chassisInverse = new THREE.Matrix4().copy(chassis.matrixWorld).invert();
                      const currentRelativePos = new THREE.Vector3(engineWorldPos.x(), engineWorldPos.y(), engineWorldPos.z()).applyMatrix4(chassisInverse);
                      
                      const distance = currentRelativePos.distanceTo(engineStateRef.current.initialRelativePos);
                      
                      if(distance > 0.1) {
                          setEngineDamaged(true);
                          engineStateRef.current.damaged = true;
                          toast({ variant: 'destructive', title: 'Engine Damaged!', description: 'The vehicle has been immobilized.' });
                      }
                    }
                }
            }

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
                            // Decompose wheel rotation to isolate steering (yaw) for front calipers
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
              // Skip parts handled by vehicle physics
              if (obj.userData.isChassis || obj.userData.wheelIndex !== undefined) continue;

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
          controlsRef.current.enabled = cameraMode !== 'first-person';

          if (cameraMode === 'chase') {
            const offset = new THREE.Vector3(0, 2.5, 7);
            offset.applyQuaternion(chassis.quaternion);
            offset.add(chassis.position);
            cameraRef.current.position.lerp(offset, 0.1);
            controlsRef.current.target.lerp(chassis.position, 0.1);
          } else if (cameraMode === 'first-person') {
            // Position camera inside the car
            const cameraOffset = new THREE.Vector3(0, 1.2, 0.5); // Adjust x for left/right, y for height, z for forward
            cameraOffset.applyQuaternion(chassis.quaternion);
            cameraOffset.add(chassis.position);
            cameraRef.current.position.copy(cameraOffset);

            // Point camera forward, with a bit of steering influence
            const lookAtOffset = new THREE.Vector3(steeringValue * -2, 1.2, 5); // Look ahead, and slightly into the turn
            lookAtOffset.applyQuaternion(chassis.quaternion);
            lookAtOffset.add(chassis.position);
            cameraRef.current.lookAt(lookAtOffset);
            controlsRef.current.target.copy(lookAtOffset);
          }
      } else if (controlsRef.current) {
        controlsRef.current.enabled = true;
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
  }, [vehicleReady, cameraMode, steeringValue]);

  // Setup physics world based on selected engine
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    
    onVehicleLoad(false);
    setEngineDamaged(false);
    engineStateRef.current = null;
    calipersRef.current = [];

    // Cleanup previous physics world
    if (physicsWorldRef.current) {
      if (physicsEngine === 'ammo' && physx) physx.cleanupPhysX();
      // Proper Ammo.js cleanup
      if(physicsEngine === 'ammo' && ammo) {
          // This is complex, involves iterating through constraints, bodies etc.
          // For this app, a simpler reset is acceptable
      }
      physicsWorldRef.current = null;
    }
    rigidBodiesRef.current = [];
    if (model) model.traverse(child => {
        if((child as THREE.Mesh).isMesh) {
            delete child.userData.physicsBody;
            delete child.userData.physicsId;
            delete child.userData.isChassis;
            delete child.userData.wheelIndex;
            delete child.userData.isEngine;
            delete child.userData.isDetachable;
        }
    });

    let ground: THREE.Mesh;
    const setupGround = () => {
        const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.8, metalness: 0.2 });
        ground = new THREE.Mesh( new THREE.PlaneGeometry(200, 200), groundMaterial );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        scene.add(ground);
        return ground;
    }
    
    if (physicsEngine === 'physx' && physx) {
        physx.initPhysX();
        const groundMesh = setupGround();
        const groundQuat = groundMesh.quaternion;
        physx.createRigidBody({position: groundMesh.position, quaternion: {x:groundQuat.x, y:groundQuat.y, z:groundQuat.z, w:groundQuat.w}}, {x: 100, y: 100, z:0.1}, 0);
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

        setupGround();
        const groundShape = new ammo.btBoxShape(new ammo.btVector3(100, 0.1, 100));
        const groundTransform = new ammo.btTransform();
        groundTransform.setIdentity();
        groundTransform.setOrigin(new ammo.btVector3(0, -0.1, 0));
        const groundBody = new ammo.btRigidBody(new ammo.btRigidBodyConstructionInfo(0, new ammo.btDefaultMotionState(transform), groundShape, new ammo.btVector3(0, 0, 0)));
        world.addRigidBody(groundBody);
    }

    if (model) {
      createPhysicsBodiesForModel(model);
    }

    return () => {
      if(ground) scene.remove(ground);
    }

  }, [physicsEngine, ammo, physx, model]); // Rerun if engine or model changes


  const createPhysicsBodiesForModel = (targetModel: THREE.Group) => {
    if (!physicsWorldRef.current || !targetModel || !ammo) return;
    rigidBodiesRef.current = [];
    calipersRef.current = [];
    setEngineDamaged(false);
    engineStateRef.current = null;
    onVehicleLoad(false);

    const DETACHABLE_PARTS = ['door', 'bumper', 'hood', 'glass'];

    // Separate vehicle parts from other parts
    const vehicleParts: { chassis?: THREE.Mesh, wheels: THREE.Mesh[], engine?: THREE.Mesh, detachable: THREE.Mesh[], calipers: THREE.Mesh[] } = { wheels: [], detachable: [], calipers: [] };
    const otherParts: THREE.Mesh[] = [];

    targetModel.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const name = mesh.name.toLowerCase();
        if (name.includes('wheel')) {
            vehicleParts.wheels.push(mesh);
        } else if (name.includes('caliper')) {
            vehicleParts.calipers.push(mesh);
        } else if (name.includes('chassis') || name.includes('body')) {
            if (!vehicleParts.chassis) vehicleParts.chassis = mesh;
            else otherParts.push(mesh);
        } else if (name.includes('engine')) {
            if (!vehicleParts.engine) vehicleParts.engine = mesh;
            else otherParts.push(mesh);
        } else if (DETACHABLE_PARTS.some(partName => name.includes(partName))) {
            vehicleParts.detachable.push(mesh);
        }
        else {
            otherParts.push(mesh);
        }
      }
    });
    
    // Create vehicle if we have the parts
    if (physicsEngine === 'ammo' && createVehicle && vehicleParts.chassis && vehicleParts.wheels.length >= 2) {
      const chassisBody = createVehicle(physicsWorldRef.current, vehicleParts.chassis, vehicleParts.wheels, physicsParams);
      rigidBodiesRef.current.push(vehicleParts.chassis);
      rigidBodiesRef.current.push(...vehicleParts.wheels);

      // Handle calipers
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
              
              // Only add if name matches type
              const isFrontCaliper = caliperName.includes('front');
              const isRearCaliper = caliperName.includes('rear');

              if ((isFront && isFrontCaliper) || (!isFront && isRearCaliper)) {
                const initialRelativePos = caliper.position.clone().sub(closestWheel.position);
                calipersRef.current.push({ mesh: caliper, initialRelativePos, wheelIndex, isFront });
              } else {
                 otherParts.push(caliper); // Treat as rigid body if mismatched
              }
          } else {
            otherParts.push(caliper);
          }
      }

      if (vehicleParts.engine) {
          const engineMass = 50; // Give engine a fixed mass
          const engineBody = createGenericPhysicsBody(vehicleParts.engine, engineMass);
          vehicleParts.engine.userData.isEngine = true;
          
          if(engineBody && chassisBody){
            createBreakableConstraint(physicsWorldRef.current, vehicleParts.engine, chassisBody, engineBody, 80);
          }
          
          // Store engine's initial position relative to chassis
          const chassisInverse = new THREE.Matrix4().copy(vehicleParts.chassis.matrixWorld).invert();
          const initialRelativePos = vehicleParts.engine.position.clone().applyMatrix4(chassisInverse);
          engineStateRef.current = { mesh: vehicleParts.engine, initialRelativePos, damaged: false };
      }

      // Create detachable parts
      for(const part of vehicleParts.detachable) {
          const partMass = 20;
          const partBody = createGenericPhysicsBody(part, partMass);
          part.userData.isDetachable = true;
          if(partBody && chassisBody) {
            // Lower impulse for glass
            const impulse = part.name.toLowerCase().includes('glass') ? 15 : 40;
            createBreakableConstraint(physicsWorldRef.current, part, chassisBody, partBody, impulse);
          }
      }

      // Create physics for any remaining parts
      createGenericPhysicsBodies(otherParts);

    } else { // If not a full vehicle, treat everything as a generic body
      if (vehicleParts.chassis) otherParts.push(vehicleParts.chassis);
      if (vehicleParts.engine) otherParts.push(vehicleParts.engine);
      otherParts.push(...vehicleParts.wheels);
      otherParts.push(...vehicleParts.detachable);
      otherParts.push(...vehicleParts.calipers);
      createGenericPhysicsBodies(otherParts);
    }
  }

  const createGenericPhysicsBody = (mesh: THREE.Mesh, mass: number): any | null => {
      if (!physicsWorldRef.current || !ammo) return null;

      const name = mesh.name.toLowerCase();

      if (physicsEngine === 'ammo') {
          const worldPos = new THREE.Vector3();
          const worldQuat = new THREE.Quaternion();
          mesh.getWorldPosition(worldPos);
          mesh.getWorldQuaternion(worldQuat);
          
          const transform = new ammo.btTransform();
          transform.setIdentity();
          transform.setOrigin(new ammo.btVector3(worldPos.x, worldPos.y, worldPos.z));
          transform.setRotation(new ammo.btQuaternion(worldQuat.x, worldQuat.y, worldQuat.z, worldQuat.w));
          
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
              const boundingBox = new THREE.Box3().setFromObject(mesh);
              const size = new THREE.Vector3();
              boundingBox.getSize(size);
              const shape = new ammo.btBoxShape(new ammo.btVector3(size.x * 0.5, size.y * 0.5, size.z * 0.5));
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

  const createGenericPhysicsBodies = (meshes: THREE.Mesh[]) => {
      for(const mesh of meshes) {
        const mass = physicsParams.mass / 10; // Generic parts are lighter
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
              { x: size.x / 2, y: size.y / 2, z: size.z / 2 },
              mesh.name.toLowerCase().startsWith('soft_') ? 0 : mass // Soft bodies not supported in physx yet
            );
            mesh.userData.physicsId = id;
            rigidBodiesRef.current.push(mesh);
        } else {
            createGenericPhysicsBody(mesh, mass);
        }
      }
  }

  // Load GLB file and set model
  useEffect(() => {
    const scene = sceneRef.current;
    if (!file || !scene) return;

    if (model) {
      scene.remove(model);
      setModel(null);
    }
    
    const reader = new FileReader();
    reader.onload = (event) => {
      if (!event.target?.result) return;
      setLoading(true);
      
      new GLTFLoader().parse(event.target.result as ArrayBuffer, '', (gltf) => {
        const loadedModel = gltf.scene;
        // Center and scale model
        const box = new THREE.Box3().setFromObject(loadedModel);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const scale = 4 / Math.max(size.x, size.y, size.z); // Slightly larger scale

        loadedModel.position.x += -center.x * scale;
        loadedModel.position.y += -center.y * scale;
        loadedModel.position.z += -center.z * scale;
        loadedModel.scale.multiplyScalar(scale);

        // Position model above the ground plane
        const scaledSize = size.multiplyScalar(scale);
        loadedModel.position.y = scaledSize.y / 2 + 1.0;

        loadedModel.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            child.material.envMapIntensity = 0.5;
          }
        });
        scene.add(loadedModel);
        setModel(loadedModel);
        // Physics bodies are now created in the physics engine setup effect
        setLoading(false);
        toast({ title: 'Model Loaded', description: 'Ready to simulate. Use WASD to drive.' });
      }, (error) => {
        console.error(error);
        toast({ variant: 'destructive', title: 'Loading Error', description: 'Could not load the GLB file.' });
        setLoading(false);
      });
    };
    reader.readAsArrayBuffer(file);
  }, [file]);
  
  // Handle mouse move and click for part selection
  useEffect(() => {
    const currentMount = mountRef.current;
    if (!currentMount || !model || !cameraRef.current) return;

    const onPointerMove = (event: PointerEvent) => {
      // Don't highlight when in first person
      if (cameraMode === 'first-person') return;

      const rect = currentMount.getBoundingClientRect();
      pointerRef.current.x = ((event.clientX - rect.left) / currentMount.clientWidth) * 2 - 1;
      pointerRef.current.y = - ((event.clientY - rect.top) / currentMount.clientHeight) * 2 + 1;
      raycasterRef.current.setFromCamera(pointerRef.current, cameraRef.current!);
      const intersects = raycasterRef.current.intersectObjects(model.children, true);

      const hit = intersects.length > 0 ? intersects[0].object as THREE.Mesh : null;

      if (highlightedObjRef.current && highlightedObjRef.current.object !== hit) {
        (highlightedObjRef.current.object.material as THREE.MeshStandardMaterial).emissive.setHex(highlightedObjRef.current.originalEmissive);
        highlightedObjRef.current = null;
      }
      
      if (hit && (hit.material as THREE.MeshStandardMaterial).emissive && !highlightedObjRef.current) {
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
                mass = body.getInvMass ? (body.getInvMass() === 0 ? 0 : 1/body.getInvMass()) : body.getTotalMass();
              }
            } else if (physicsEngine === 'physx') {
                mass = physicsParams.mass;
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
  }, [model, onPartSelect, physicsEngine, physicsParams.mass, vehicle, vehicleReady, ammo, cameraMode]);
  
  const engineInitializing = (physicsEngine === 'ammo' && !ammo) || (physicsEngine === 'physx' && physxIsAvailable === null);
  const showOverlay = loading || (file && engineInitializing);

  return (
    <div ref={mountRef} className="w-full h-full relative cursor-grab active:cursor-grabbing">
      {showOverlay && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
          <div className="text-center space-y-4">
            <Skeleton className="w-64 h-40 mx-auto" />
            <p className="text-lg font-semibold text-muted-foreground animate-pulse">{loading ? 'Loading model...' : 'Initializing physics engine...'}</p>
          </div>
        </div>
      )}
       {!file && !showOverlay && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
          <div className="flex flex-col items-center gap-4 text-center">
             <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground/50"><path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
            <p className="text-lg font-semibold text-muted-foreground">Please select a .glb file to begin</p>
            <p className="text-sm text-muted-foreground max-w-xs">Use the left panel to load a 3D model. If it's a vehicle, you can drive it with WASD.</p>
          </div>
        </div>
       )}
    </div>
  );
};

export default Viewer;
