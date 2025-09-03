'use client';

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { KeyBindings } from '@/types';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface ControlsCustomizationSheetProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  keyBindings: KeyBindings;
  onKeyBindingsChange: (bindings: KeyBindings) => void;
}

type Action = keyof KeyBindings;

export const ControlsCustomizationSheet: React.FC<ControlsCustomizationSheetProps> = ({
  isOpen,
  onOpenChange,
  keyBindings,
  onKeyBindingsChange,
}) => {
  const [editingAction, setEditingAction] = useState<Action | null>(null);
  const [currentBindings, setCurrentBindings] = useState<KeyBindings>(keyBindings);

  useEffect(() => {
    setCurrentBindings(keyBindings);
  }, [keyBindings, isOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!editingAction) return;

      event.preventDefault();
      const newKey = event.key.toLowerCase();
      
      setCurrentBindings(prev => ({
        ...prev,
        [editingAction]: newKey,
      }));
      setEditingAction(null);
    };

    if (editingAction) {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [editingAction]);
  
  const handleSaveChanges = () => {
    onKeyBindingsChange(currentBindings);
    onOpenChange(false);
  }
  
  const renderBindingButton = (action: Action) => {
    const isEditing = editingAction === action;
    let displayKey = currentBindings[action];
    if (displayKey === ' ') displayKey = 'Space';

    return (
      <div key={action} className="flex items-center justify-between gap-4 p-2 rounded-md hover:bg-muted">
        <Label htmlFor={action} className="capitalize flex-1">
          {action}
        </Label>
        <Button
          id={action}
          variant="outline"
          className={cn("w-28 font-mono", isEditing && "ring-2 ring-ring ring-offset-2")}
          onClick={() => setEditingAction(action)}
        >
          {isEditing ? 'Press any key...' : displayKey}
        </Button>
      </div>
    );
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Customize Controls</SheetTitle>
          <SheetDescription>
            Click a button and press any key to rebind an action. Changes will be saved when you click "Save Changes".
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-4 py-4">
          {Object.keys(currentBindings).map(action =>
            renderBindingButton(action as Action)
          )}
        </div>
        <SheetFooter>
          <Button onClick={handleSaveChanges}>Save Changes</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
