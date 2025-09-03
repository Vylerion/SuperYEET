
'use client';
import { useState, useCallback, useEffect } from 'react';
import * as THREE from 'three';
import type { PhysicsParams, GripType, VehicleControls } from '@/types';

// Constants
const STEERING_INCREMENT = 0.04;
const STEERING_CLAMP = 0.785; // 45 degrees in radians
const BRAKE_FORCE = 100;
const AIR_RESISTANCE = 0.2;

const GRIP_MAP: Record<GripType, number> = {
  slicks: 1.3,
  sport: 1.1,
  standard: 1.0,
  drift: 0.6
};

export function useVehicle(ammo: any) {
  const [vehicle, setVehicle] = useState<any>(null);
  const [vehicleReady, setVehicleReady] = useState(false);
  
  const [steeringValue, setSteeringValue] = useState(0);

  const createVehicle = useCallback((
    physicsWorld: any, 
    chassisMesh: THREE.Mesh, 
    wheelMeshes: THREE.Mesh[], 
    params: PhysicsParams
  ): any | null => {
    if (!ammo) return null;
    
    cleanupVehicle();

    // --- Chassis ---
    const chassisSize = new THREE.Box3().setFromObject(chassisMesh).getSize(new THREE.Vector3());
    const chassisPos = chassisMesh.position.clone();
    chassisPos.y += params.frontSuspension.height > params.rearSuspension.height ? params.frontSuspension.height : params.rearSuspension.height;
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
        const wheelPos = wheelMesh.position.clone();
        
        wheelMesh.geometry.computeBoundingSphere();
        const wheelRadius = wheelMesh.geometry.boundingSphere.radius;

        const isFrontWheel = wheelPos.z > chassisSize.z * 0.1; // More robust check

        const suspension = isFrontWheel ? params.frontSuspension : params.rearSuspension;

        const wheelInfo = newVehicle.addWheel(
            new ammo.btVector3(wheelPos.x, wheelPos.y, wheelPos.z),
            wheelDirection,
            wheelAxis,
            suspension.height,
            wheelRadius,
            tuning,
            isFrontWheel
        );
        
        wheelInfo.set_m_suspensionStiffness(suspension.stiffness);
        wheelInfo.set_m_wheelsDampingRelaxation(suspension.damping * 2);
        wheelInfo.set_m_wheelsDampingCompression(suspension.damping);
        wheelInfo.set_m_frictionSlip(GRIP_MAP[params.grip]);
        wheelInfo.set_m_rollInfluence(0.1);
        
        wheelMesh.userData.wheelIndex = index;
    });
    
    setVehicle(newVehicle);
    setVehicleReady(true);
    
    return body;

  }, [ammo]);

  const updateVehicle = useCallback((controls: VehicleControls) => {
    if (!vehicle || !vehicleReady || !ammo) return;

    const { power, grip, drivetrain } = (vehicle as any).physicsParams as PhysicsParams;
    const { throttle, brake, steering, handbrake } = controls;
    
    // Steering
    let newSteering = steeringValue;
    if (steering !== 0) {
      newSteering += STEERING_INCREMENT * steering;
    } else {
      if (newSteering > STEERING_INCREMENT) newSteering -= STEERING_INCREMENT;
      else if (newSteering < -STEERING_INCREMENT) newSteering += STEERING_INCREMENT;
      else newSteering = 0;
    }
    newSteering = Math.max(-STEERING_CLAMP, Math.min(STEERING_CLAMP, newSteering));
    setSteeringValue(newSteering);

    const engineForce = throttle * power;
    const brakeForce = brake * BRAKE_FORCE;

    // Air resistance
    const chassisBody = vehicle.getRigidBody();
    const velocity = chassisBody.getLinearVelocity();
    const speed = velocity.length();
    const dragForce = speed * speed * AIR_RESISTANCE;
    if (speed > 0.1) {
        const drag = new ammo.btVector3(-velocity.x(), -velocity.y(), -velocity.z());
        drag.normalize();
        drag.op_mul(dragForce);
        chassisBody.applyCentralForce(drag);
    }
    
    // Apply forces based on drivetrain
    const applyToFront = drivetrain === 'fwd' || drivetrain === 'awd';
    const applyToRear = drivetrain === 'rwd' || drivetrain === 'awd';
    
    const rearHandbrake = handbrake * 1e6;

    for (let i = 0; i < vehicle.getNumWheels(); i++) {
        const wheelInfo = vehicle.getWheelInfo(i);
        const isFront = wheelInfo.get_m_bIsFrontWheel();

        if (isFront) {
            vehicle.setSteeringValue(newSteering, i);
        }
        
        if (isFront && applyToFront) {
            vehicle.applyEngineForce(engineForce, i);
        } else if (!isFront && applyToRear) {
            vehicle.applyEngineForce(engineForce, i);
        }

        if (handbrake > 0 && !isFront) {
            vehicle.setBrake(rearHandbrake, i);
        } else {
            vehicle.setBrake(brakeForce, i);
        }
        
        wheelInfo.set_m_frictionSlip(GRIP_MAP[grip] * (handbrake > 0 && !isFront ? 0.3 : 1));
    }
  }, [vehicle, vehicleReady, steeringValue, ammo]);
  
  const cleanupVehicle = useCallback(() => {
    if (vehicle && ammo) {
      const physicsWorld = (vehicle as any).physicsWorld;
      if (physicsWorld && physicsWorld.removeAction) {
          physicsWorld.removeAction(vehicle);
      }
      const chassisBody = vehicle.getRigidBody();
      if(chassisBody && physicsWorld && physicsWorld.removeRigidBody) {
          physicsWorld.removeRigidBody(chassisBody);
          ammo.destroy(chassisBody.getMotionState());
          ammo.destroy(chassisBody);
      }
    }
    setVehicle(null);
    setVehicleReady(false);
  }, [vehicle, ammo]);

  // Attach physics params to the vehicle object itself for access in update loop
  useEffect(() => {
    if(vehicle) {
      (vehicle as any).physicsParams = (window as any).currentVehicleParams;
    }
  }, [vehicle]);

  return { vehicle, vehicleReady, createVehicle, updateVehicle, cleanupVehicle };
}
