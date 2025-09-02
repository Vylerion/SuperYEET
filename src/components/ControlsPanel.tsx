'use client';

import type { FC } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Settings, ToyBrick, Atom } from 'lucide-react';
import type { PhysicsEngine, PhysicsParams } from '@/types';

interface ControlsPanelProps {
  params: PhysicsParams;
  onParamsChange: (params: PhysicsParams) => void;
  physicsEngine: PhysicsEngine;
  onEngineChange: (engine: PhysicsEngine) => void;
  physxAvailable: boolean;
}

const ControlsPanel: FC<ControlsPanelProps> = ({
  params,
  onParamsChange,
  physicsEngine,
  onEngineChange,
  physxAvailable,
}) => {
  const handleSliderChange = (key: keyof PhysicsParams) => (value: number[]) => {
    onParamsChange({ ...params, [key]: value[0] });
  };

  return (
    <aside className="w-80 h-full bg-card border-l border-border p-4 pt-20 flex flex-col gap-6 z-10 shadow-lg">
      <Card className="flex-grow">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Physics Controls
          </CardTitle>
          <CardDescription>Adjust simulation parameters.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <Label htmlFor="mass">Mass ({params.mass.toFixed(1)} kg)</Label>
            <Slider
              id="mass"
              min={0.1}
              max={50}
              step={0.1}
              value={[params.mass]}
              onValueChange={handleSliderChange('mass')}
            />
          </div>
          <div className="space-y-3">
            <Label htmlFor="power">Power ({params.power.toFixed(0)})</Label>
            <Slider
              id="power"
              min={0}
              max={100}
              step={1}
              value={[params.power]}
              onValueChange={handleSliderChange('power')}
            />
          </div>
          <div className="space-y-3">
            <Label htmlFor="suspension">Suspension Stiffness ({params.suspension.toFixed(2)})</Label>
            <Slider
              id="suspension"
              min={0.1}
              max={1}
              step={0.01}
              value={[params.suspension]}
              onValueChange={handleSliderChange('suspension')}
            />
          </div>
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
        </CardContent>
      </Card>
      
      {physxAvailable && (
        <Card>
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
                    <p>Ammo.js (Fallback)</p>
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
                    <p>PhysX (WASM)</p>
                  </TooltipContent>
                </Tooltip>
              </div>
            </TooltipProvider>
          </CardContent>
        </Card>
      )}
    </aside>
  );
};

export default ControlsPanel;
