'use client';

import type { FC } from 'react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Upload, Car, Map as MapIcon } from 'lucide-react';
import type { SelectedPart } from '@/types';

interface InfoPanelProps {
  onFileChange: (file: File, type: 'map' | 'vehicle') => void;
  selectedPart: SelectedPart | null;
  isMapLoaded: boolean;
}

const InfoPanel: FC<InfoPanelProps> = ({ onFileChange, selectedPart, isMapLoaded }) => {
  const mapInputRef = useRef<HTMLInputElement>(null);
  const vehicleInputRef = useRef<HTMLInputElement>(null);

  const handleFileClick = (type: 'map' | 'vehicle') => {
    if (type === 'map') {
      mapInputRef.current?.click();
    } else {
      vehicleInputRef.current?.click();
    }
  };

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>, type: 'map' | 'vehicle') => {
    const file = event.target.files?.[0];
    if (file && file.name.endsWith('.glb')) {
      onFileChange(file, type);
    }
    // Reset the input value to allow re-uploading the same file
    event.target.value = '';
  };

  return (
    <aside className="w-80 h-full bg-card border-r border-border p-4 pt-20 flex flex-col gap-6 z-10 shadow-lg">
      <Card className={isMapLoaded ? 'border-green-500' : ''}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapIcon className="w-5 h-5" />
            1. Load Map
          </CardTitle>
          <CardDescription>Select a .glb file for the environment.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => handleFileClick('map')} className="w-full">
            Choose Map File
          </Button>
          <input
            type="file"
            ref={mapInputRef}
            onChange={(e) => handleFileSelected(e, 'map')}
            accept=".glb"
            className="hidden"
          />
        </CardContent>
      </Card>
      
      <Card className="flex-grow">
        <CardHeader>
          <CardTitle>Part Information</CardTitle>
          <CardDescription>Click on a part in the viewer.</CardDescription>
        </CardHeader>
        <CardContent>
          {selectedPart ? (
            <div className="space-y-2 text-sm font-code">
              <p><strong className="font-sans text-primary">Name:</strong> {selectedPart.name}</p>
              <p><strong className="font-sans text-primary">Type:</strong> <span className="capitalize">{selectedPart.type}</span></p>
              <p><strong className="font-sans text-primary">Mass:</strong> {selectedPart.mass.toFixed(2)} kg</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground italic">No part selected.</p>
          )}
        </CardContent>
      </Card>
      
       {isMapLoaded && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Car className="w-5 h-5" />
              2. Load Vehicle
            </CardTitle>
            <CardDescription>Select a .glb vehicle model.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => handleFileClick('vehicle')} className="w-full">
              Choose Vehicle File
            </Button>
            <input
              type="file"
              ref={vehicleInputRef}
              onChange={(e) => handleFileSelected(e, 'vehicle')}
              accept=".glb"
              className="hidden"
            />
          </CardContent>
        </Card>
       )}
    </aside>
  );
};

export default InfoPanel;
