
'use client';

import type { FC } from 'react';
import { useState, useEffect } from 'react';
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
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const { toast } = useToast();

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

  const handleParamsChange = (newParams: Partial<PhysicsParams>) => {
    setPhysicsParams(prevParams => ({ ...prevParams, ...newParams }));
  };

  const handleFileChange = (file: File, type: 'map' | 'vehicle') => {
    if (type === 'map') {
      setMapFile(file);
      setIsMapLoaded(true);
      // Reset vehicle when new map is loaded
      setVehicleFile(null);
      setIsVehicleLoaded(false);
    } else {
      setVehicleFile(file);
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
          isMapLoaded={isMapLoaded}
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
              isMapLoaded={isMapLoaded}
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
        />

        {showControlsPanel && layout === 'vertical' && (
          <ControlsPanel
            params={physicsParams}
            onParamsChange={handleParamsChange}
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
          params={physicsParams}
          onParamsChange={handleParamsChange}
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
