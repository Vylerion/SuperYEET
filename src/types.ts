export type PhysicsEngine = 'ammo' | 'physx';

export type PhysicsParams = {
  mass: number;
  power: number;
  suspension: number;
  softness: number;
};

export type SelectedPart = {
  name: string;
  type: 'rigid' | 'soft' | 'wheel' | 'door' | 'other';
  mass: number;
};
