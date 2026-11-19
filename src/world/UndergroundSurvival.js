export const CRASH_ITEMS = [
  { id: 'damaged-radio', type: 'radio', label: 'Check damaged field radio', x: 2.8, y: 0, z: -14 },
  { id: 'emergency-hatch', type: 'hatch', label: 'Release emergency access', x: 0, y: 0, z: -19.7 },
  { id: 'traction-breaker', type: 'breaker', label: 'Isolate damaged traction power', x: -5, y: 0, z: -19.5 },
  { id: 'injured-soldier', type: 'soldier', label: 'Speak to injured transit soldier', x: -6, y: 0, z: -24 },
  { id: 'recovery-case', type: 'weapon', label: 'Recover Kestrel AR-4 and ammunition', x: -5, y: 0, z: -27 },
  { id: 'field-bandage', type: 'bandage', label: 'Apply field bandage', x: 5, y: 0, z: -18.5 },
];

export const CRASH_STAGES = [
  { id: 'escape-carriage', title: 'The Derailment', objective: 'Release the emergency access and crouch beneath the wreckage', x: 0, y: 0, z: -20 },
  { id: 'recover-primary', title: 'Emergency Access', objective: 'Recover the primary weapon beside the injured soldier', x: -5, y: 0, z: -27 },
  { id: 'service-access', title: 'Service Access', objective: 'Secure the service access and regroup', x: 0, y: 0, z: -29 },
];

export function crashLoadout(recovered = false) {
  return recovered ? ['kestrel', 'vesper', 'talon'] : ['vesper', 'talon'];
}

export function insideTractionHazard(position, powerOff) {
  return !powerOff && Math.abs(position.x) < 3.2 && position.z < -21.5 && position.z > -23.3 && Math.abs(position.y) < 1;
}

export function applyCrashInteraction(state, id) {
  if (state.flags[id]) return false;
  state.flags[id] = true;
  if (id === 'emergency-hatch') state.stage = Math.max(state.stage, 1);
  if (id === 'recovery-case') state.stage = Math.max(state.stage, 2);
  if (id === 'injured-soldier') state.flags['security-event'] = true;
  return true;
}
