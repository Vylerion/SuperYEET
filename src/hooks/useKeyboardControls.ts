'use client';
import { useState, useEffect, useMemo } from 'react';
import type { VehicleControls, KeyBindings } from '@/types';

export function useKeyboardControls(keyBindings: KeyBindings): VehicleControls {
  const [controls, setControls] = useState<VehicleControls>({
    throttle: 0,
    brake: 0,
    steering: 0,
    handbrake: 0,
  });

  const actionKeyMap = useMemo(() => {
    return {
      [keyBindings.forward]: 'forward',
      [keyBindings.backward]: 'backward',
      [keyBindings.left]: 'left',
      [keyBindings.right]: 'right',
      [keyBindings.handbrake]: 'handbrake'
    } as Record<string, keyof KeyBindings>;
  }, [keyBindings]);


  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const action = actionKeyMap[key];
      if (!action) return;
      
      event.preventDefault();

      setControls(prev => {
        const newControls = { ...prev };
        if (action === 'forward') newControls.throttle = 1;
        if (action === 'backward') newControls.brake = 1;
        if (action === 'left') newControls.steering = 1;
        if (action === 'right') newControls.steering = -1;
        if (action === 'handbrake') newControls.handbrake = 1;
        return newControls;
      });
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const action = actionKeyMap[key];
      if (!action) return;

      event.preventDefault();

      setControls(prev => {
        const newControls = { ...prev };
        if (action === 'forward') newControls.throttle = 0;
        if (action === 'backward') newControls.brake = 0;
        // Check which key was released before resetting steering
        if (action === 'left' && newControls.steering > 0) newControls.steering = 0;
        if (action === 'right' && newControls.steering < 0) newControls.steering = 0;
        if (action === 'handbrake') newControls.handbrake = 0;
        return newControls;
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [actionKeyMap]);

  return controls;
}
