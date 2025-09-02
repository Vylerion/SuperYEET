'use client';

import type { FC } from 'react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Upload } from 'lucide-react';
import type { SelectedPart } from '@/types';

interface InfoPanelProps {
  onFileChange: (file: File) => void;
  selectedPart: SelectedPart | null;
}

const InfoPanel: FC<InfoPanelProps> = ({ onFileChange, selectedPart }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.name.endsWith('.glb')) {
      onFileChange(file);
    }
  };

  return (
    <aside className="w-80 h-full bg-card border-r border-border p-4 pt-20 flex flex-col gap-6 z-10 shadow-lg">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5" />
            Load Model
          </CardTitle>
          <CardDescription>Select a .glb file to inspect.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={handleFileClick} className="w-full">
            Choose File
          </Button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelected}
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
    </aside>
  );
};

export default InfoPanel;
