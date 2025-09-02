'use client';
import type { FC } from 'react';
import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useToast } from "@/hooks/use-toast";
import { useAmmo } from '@/hooks/useAmmo';
import { usePhysX } from '@/hooks/usePhysX';
import type { PhysicsEngine, PhysicsParams, SelectedPart } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';

interface ViewerProps {
  file: File | null;
  physicsEngine: PhysicsEngine;
  physicsParams: PhysicsParams;
  onPartSelect: (part: SelectedPart | null) => void;
  onPhysxReady: () => void;
}

const Viewer: FC<ViewerProps> = ({ file, physicsEngine, physicsParams, onPartSelect, onPhysxReady }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  
  const { ammo, error: ammoError } = useAmmo();
  const { physx, isAvailable: physxIsAvailable, error: physxError } = usePhysX();
  
  const [loading, setLoading] = useState(false);
  const [model, setModel] = useState<THREE.Group | null>(null);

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

  // Notify parent component if PhysX is available
  useEffect(() => {
    if (physxIsAvailable === true) {
      onPhysxReady();
    }
  }, [physxIsAvailable, onPhysxReady]);

  // Handle physics engine errors
  useEffect(() => {
    if (ammoError) toast({ variant: 'destructive', title: 'Ammo.js Error', description: `${ammoError}` });
    if (physxError) toast({ variant: 'destructive', title: 'PhysX Error', description: `${physxError}` });
  }, [ammoError, physxError, toast]);

  // Initialize Three.js scene, camera, renderer, and controls
  useEffect(() => {
    const currentMount = mountRef.current;
    if (!currentMount) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0xF0F8FF);

    const camera = new THREE.PerspectiveCamera(50, currentMount.clientWidth / currentMount.clientHeight, 0.1, 1000);
    camera.position.set(5, 5, 5);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;
    
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    rendererRef.current = renderer;
    currentMount.appendChild(renderer.domElement);
    
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controlsRef.current = controls;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.8);
    dirLight.position.set(10, 15, 5);
    dirLight.castShadow = true;
    dirLight.shadow.camera.top = 10;
    dirLight.shadow.camera.bottom = -10;
    dirLight.shadow.camera.left = -10;
    dirLight.shadow.camera.right = 10;
    scene.add(dirLight);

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

      if (physicsWorldRef.current) {
         if (physicsEngine === 'ammo' && ammo) {
            physicsWorldRef.current.stepSimulation(deltaTime, 10);
            for(const obj of rigidBodiesRef.current) {
              const body = obj.userData.physicsBody;
              if (body.getMotionState) { // Is rigid body
                const motionState = body.getMotionState();
                if (motionState) {
                  const transform = new ammo.btTransform();
                  motionState.getWorldTransform(transform);
                  const pos = transform.getOrigin();
                  const quat = transform.getRotation();
                  obj.position.set(pos.x(), pos.y(), pos.z());
                  obj.quaternion.set(quat.x(), quat.y(), quat.z(), quat.w());
                }
              } else if(body.get_m_nodes) { // Is soft body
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

      controls.update();
      renderer.render(scene, camera);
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
  }, []);

  // Setup physics world based on selected engine
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Cleanup previous physics world
    if (physicsWorldRef.current) {
      if (physicsEngine === 'ammo' && physx) physx.cleanupPhysX();
      // Ammo cleanup is implicit by creating a new world
      physicsWorldRef.current = null;
    }
    rigidBodiesRef.current = [];
    if (model) model.traverse(child => {
        if((child as THREE.Mesh).isMesh) {
            delete child.userData.physicsBody;
            delete child.userData.physicsId;
        }
    });

    let ground: THREE.Mesh;
    const setupGround = () => {
        ground = new THREE.Mesh( new THREE.BoxGeometry(100, 1, 100), new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.8 }) );
        ground.position.y = -0.5;
        ground.receiveShadow = true;
        scene.add(ground);
    }
    
    if (physicsEngine === 'physx' && physx) {
        physx.initPhysX();
        setupGround();
        physx.createRigidBody({position: {x:0, y:-0.5, z:0}, quaternion: {x:0,y:0,z:0,w:1}}, {x: 50, y:0.5, z:50}, 0);
        physicsWorldRef.current = physx; // Store the module itself as the "world"
    } else if (physicsEngine === 'ammo' && ammo) {
        const collisionConfiguration = new ammo.btDefaultCollisionConfiguration();
        const dispatcher = new ammo.btCollisionDispatcher(collisionConfiguration);
        const overlappingPairCache = new ammo.btDbvtBroadphase();
        const solver = new ammo.btSequentialImpulseConstraintSolver();
        const world = new ammo.btSoftRigidDynamicsWorld(dispatcher, overlappingPairCache, solver, collisionConfiguration, new ammo.btSoftBodySolver());
        world.setGravity(new ammo.btVector3(0, -9.8, 0));
        world.getWorldInfo().set_m_gravity(new ammo.btVector3(0, -9.8, 0));
        physicsWorldRef.current = world;

        setupGround();
        const groundShape = new ammo.btBoxShape(new ammo.btVector3(50, 0.5, 50));
        const groundTransform = new ammo.btTransform();
        groundTransform.setIdentity();
        groundTransform.setOrigin(new ammo.btVector3(0, -0.5, 0));
        const groundBody = new ammo.btRigidBody(new ammo.btRigidBodyConstructionInfo(0, new ammo.btDefaultMotionState(groundTransform), groundShape, new ammo.btVector3(0, 0, 0)));
        world.addRigidBody(groundBody);
    }

    if (model) {
      createPhysicsBodiesForModel(model);
    }

    return () => {
      if(ground) scene.remove(ground);
    }

  }, [physicsEngine, ammo, physx]);


  const createPhysicsBodiesForModel = (targetModel: THREE.Group) => {
    if (!physicsWorldRef.current || !targetModel) return;
    rigidBodiesRef.current = [];

    targetModel.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const name = mesh.name.toLowerCase();
        const mass = physicsParams.mass;

        if (physicsEngine === 'physx' && physx) {
            const worldPos = new THREE.Vector3();
            const worldQuat = new THREE.Quaternion();
            mesh.getWorldPosition(worldPos);
            mesh.getWorldQuaternion(worldQuat);

            const scale = new THREE.Vector3();
            mesh.getWorldScale(scale);
            const boundingBox = new THREE.Box3().setFromObject(mesh);
            const size = new THREE.Vector3();
            boundingBox.getSize(size);

            const id = physx.createRigidBody(
              { position: worldPos, quaternion: worldQuat },
              { x: size.x / 2, y: size.y / 2, z: size.z / 2 },
              name.startsWith('soft_') ? 0 : mass // Soft bodies not supported in physx yet
            );
            mesh.userData.physicsId = id;
            rigidBodiesRef.current.push(mesh);

        } else if (physicsEngine === 'ammo' && ammo) {
            const worldPos = new THREE.Vector3();
            const worldQuat = new THREE.Quaternion();
            mesh.getWorldPosition(worldPos);
            mesh.getWorldQuaternion(worldQuat);
            
            const transform = new ammo.btTransform();
            transform.setIdentity();
            transform.setOrigin(new ammo.btVector3(worldPos.x, worldPos.y, worldPos.z));
            transform.setRotation(new ammo.btQuaternion(worldQuat.x, worldQuat.y, worldQuat.z, worldQuat.w));
            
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
                sbConfig.set_kDP(1 - physicsParams.softness); // Damping (0=none, 1=full)
                softBody.setTotalMass(mass, true);
                softBody.setPose(true, false);
                physicsWorldRef.current.addSoftBody(softBody, 1, -1);
                mesh.userData.physicsBody = softBody;
            } else {
                const boundingBox = new THREE.Box3().setFromObject(mesh);
                const size = new THREE.Vector3();
                boundingBox.getSize(size);
                const shape = new ammo.btBoxShape(new ammo.btVector3(size.x * 0.5, size.y * 0.5, size.z * 0.5));
                const localInertia = new ammo.btVector3(0, 0, 0);
                if (mass > 0) shape.calculateLocalInertia(mass, localInertia);
                
                const motionState = new ammo.btDefaultMotionState(transform);
                const rbInfo = new ammo.btRigidBodyConstructionInfo(mass, motionState, shape, localInertia);
                const body = new ammo.btRigidBody(rbInfo);
                physicsWorldRef.current.addRigidBody(body);
                mesh.userData.physicsBody = body;
            }
            rigidBodiesRef.current.push(mesh);
        }
      }
    });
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
        loadedModel.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        scene.add(loadedModel);
        setModel(loadedModel);
        createPhysicsBodiesForModel(loadedModel);
        setLoading(false);
        toast({ title: 'Model Loaded', description: 'Successfully loaded and parsed the model.' });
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
         (hit.material as THREE.MeshStandardMaterial).emissive.setHex(0xE9967A);
      }
    };
    
    const onClick = () => {
        if (highlightedObjRef.current) {
            const part = highlightedObjRef.current.object;
            const name = part.name;
            let type: SelectedPart['type'] = 'other';
            if (name.toLowerCase().startsWith('soft')) type = 'soft';
            else if (name.toLowerCase().includes('wheel')) type = 'wheel';
            else if (name.toLowerCase().includes('door')) type = 'door';
            else if (part.userData.physicsBody || part.userData.physicsId !== undefined) type = 'rigid';
            
            const body = part.userData.physicsBody;
            let mass = 0;
            if(physicsEngine === 'ammo' && body) {
              mass = body.getInvMass ? (body.getInvMass() === 0 ? 0 : 1/body.getInvMass()) : body.getTotalMass();
            } else if (physicsEngine === 'physx') {
                // Mass is not easily retrievable from the simple PhysX wrapper, using params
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
  }, [model, onPartSelect, physicsEngine, physicsParams.mass]);
  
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
          <p className="text-lg font-semibold text-muted-foreground">Please select a .glb file to begin</p>
        </div>
       )}
    </div>
  );
};

export default Viewer;
