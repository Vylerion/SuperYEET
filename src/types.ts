export type PhysicsEngine = 'ammo' | 'physx';

export type GripType = 'slicks' | 'sport' | 'standard' | 'drift';
export type TransmissionType = 'automatic' | 'manual';
export type DrivetrainType = 'fwd' | 'rwd' | 'awd';

export type SuspensionSettings = {
  stiffness: number;
  damping: number;
  height: number;
};

export type PhysicsParams = {
  mass: number;
  power: number;
  softness: number;
  grip: GripType;
  transmission: TransmissionType;
  drivetrain: DrivetrainType;
  frontSuspension: SuspensionSettings;
  rearSuspension: SuspensionSettings;
};

export type SelectedPart = {
  name: string;
  type: 'rigid' | 'soft' | 'wheel' | 'chassis' | 'other';
  mass: number;
};

export type VehicleControls = {
  steering: number;
  throttle: number;
  brake: number;
  handbrake: number;
};

export type KeyBindings = {
  forward: string;
  backward: string;
  left: string;
  right: string;
  handbrake: string;
};

export type Layout = 'horizontal' | 'vertical';
export type Theme = 'light' | 'dark';
