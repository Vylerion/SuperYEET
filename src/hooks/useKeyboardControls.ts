'use client';
import { useState, useEffect } from 'react';
import type { VehicleControls } from '@/types';

export function useKeyboardControls(): VehicleControls {
  const [controls, setControls] = useState<VehicleControls>({
    throttle: 0,
    brake: 0,
    steering: 0,
    handbrake: 0,
  });

  useEffect(() => {
    const keyMap: { [key: string]: keyof VehicleControls | 'forward' | 'backward' | 'left' | 'right' | 'space' } = {
      w: 'forward',
      s: 'backward',
      a: 'left',
      d: 'right',
      ' ': 'space',
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const action = keyMap[key];
      if (!action) return;

      setControls(prev => {
        const newControls = { ...prev };
        if (action === 'forward') newControls.throttle = 1;
        if (action === 'backward') newControls.brake = 1; // Use brake for reverse for now
        if (action === 'left') newControls.steering = 1;
        if (action === 'right') newControls.steering = -1;
        if (action === 'space') newControls.handbrake = 1;
        return newControls;
      });
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const action = keyMap[key];
      if (!action) return;

      setControls(prev => {
        const newControls = { ...prev };
        if (action === 'forward') newControls.throttle = 0;
        if (action === 'backward') newControls.brake = 0;
        if (action === 'left' && newControls.steering > 0) newControls.steering = 0;
        if (action === 'right' && newControls.steering < 0) newControls.steering = 0;
        if (action === 'space') newControls.handbrake = 0;
        return newControls;
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return controls;
}
