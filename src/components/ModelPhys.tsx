'use client';

import type { FC } from 'react';
import { useState } from 'react';
import Viewer from '@/components/Viewer';
import ControlsPanel from '@/components/ControlsPanel';
import InfoPanel from '@/components/InfoPanel';
import type { PhysicsEngine, PhysicsParams, SelectedPart, KeyBindings, CameraMode } from '@/types';
import { useKeyboardControls } from '@/hooks/useKeyboardControls';

const ModelPhys: FC = () => {
  const [glbFile, setGlbFile] = useState<File | null>(null);
  const [selectedPart, setSelectedPart] = useState<SelectedPart | null>(null);
  const [physicsEngine, setPhysicsEngine] = useState<PhysicsEngine>('ammo');
  const [physxAvailable, setPhysxAvailable] = useState(false);
  const [isVehicleLoaded, setIsVehicleLoaded] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');

  const [physicsParams, setPhysicsParams] = useState<PhysicsParams>({
    mass: 1200,
    power: 1200,
    suspension: 25,
    softness: 0.5,
    grip: 'standard',
    transmission: 'automatic',
    drivetrain: 'rwd',
  });
  const [keyBindings, setKeyBindings] = useState<KeyBindings>({
    forward: 'w',
    backward: 's',
    left: 'a',
    right: 'd',
    handbrake: ' ',
  });

  const vehicleControls = useKeyboardControls(keyBindings);

  const handleParamsChange = (newParams: Partial<PhysicsParams>) => {
    setPhysicsParams(prevParams => ({ ...prevParams, ...newParams }));
  };

  return (
    <div className="flex h-screen w-screen bg-background text-foreground font-body overflow-hidden">
      <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-center p-4">
        <h1 className="text-2xl font-bold font-headline text-primary">ModelPhys</h1>
      </header>
      
      <InfoPanel 
        onFileChange={setGlbFile} 
        selectedPart={selectedPart} 
      />
      
      <main className="flex-1 h-full relative">
        <Viewer
          file={glbFile}
          physicsEngine={physicsEngine}
          physicsParams={physicsParams}
          vehicleControls={vehicleControls}
          onPartSelect={setSelectedPart}
          onPhysxReady={() => setPhysxAvailable(true)}
          onVehicleLoad={setIsVehicleLoaded}
          cameraMode={cameraMode}
        />
      </main>

      <ControlsPanel
        params={physicsParams}
        onParamsChange={handleParamsChange}
        physicsEngine={physicsEngine}
        onEngineChange={setPhysicsEngine}
        physxAvailable={physxAvailable}
        keyBindings={keyBindings}
        onKeyBindingsChange={setKeyBindings}
        cameraMode={cameraMode}
        onCameraModeChange={setCameraMode}
        isVehicleLoaded={isVehicleLoaded}
      />
    </div>
  );
};

export default ModelPhys;
