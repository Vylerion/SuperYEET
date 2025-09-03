export type PhysicsEngine = 'ammo' | 'physx';

export type GripType = 'slicks' | 'sport' | 'standard' | 'drift';

export type PhysicsParams = {
  mass: number;
  power: number;
  suspension: number;
  softness: number;
  grip: GripType;
};

export type SelectedPart = {
  name: string;
  type: 'rigid' | 'soft' | 'wheel' | 'door' | 'other';
  mass: number;
};
