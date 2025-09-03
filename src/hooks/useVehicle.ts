'use client';
import { useState, useCallback } from 'react';
import * as THREE from 'three';
import type { PhysicsParams, GripType, VehicleControls } from '@/types';

// Constants
const STEERING_INCREMENT = 0.04;
const STEERING_CLAMP = 0.5;
const BRAKE_FRONT = 25;
const BRAKE_REAR = 100;

const GRIP_MAP: Record<GripType, number> = {
  slicks: 1.3,
  sport: 1.1,
  standard: 1.0,
  drift: 0.6
};

export function useVehicle(ammo: any, engineDamaged: boolean) {
  const [vehicle, setVehicle] = useState<any>(null);
  const [vehicleReady, setVehicleReady] = useState(false);
  
  const [currentSteering, setCurrentSteering] = useState(0);

  const createVehicle = useCallback((
    physicsWorld: any, 
    chassisMesh: THREE.Mesh, 
    wheelMeshes: THREE.Mesh[], 
    params: PhysicsParams
  ): any | null => {
    if (!ammo) return null;

    // --- Chassis ---
    const chassisSize = new THREE.Box3().setFromObject(chassisMesh).getSize(new THREE.Vector3());
    const chassisPos = chassisMesh.position.clone();
    const chassisQuat = chassisMesh.quaternion.clone();
    
    const shape = new ammo.btBoxShape(new ammo.btVector3(chassisSize.x * 0.5, chassisSize.y * 0.5, chassisSize.z * 0.5));
    const transform = new ammo.btTransform();
    transform.setIdentity();
    transform.setOrigin(new ammo.btVector3(chassisPos.x, chassisPos.y, chassisPos.z));
    transform.setRotation(new ammo.btQuaternion(chassisQuat.x, chassisQuat.y, chassisQuat.z, chassisQuat.w));
    
    const motionState = new ammo.btDefaultMotionState(transform);
    const localInertia = new ammo.btVector3(0, 0, 0);
    shape.calculateLocalInertia(params.mass, localInertia);

    const body = new ammo.btRigidBody(new ammo.btRigidBodyConstructionInfo(params.mass, motionState, shape, localInertia));
    body.setActivationState(4); // Disable deactivation
    physicsWorld.addRigidBody(body);
    chassisMesh.userData.physicsBody = body;
    chassisMesh.userData.isChassis = true;

    // --- Raycast Vehicle ---
    const tuning = new ammo.btVehicleTuning();
    const raycaster = new ammo.btDefaultVehicleRaycaster(physicsWorld);
    const newVehicle = new ammo.btRaycastVehicle(tuning, body, raycaster);
    newVehicle.setCoordinateSystem(0, 1, 2); // right, up, forward
    physicsWorld.addAction(newVehicle);
    
    // --- Wheels ---
    const wheelAxis = new ammo.btVector3(-1, 0, 0); 
    const wheelDirection = new ammo.btVector3(0, -1, 0);

    wheelMeshes.forEach((wheelMesh, index) => {
        const wheelPos = wheelMesh.position.clone().sub(chassisPos);
        const wheelRadius = new THREE.Box3().setFromObject(wheelMesh).getSize(new THREE.Vector3()).y / 2;
        const isFrontWheel = wheelPos.z > 0;

        const wheelInfo = newVehicle.addWheel(
            new ammo.btVector3(wheelPos.x, wheelPos.y, wheelPos.z),
            wheelDirection,
            wheelAxis,
            0.5, // Suspension rest length
            wheelRadius,
            tuning,
            isFrontWheel
        );
        
        wheelInfo.set_m_suspensionStiffness(params.suspension);
        wheelInfo.set_m_wheelsDampingRelaxation(2.3);
        wheelInfo.set_m_wheelsDampingCompression(4.4);
        wheelInfo.set_m_frictionSlip(GRIP_MAP[params.grip]);
        wheelInfo.set_m_rollInfluence(0.01);
        
        wheelMesh.userData.wheelIndex = index;
    });
    
    setVehicle(newVehicle);
    setVehicleReady(true);
    
    return body;

  }, [ammo]);

  const updateVehicle = useCallback((params: PhysicsParams, controls: VehicleControls) => {
    if (!vehicle || !vehicleReady) return;

    const { power, grip, drivetrain, suspension } = params;
    const { throttle, brake, steering, handbrake } = controls;
    
    let newSteering = currentSteering;
    if (steering !== 0) {
      // The user is actively steering
      newSteering += STEERING_INCREMENT * steering; // steering is 1 or -1
      if (newSteering > STEERING_CLAMP) newSteering = STEERING_CLAMP;
      if (newSteering < -STEERING_CLAMP) newSteering = -STEERING_CLAMP;
    } else {
      // The user is not pressing left or right, so smoothly return to center
      if (newSteering > STEERING_INCREMENT) {
        newSteering -= STEERING_INCREMENT;
      } else if (newSteering < -STEERING_INCREMENT) {
        newSteering += STEERING_INCREMENT;
      } else {
        newSteering = 0;
      }
    }
    setCurrentSteering(newSteering);

    const engineForce = engineDamaged ? 0 : throttle * power;
    const brakeForce = brake * power * 0.5;

    // Apply forces based on drivetrain
    const applyToFront = drivetrain === 'fwd' || drivetrain === 'awd';
    const applyToRear = drivetrain === 'rwd' || drivetrain === 'awd';
    
    // Handbrake affects rear wheels more
    const rearHandbrake = handbrake * 1e6;

    for (let i = 0; i < vehicle.getNumWheels(); i++) {
        const wheelInfo = vehicle.getWheelInfo(i);
        const isFront = wheelInfo.get_m_bIsFrontWheel();

        // Steering on front wheels only
        if (isFront) {
            vehicle.setSteeringValue(newSteering, i);
        }
        
        // Drivetrain
        if (isFront && applyToFront) {
            vehicle.applyEngineForce(engineForce, i);
        } else if (!isFront && applyToRear) {
            vehicle.applyEngineForce(engineForce, i);
        }

        // Brakes
        if (handbrake > 0) {
            vehicle.setBrake(isFront ? rearHandbrake * 0.5 : rearHandbrake, i);
        } else {
            vehicle.setBrake(isFront ? brakeForce * BRAKE_FRONT : brakeForce * BRAKE_REAR, i);
        }
        
        // Update live params
        wheelInfo.set_m_suspensionStiffness(suspension);
        wheelInfo.set_m_frictionSlip(GRIP_MAP[grip] * (handbrake > 0 && !isFront ? 0.3 : 1));
    }
  }, [vehicle, vehicleReady, currentSteering, engineDamaged]);
  
  return { vehicle, vehicleReady, createVehicle, updateVehicle };
}
