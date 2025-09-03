'use client';
import { useCallback } from 'react';
import * as THREE from 'three';

export function useConstraints(ammo: any) {

  const createBreakableConstraint = useCallback((
    physicsWorld: any,
    mesh: THREE.Mesh,
    chassisBody: any,
    partBody: any,
    breakingImpulse: number
  ) => {
    if (!ammo) return;

    const chassisTransform = chassisBody.getWorldTransform();
    const partTransform = partBody.getWorldTransform();

    const chassisFrame = new ammo.btTransform();
    chassisFrame.setIdentity();
    const partFrame = new ammo.btTransform();
    partFrame.setIdentity();

    // Calculate the local connection point on the chassis
    const connectionPointWorld = new THREE.Vector3();
    mesh.getWorldPosition(connectionPointWorld);
    
    const chassisPos = chassisTransform.getOrigin();
    const chassisQuat = chassisTransform.getRotation();

    const connectionPointChassis = new ammo.btVector3(
        connectionPointWorld.x - chassisPos.x(),
        connectionPointWorld.y - chassisPos.y(),
        connectionPointWorld.z - chassisPos.z()
    );

    // We need to rotate this point by the inverse of the chassis rotation
    const invChassisQuat = new ammo.btQuaternion(-chassisQuat.x(), -chassisQuat.y(), -chassisQuat.z(), chassisQuat.w());
    const rotatedConnectionPoint = ammo.quatRotate(invChassisQuat, connectionPointChassis);
    chassisFrame.setOrigin(rotatedConnectionPoint);


    // Calculate the local connection point on the part
    const partPos = partTransform.getOrigin();
    const connectionPointPart = new ammo.btVector3(
        connectionPointWorld.x - partPos.x(),
        connectionPointWorld.y - partPos.y(),
        connectionPointWorld.z - partPos.z()
    );
     const invPartQuat = partBody.getWorldTransform().getRotation().inverse();
     const rotatedConnectionPointPart = ammo.quatRotate(invPartQuat, connectionPointPart);
    partFrame.setOrigin(rotatedConnectionPointPart);


    const constraint = new ammo.btGeneric6DofConstraint(
      chassisBody,
      partBody,
      chassisFrame,
      partFrame,
      true // Use linear reference frame A
    );
    
    // Lock all axes
    constraint.setLinearLowerLimit(new ammo.btVector3(0, 0, 0));
    constraint.setLinearUpperLimit(new ammo.btVector3(0, 0, 0));
    constraint.setAngularLowerLimit(new ammo.btVector3(0, 0, 0));
    constraint.setAngularUpperLimit(new ammo.btVector3(0, 0, 0));

    constraint.setBreakingImpulseThreshold(breakingImpulse);

    physicsWorld.addConstraint(constraint, true); // The true disables collisions between the connected bodies

  }, [ammo]);

  return { createBreakableConstraint };
}
