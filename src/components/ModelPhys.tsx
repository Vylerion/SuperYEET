
'use client';

import type { FC } from 'react';
import { useState, useEffect, useCallback } from 'react';
import Viewer from '@/components/Viewer';
import ControlsPanel from '@/components/ControlsPanel';
import InfoPanel from '@/components/InfoPanel';
import type { PhysicsEngine, PhysicsParams, SelectedPart, KeyBindings, Layout, Theme } from '@/types';
import { useKeyboardControls } from '@/hooks/useKeyboardControls';
import { useToast } from "@/hooks/use-toast";
import { cn } from '@/lib/utils';
import { Button } from './ui/button';
import { PanelLeft, SlidersHorizontal } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';

const ModelPhys: FC = () => {
  const [mapFile, setMapFile] = useState<File | null>(null);
  const [vehicleFile, setVehicleFile] = useState<File | null>(null);

  const [selectedPart, setSelectedPart] = useState<SelectedPart | null>(null);
  const [physicsEngine, setPhysicsEngine] = useState<PhysicsEngine>('ammo');
  const [physxAvailable, setPhysxAvailable] = useState(false);
  const [isVehicleLoaded, setIsVehicleLoaded] = useState(false);
  const [engineLoadingProgress, setEngineLoadingProgress] = useState(0);
  const [vehicleSpeed, setVehicleSpeed] = useState(0);
  const { toast } = useToast();

  const [physicsParams, setPhysicsParams] = useState<PhysicsParams>({
    mass: 1200,
    power: 1200,
    softness: 0.5,
    grip: 'standard',
    transmission: 'automatic',
    drivetrain: 'rwd',
    frontSuspension: { stiffness: 50, damping: 2.3, height: 0.4 },
    rearSuspension: { stiffness: 50, damping: 2.3, height: 0.4 },
  });
  
  const [pendingPhysicsParams, setPendingPhysicsParams] = useState(physicsParams);
  
  const [keyBindings, setKeyBindings] = useState<KeyBindings>({
    forward: 'w',
    backward: 's',
    left: 'a',
    right: 'd',
    handbrake: ' ',
  });
  
  const [userLayout, setUserLayout] = useState<Layout>('horizontal');
  const [theme, setTheme] = useState<Theme>('light');
  
  const [isInfoPanelVisible, setIsInfoPanelVisible] = useState(true);
  const [isControlsPanelVisible, setIsControlsPanelVisible] = useState(true);
  
  const isMobile = useIsMobile();
  const layout = isMobile ? 'vertical' : userLayout;


  const vehicleControls = useKeyboardControls(keyBindings);

  useEffect(() => {
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(theme);
  }, [theme]);
  
  const handleApplyPhysicsChanges = useCallback(() => {
    setPhysicsParams(pendingPhysicsParams);
    toast({
        title: 'Physics Applied',
        description: 'Vehicle settings have been updated.',
    });
  }, [pendingPhysicsParams, toast]);

  const handleParamsChange = (newParams: Partial<PhysicsParams>) => {
    setPendingPhysicsParams(prevParams => ({ ...prevParams, ...newParams }));
  };

  const handleFileChange = (file: File, type: 'map' | 'vehicle') => {
    if (type === 'map') {
      setMapFile(file);
    } else {
      setVehicleFile(file);
      // Reset speed when a new vehicle is loaded
      setVehicleSpeed(0);
    }
  };
  
  const handleAmmoError = () => {
    if (physxAvailable) {
      setPhysicsEngine('physx');
      toast({
        title: 'Ammo.js Failed to Load',
        description: 'Switched to PhysX engine as a fallback. Please ensure ammo.wasm.wasm is in /public/ammo/.',
        variant: 'destructive',
      });
    }
  };
  
  const showInfoPanel = layout === 'horizontal' || (layout === 'vertical' && isInfoPanelVisible);
  const showControlsPanel = layout === 'horizontal' || (layout === 'vertical' && isControlsPanelVisible);

  return (
    <div className={cn(
        "w-screen h-screen bg-background text-foreground font-body overflow-hidden",
        "flex",
        layout === 'horizontal' ? "flex-row" : "flex-col"
    )}>
      <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-center p-2 md:p-4 bg-transparent pointer-events-none">
        <h1 className="text-xl md:text-2xl font-bold font-headline text-primary">ModelPhys</h1>
      </header>
      
      {showInfoPanel && layout === 'horizontal' && (
        <InfoPanel 
          onFileChange={handleFileChange} 
          selectedPart={selectedPart} 
          layout={layout}
        />
      )}
      
      <main className="flex-1 h-full w-full relative">
        {layout === 'vertical' && (
          <>
            <Button
              variant="outline"
              size="icon"
              className="absolute top-2 left-2 md:top-4 md:left-4 z-30"
              onClick={() => setIsInfoPanelVisible(!isInfoPanelVisible)}
            >
              <PanelLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="absolute top-2 right-2 md:top-4 md:right-4 z-30"
              onClick={() => setIsControlsPanelVisible(!isControlsPanelVisible)}
            >
              <SlidersHorizontal />
            </Button>
          </>
        )}

        {showInfoPanel && layout === 'vertical' && (
            <InfoPanel 
              onFileChange={handleFileChange} 
              selectedPart={selectedPart} 
              layout={layout}
            />
        )}
        
        <Viewer
          mapFile={mapFile}
          vehicleFile={vehicleFile}
          physicsEngine={physicsEngine}
          physicsParams={physicsParams}
          vehicleControls={vehicleControls}
          onPartSelect={setSelectedPart}
          onPhysxReady={() => setPhysxAvailable(true)}
          onVehicleLoad={setIsVehicleLoaded}
          onAmmoError={handleAmmoError}
          onEngineLoadProgress={setEngineLoadingProgress}
          engineLoadingProgress={engineLoadingProgress}
          onVehicleSpeedChange={setVehicleSpeed}
        />

        {isVehicleLoaded && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-background/80 backdrop-blur-sm p-2 px-4 rounded-lg shadow-lg text-center z-20">
              <p className="text-2xl font-bold font-mono text-primary">{Math.round(vehicleSpeed)}</p>
              <p className="text-xs text-muted-foreground">KM/H</p>
          </div>
        )}

        {showControlsPanel && layout === 'vertical' && (
          <ControlsPanel
            params={pendingPhysicsParams}
            onParamsChange={handleParamsChange}
            onApplyChanges={handleApplyPhysicsChanges}
            physicsEngine={physicsEngine}
            onEngineChange={setPhysicsEngine}
            physxAvailable={physxAvailable}
            keyBindings={keyBindings}
            onKeyBindingsChange={setKeyBindings}
            isVehicleLoaded={isVehicleLoaded}
            layout={layout}
            onLayoutChange={setUserLayout}
            isMobile={isMobile}
            theme={theme}
            onThemeChange={setTheme}
          />
        )}
      </main>

      {showControlsPanel && layout === 'horizontal' && (
        <ControlsPanel
          params={pendingPhysicsParams}
          onParamsChange={handleParamsChange}
          onApplyChanges={handleApplyPhysicsChanges}
          physicsEngine={physicsEngine}
          onEngineChange={setPhysicsEngine}
          physxAvailable={physxAvailable}
          keyBindings={keyBindings}
          onKeyBindingsChange={setKeyBindings}
          isVehicleLoaded={isVehicleLoaded}
          layout={layout}
          onLayoutChange={setUserLayout}
          isMobile={isMobile}
          theme={theme}
          onThemeChange={setTheme}
        />
      )}
    </div>
  );
};

export default ModelPhys;
