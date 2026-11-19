export const DEFAULT_BINDINGS = Object.freeze(Object.fromEntries(Object.entries({
  forward: ['ArrowUp'], backward: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  fire: ['Tab'], cycleWeapon: ['ShiftLeft', 'ShiftRight'], sprint: ['KeyX'], shoulder: ['KeyQ'],
  aim: [], reload: ['KeyR'], jump: ['Space'], crouch: ['KeyC'],
  crouchHold: ['ControlLeft', 'ControlRight'], interact: ['KeyE'], fireMode: ['KeyB'],
  view: ['KeyV'], map: ['KeyM'], gear: ['KeyG'], flashlight: ['KeyL'], melee: ['KeyF'], route: ['KeyH'],
  pause: ['Escape'], performance: ['F3'], equip1: ['Digit1'], equip2: ['Digit2'],
}).map(([action, codes]) => [action, Object.freeze(codes)])));

const validCode = /^(?:Key[A-Z]|Digit[0-9]|F(?:[1-9]|1[0-9]|2[0-4])|Arrow(?:Up|Down|Left|Right)|(?:Shift|Control|Alt)(?:Left|Right)|Space|Tab|Escape|Enter|Backspace|Delete|Insert|Home|End|PageUp|PageDown|CapsLock|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Numpad(?:[0-9]|Add|Subtract|Multiply|Divide|Decimal|Enter|Equal))$/;

// Merge each action independently. Conflicting edits revert to their defaults;
// resolving repeatedly also catches conflicts introduced by a reverted edit.
export function sanitizeBindings(map) {
  const source = map && typeof map === 'object' && !Array.isArray(map) ? map : {};
  const result = {};
  const edited = new Set();
  for (const [action, defaults] of Object.entries(DEFAULT_BINDINGS)) {
    const codes = Object.hasOwn(source, action) ? source[action] : undefined;
    if (action !== 'pause' && Array.isArray(codes) && codes.every(code => typeof code === 'string' && validCode.test(code))) {
      result[action] = [...new Set(codes)];
      edited.add(action);
    } else result[action] = [...defaults];
  }
  let changed;
  do {
    changed = false;
    const owners = new Map();
    const conflicts = new Set();
    for (const [action, codes] of Object.entries(result)) {
      for (const code of codes) {
        if (owners.has(code)) { conflicts.add(action); conflicts.add(owners.get(code)); }
        else owners.set(code, action);
      }
    }
    for (const action of conflicts) {
      if (!edited.delete(action)) continue;
      result[action] = [...DEFAULT_BINDINGS[action]];
      changed = true;
    }
  } while (changed);
  return result;
}

export function codeLabel(code) {
  return ({ ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl',
    AltLeft: 'Left Alt', AltRight: 'Right Alt', Space: 'Space', Escape: 'Esc',
  })[code] || code.replace(/^Key|^Digit/, '');
}
