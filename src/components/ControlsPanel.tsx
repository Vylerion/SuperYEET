
'use client';

import type { FC } from 'react';
import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Settings, ToyBrick, Atom, Info, Gamepad2, Sun, Moon, Layout as LayoutIcon, ChevronsRight } from 'lucide-react';
import type { PhysicsEngine, PhysicsParams, GripType, TransmissionType, DrivetrainType, KeyBindings, Layout, Theme, SuspensionSettings } from '@/types';
import { ControlsCustomizationSheet } from './ControlsCustomizationSheet';
import { cn } from '@/lib/utils';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/accordion';


interface ControlsPanelProps {
  params: PhysicsParams;
  onParamsChange: (params: Partial<PhysicsParams>) => void;
  onApplyChanges: () => void;
  physicsEngine: PhysicsEngine;
  onEngineChange: (engine: PhysicsEngine) => void;
  physxAvailable: boolean;
  keyBindings: KeyBindings;
  onKeyBindingsChange: (bindings: KeyBindings) => void;
  isVehicleLoaded: boolean;
  layout: Layout;
  onLayoutChange: (layout: Layout) => void;
  isMobile: boolean;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
}

const ControlsPanel: FC<ControlsPanelProps> = ({
  params,
  onParamsChange,
  onApplyChanges,
  physicsEngine,
  onEngineChange,
  physxAvailable,
  keyBindings,
  onKeyBindingsChange,
  isVehicleLoaded,
  layout,
  onLayoutChange,
  isMobile,
  theme,
  onThemeChange,
}) => {
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const handleSliderChange = (key: keyof PhysicsParams) => (value: number[]) => {
    onParamsChange({ [key]: value[0] });
  };
  
  const handleSuspensionSliderChange = (part: 'frontSuspension' | 'rearSuspension', key: keyof SuspensionSettings) => (value: number[]) => {
      onParamsChange({
          [part]: {
              ...params[part],
              [key]: value[0],
          }
      });
  };

  const handleGripChange = (value: GripType) => {
    onParamsChange({ grip: value });
  };
  
  const handleTransmissionChange = (value: TransmissionType) => {
    onParamsChange({ transmission: value });
  };

  const handleDrivetrainChange = (value: DrivetrainType) => {
    onParamsChange({ drivetrain: value });
  };

  const panelLayoutClass = layout === 'horizontal' 
    ? "w-80 h-full flex-col pt-20 border-l" 
    : "w-full h-auto flex-row overflow-x-auto gap-4 p-2 pb-4 border-t absolute bottom-0 bg-card/80 backdrop-blur-sm";

  const cardClass = layout === 'horizontal' ? "" : "w-80 flex-shrink-0";


  return (
    <aside className={cn(
        "bg-card border-border p-4 flex gap-6 z-20 shadow-lg overflow-y-auto",
        panelLayoutClass
    )}>
       <Card className={cardClass}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="w-5 h-5" />
            Instructions
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
            <p><strong className='text-primary'>Drive:</strong> W, A, S, D (default)</p>
            <p><strong className='text-primary'>Handbrake:</strong> Space (default)</p>
            <p><strong className='text-primary'>Camera:</strong> Mouse</p>
        </CardContent>
      </Card>
      
      <Card className={cardClass}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            UI & Layout
          </CardTitle>
          <CardDescription>Customize the look and feel.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="theme-switch" className="flex items-center gap-2">
              <Sun className="w-5 h-5 transition-transform duration-500 rotate-0 scale-100 dark:-rotate-90 dark:scale-0"/>
              <Moon className="w-5 h-5 absolute transition-transform duration-500 rotate-90 scale-0 dark:rotate-0 dark:scale-100"/>
              <span className="ml-8">Theme</span>
            </Label>
            <Switch
              id="theme-switch"
              checked={theme === 'dark'}
              onCheckedChange={(checked) => onThemeChange(checked ? 'dark' : 'light')}
            />
          </div>
          {!isMobile && (
            <div className="flex items-center justify-between">
              <Label htmlFor="layout-switch" className="flex items-center gap-2">
                <LayoutIcon className="w-5 h-5"/>
                <span>Vertical Layout</span>
              </Label>
              <Switch
                id="layout-switch"
                checked={layout === 'vertical'}
                onCheckedChange={(checked) => onLayoutChange(checked ? 'vertical' : 'horizontal')}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card className={cn(cardClass, !isVehicleLoaded && "opacity-50 pointer-events-none")}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Physics Controls
          </CardTitle>
          <CardDescription>Adjust simulation parameters.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <Label htmlFor="mass">Mass ({params.mass.toFixed(0)} kg)</Label>
            <Slider
              id="mass"
              min={100}
              max={5000}
              step={10}
              value={[params.mass]}
              onValueChange={handleSliderChange('mass')}
            />
          </div>
          <div className="space-y-3">
            <Label htmlFor="power">Engine Force ({params.power.toFixed(0)})</Label>
            <Slider
              id="power"
              min={100}
              max={5000}
              step={50}
              value={[params.power]}
              onValueChange={handleSliderChange('power')}
            />
          </div>

          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="suspension">
                <AccordionTrigger>Suspension</AccordionTrigger>
                <AccordionContent className="space-y-6 pt-4">
                    <Label>Front Suspension</Label>
                     <div className="space-y-3 pl-2 border-l-2">
                        <Label htmlFor="front-stiffness" className="text-xs">Stiffness ({params.frontSuspension.stiffness.toFixed(0)})</Label>
                        <Slider id="front-stiffness" min={10} max={200} step={1} value={[params.frontSuspension.stiffness]} onValueChange={handleSuspensionSliderChange('frontSuspension', 'stiffness')} />
                        <Label htmlFor="front-damping" className="text-xs">Damping ({params.frontSuspension.damping.toFixed(2)})</Label>
                        <Slider id="front-damping" min={0.1} max={5} step={0.1} value={[params.frontSuspension.damping]} onValueChange={handleSuspensionSliderChange('frontSuspension', 'damping')} />
                        <Label htmlFor="front-height" className="text-xs">Height ({params.frontSuspension.height.toFixed(2)}m)</Label>
                        <Slider id="front-height" min={0.1} max={1.0} step={0.05} value={[params.frontSuspension.height]} onValueChange={handleSuspensionSliderChange('frontSuspension', 'height')} />
                    </div>
                     <Label>Rear Suspension</Label>
                     <div className="space-y-3 pl-2 border-l-2">
                        <Label htmlFor="rear-stiffness" className="text-xs">Stiffness ({params.rearSuspension.stiffness.toFixed(0)})</Label>
                        <Slider id="rear-stiffness" min={10} max={200} step={1} value={[params.rearSuspension.stiffness]} onValueChange={handleSuspensionSliderChange('rearSuspension', 'stiffness')} />
                        <Label htmlFor="rear-damping" className="text-xs">Damping ({params.rearSuspension.damping.toFixed(2)})</Label>
                        <Slider id="rear-damping" min={0.1} max={5} step={0.1} value={[params.rearSuspension.damping]} onValueChange={handleSuspensionSliderChange('rearSuspension', 'damping')} />
                        <Label htmlFor="rear-height" className="text-xs">Height ({params.rearSuspension.height.toFixed(2)}m)</Label>
                        <Slider id="rear-height" min={0.1} max={1.0} step={0.05} value={[params.rearSuspension.height]} onValueChange={handleSuspensionSliderChange('rearSuspension', 'height')} />
                    </div>
                </AccordionContent>
            </AccordionItem>
            <AccordionItem value="drivetrain">
                <AccordionTrigger>Drivetrain</AccordionTrigger>
                <AccordionContent className="space-y-6 pt-4">
                  <div className="space-y-3">
                    <Label>Tire Grip</Label>
                    <RadioGroup onValueChange={handleGripChange} value={params.grip} className="grid grid-cols-2 gap-2">
                        <RadioGroupItem value="slicks" id="slicks" className="peer sr-only" />
                        <Label htmlFor="slicks" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">Slicks</Label>
                        <RadioGroupItem value="sport" id="sport" className="peer sr-only" />
                        <Label htmlFor="sport" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">Sport</Label>
                        <RadioGroupItem value="standard" id="standard" className="peer sr-only" />
                        <Label htmlFor="standard" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">Standard</Label>
                        <RadioGroupItem value="drift" id="drift" className="peer sr-only" />
                        <Label htmlFor="drift" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">Drift</Label>
                    </RadioGroup>
                  </div>
                  <div className="space-y-3">
                    <Label>Transmission</Label>
                    <RadioGroup onValueChange={handleTransmissionChange} value={params.transmission} className="grid grid-cols-2 gap-2">
                        <RadioGroupItem value="automatic" id="automatic" className="peer sr-only" />
                        <Label htmlFor="automatic" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">Automatic</Label>
                        <RadioGroupItem value="manual" id="manual" className="peer sr-only" disabled />
                        <Label htmlFor="manual" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-2 cursor-not-allowed opacity-50">Manual</Label>
                    </RadioGroup>
                  </div>
                  <div className="space-y-3">
                    <Label>Drivetrain</Label>
                    <RadioGroup onValueChange={handleDrivetrainChange} value={params.drivetrain} className="grid grid-cols-3 gap-2">
                        <RadioGroupItem value="fwd" id="fwd" className="peer sr-only" />
                        <Label htmlFor="fwd" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">FWD</Label>
                        <RadioGroupItem value="rwd" id="rwd" className="peer sr-only" />
                        <Label htmlFor="rwd" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">RWD</Label>
                        <RadioGroupItem value="awd" id="awd" className="peer sr-only" />
                        <Label htmlFor="awd" className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">AWD</Label>
                    </RadioGroup>
                  </div>
                </AccordionContent>
            </AccordionItem>
             <AccordionItem value="softbody">
                <AccordionTrigger>Other</AccordionTrigger>
                <AccordionContent className="pt-4">
                  <div className="space-y-3">
                    <Label htmlFor="softness">Soft Body Hardness ({params.softness.toFixed(2)})</Label>
                    <Slider
                      id="softness"
                      min={0}
                      max={1}
                      step={0.01}
                      value={[params.softness]}
                      onValueChange={handleSliderChange('softness')}
                    />
                  </div>
                </AccordionContent>
             </AccordionItem>
          </Accordion>
          
          <Button onClick={onApplyChanges} className="w-full">
            <ChevronsRight className="w-4 h-4 mr-2" />
            Apply Physics Changes
          </Button>

        </CardContent>
      </Card>

      <Card className={cardClass}>
        <CardHeader>
            <CardTitle className="flex items-center gap-2">
                <Gamepad2 className="w-5 h-5" />
                Keybindings
            </CardTitle>
        </CardHeader>
        <CardContent>
            <Button variant="outline" className="w-full" onClick={() => setIsSheetOpen(true)}>
                Customize Controls
            </Button>
        </CardContent>
      </Card>
      
      {physxAvailable && (
        <Card className={cardClass}>
          <CardHeader>
            <CardTitle>Physics Engine</CardTitle>
          </CardHeader>
          <CardContent>
            <TooltipProvider>
              <div className="flex items-center justify-center space-x-4">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button onClick={() => onEngineChange('ammo')}>
                      <ToyBrick className={`w-6 h-6 transition-colors ${physicsEngine === 'ammo' ? 'text-accent' : 'text-muted-foreground'}`} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Ammo.js (Full Vehicle Physics)</p>
                  </TooltipContent>
                </Tooltip>
                
                <Switch
                  checked={physicsEngine === 'physx'}
                  onCheckedChange={(checked) => onEngineChange(checked ? 'physx' : 'ammo')}
                  aria-label="Toggle Physics Engine"
                />

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button onClick={() => onEngineChange('physx')}>
                       <Atom className={`w-6 h-6 transition-colors ${physicsEngine === 'physx' ? 'text-accent' : 'text-muted-foreground'}`} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>PhysX (Basic Rigid Body)</p>
                  </TooltipContent>
                </Tooltip>
              </div>
            </TooltipProvider>
          </CardContent>
        </Card>
      )}

      <ControlsCustomizationSheet 
        isOpen={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        keyBindings={keyBindings}
        onKeyBindingsChange={onKeyBindingsChange}
      />
    </aside>
  );
};

export default ControlsPanel;
