export const RELAY_STAGE = { id: 'final-relay', title: 'The Final Relay', objective: 'Confirm the future of the Helios relay', x: 0, y: -3, z: -337 };
export const RELAY_ITEM = { id: 'final-relay', type: 'final-relay', label: 'Choose the relay outcome', x: 0, y: -3, z: -337 };
export const RELAY_OPTIONS = [
  { id: 'relay-destroy', label: 'Destroy the relay', confirm: 'Destroy the induction hardware. Iron Harbor loses this signal link; the local archive is lost.', carry: 'iron-harbor-relay-destroyed' },
  { id: 'relay-copy-disable', label: 'Copy the records and disable the relay', confirm: 'Preserve the archive and shut down induction. Iron Harbor receives the recovered intelligence.', carry: 'iron-harbor-archive-copied' },
  { id: 'relay-redirect', label: 'Redirect the signal away from the subjects', confirm: 'Isolate the subjects and redirect the carrier into the empty harbor grid. Iron Harbor retains an altered signal link.', carry: 'iron-harbor-signal-redirected' },
];
export function relayOutcome(choices) { return RELAY_OPTIONS.find(option => choices[option.id]) || null; }
export function commitRelay(choices, id) {
  const option = RELAY_OPTIONS.find(item => item.id === id);
  if (!option || relayOutcome(choices)) return null;
  return { ...choices, [id]: true, [option.carry]: true, 'iron-harbor-ready': true, 'relay-reward-logged': true };
}
export function buildFinalRelay(level) {
  level.bounds.minZ = -351;
  level.walkSurfaces.push({ id: 'final-relay', minX: -11, maxX: 11, minZ: -351, maxZ: -325, y: -3, layer: 'lower' });
  level.box(0, -3.3, -338, 22, .6, 26, level.dark);
  for (const x of [-11.5, 11.5]) level.box(x, -.5, -338, 1, 5, 26, level.concrete, true);
  level.finalRelayCore = level.box(0, -1, -341, 2, 4, 2, level.cyan);
  level.box(0, -2.4, -337, 2.2, 1.2, .7, level.white);
  level.label('HELIOS / FINAL RELAY', 0, .6, -336, 9, .6);
  level.label('CONFIRMED OUTCOME PERSISTS INTO IRON HARBOR', 0, -.2, -336, 11, .4);
  level.mapAreas.push({ id: 'final-relay', name: 'FINAL RELAY', x: 0, y: -3, z: -338, radius: 16 });
}
export function syncFinalRelay(level, choices) {
  const outcome = relayOutcome(choices);
  level.finalRelayCore.visible = outcome?.id !== 'relay-destroy';
  level.finalRelayCore.material = outcome?.id === 'relay-copy-disable' ? level.dark : outcome?.id === 'relay-redirect' ? level.teal : level.cyan;
}
