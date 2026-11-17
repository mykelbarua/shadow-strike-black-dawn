import test from 'node:test';
import assert from 'node:assert/strict';
import { InputManager } from '../src/input/InputManager.js';
import { TouchControls } from '../src/input/TouchControls.js';
import { DEFAULT_BINDINGS, sanitizeBindings } from '../src/input/bindings.js';

function harness(run) {
  const descriptors = Object.fromEntries(['window', 'document', 'navigator'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const window = new EventTarget(), document = new EventTarget(), canvas = new EventTarget();
  Object.assign(window, { matchMedia: () => ({ matches: false }), innerWidth: 1280 });
  Object.assign(document, { activeElement: canvas, pointerLockElement: null, hidden: false });
  Object.assign(canvas, { tagName: 'CANVAS', focus: () => { document.activeElement = canvas; } });
  for (const [key, value] of Object.entries({ window, document, navigator: { maxTouchPoints: 0 } })) Object.defineProperty(globalThis, key, { value, configurable: true });
  const input = new InputManager(canvas);
  input.active = true;
  const dispatch = (target, type, props = {}) => {
    const event = new Event(type, { cancelable: true });
    Object.assign(event, props); target.dispatchEvent(event); return event;
  };
  const key = (type, code, props) => dispatch(window, type, { code, ...props });
  try { run({ input, window, document, canvas, key, dispatch }); }
  finally {
    input.dispose();
    for (const [key, descriptor] of Object.entries(descriptors)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

test('bindings merge per action, reject invalid codes/conflicts, reserve pause, and stay independent', () => {
  const remap = sanitizeBindings({ forward: ['KeyW'], sprint: ['KeyZ'], aim: ['KeyT'], pause: ['KeyP'], reload: ['bogus'], unknown: ['KeyY'] });
  assert.deepEqual(remap.forward, ['KeyW']);
  assert.deepEqual(remap.sprint, ['KeyZ']);
  assert.deepEqual(remap.reload, ['KeyR']);
  assert.deepEqual(remap.pause, ['Escape']);
  assert.equal(remap.unknown, undefined);
  assert.deepEqual(sanitizeBindings({ forward: ['KeyR'] }).forward, ['ArrowUp']);
  const conflicting = sanitizeBindings({ forward: ['KeyZ'], backward: ['KeyZ'] });
  assert.deepEqual(conflicting.forward, ['ArrowUp']);
  assert.deepEqual(conflicting.backward, ['ArrowDown']);
  const swapped = sanitizeBindings({ forward: ['ArrowDown'], backward: ['ArrowUp'] });
  assert.deepEqual(swapped.forward, ['ArrowDown']);
  remap.backward.push('KeyS');
  assert.deepEqual(DEFAULT_BINDINGS.backward, ['ArrowDown']);
});

test('default arrows move, Tab holds and queues quick fire, repeats do not requeue Shift', () => harness(({ input, key }) => {
  assert.equal(key('keydown', 'ArrowUp').defaultPrevented, true);
  assert.equal(input.actionDown('forward'), true);
  assert.equal(input.down('ArrowUp'), true);
  key('keyup', 'ArrowUp');
  key('keydown', 'KeyW');
  assert.equal(input.actionDown('forward'), false);
  assert.equal(key('keydown', 'Tab').defaultPrevented, true);
  assert.equal(input.fire, true);
  key('keyup', 'Tab');
  assert.equal(input.fire, false);
  assert.equal(input.consumeAction('fire'), true);
  assert.equal(input.consumeAction('fire'), false);
  key('keydown', 'ShiftLeft');
  assert.equal(input.consumeAction('cycleWeapon'), true);
  key('keydown', 'ShiftLeft', { repeat: true });
  assert.equal(input.consumeAction('cycleWeapon'), false);
  assert.equal(input.actionDown('sprint'), false);
  key('keydown', 'KeyX');
  assert.equal(input.actionDown('sprint'), true);
  input.endFrame();
  assert.equal(input.actionDown('sprint'), true);
  assert.equal(input.consumeAction('sprint'), false);
}));

test('inactive, unfocused, editable/button targets and browser shortcuts do not capture gameplay', () => harness(({ input, key, document, window, dispatch, canvas }) => {
  input.active = false;
  assert.equal(key('keydown', 'Tab').defaultPrevented, false);
  input.active = true;
  assert.equal(input.consumeAction('fire'), false);
  document.activeElement = {};
  assert.equal(key('keydown', 'ArrowUp').defaultPrevented, false);
  assert.equal(input.actionDown('forward'), false);
  document.activeElement = canvas;
  for (const props of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
    assert.equal(key('keydown', 'KeyR', props).defaultPrevented, false);
    assert.equal(input.consumeAction('reload'), false);
  }
  assert.equal(key('keydown', 'Tab', { shiftKey: true }).defaultPrevented, false);
  for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON']) {
    const target = { tagName, closest: () => ({}) };
    const event = new Event('keydown', { cancelable: true });
    Object.defineProperty(event, 'target', { value: target });
    Object.assign(event, { code: 'Tab' });
    window.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false);
    assert.equal(input.consumeAction('fire'), false);
    document.activeElement = target;
    assert.equal(key('keydown', 'ArrowUp').defaultPrevented, false);
  }
  document.activeElement = {};
  input.touchMode = true;
  assert.equal(key('keydown', 'ArrowUp').defaultPrevented, true);
  dispatch(window, 'blur');
  assert.equal(input.actionDown('forward'), false);
}));

test('remapping resets held state; semantic presses and legacy consumption coexist', () => harness(({ input, key }) => {
  key('keydown', 'Tab');
  input.setBindings({ forward: ['KeyW'], fire: ['KeyT'], sprint: ['KeyZ'] });
  assert.equal(input.fire, false);
  assert.equal(input.consumeAction('fire'), false);
  assert.equal(input.bindingLabel('forward'), 'W');
  assert.equal(input.bindingLabel('aim'), 'RMB');
  key('keydown', 'KeyW');
  assert.equal(input.actionDown('forward'), true);
  key('keydown', 'KeyT');
  assert.equal(input.fire, true);
  assert.equal(input.consume('KeyT'), true);
  assert.equal(input.consumeAction('fire'), false);
  input.pressAction('reload');
  assert.equal(input.consumeAction('reload'), true);
  input.pressAction('notAnAction');
  assert.equal(input.consumeAction('notAnAction'), false);
  input.touchSprint = true;
  assert.equal(input.actionDown('sprint'), true);
  assert.equal(input.down('ShiftLeft'), true);
  input.active = false;
  input.pressAction('reload');
  assert.equal(input.actionDown('sprint'), false);
  assert.equal(input.consumeAction('reload'), false);
}));

test('mouse, pointer unlock, blur, visibility, and frame reset preserve edge/held semantics', () => harness(({ input, key, dispatch, window, document, canvas }) => {
  dispatch(canvas, 'mousedown', { button: 0 });
  dispatch(window, 'mouseup', { button: 0 });
  assert.equal(input.consumeAction('fire'), true);
  dispatch(canvas, 'mousedown', { button: 2 });
  assert.equal(input.aim, true);
  key('keydown', 'ArrowUp');
  document.hidden = true;
  dispatch(document, 'visibilitychange');
  assert.equal(input.aim, false);
  assert.equal(input.actionDown('forward'), false);
  input.fallback = false;
  let unlocks = 0;
  input.onUnlock = () => unlocks++;
  key('keydown', 'Tab');
  dispatch(document, 'pointerlockchange');
  assert.equal(unlocks, 1);
  assert.equal(input.fire, false);
  assert.equal(input.consumeAction('fire'), false);
}));

function touchButton(actionId, extra = {}) {
  const target = { dataset: { actionId, ...extra }, classList: { add() {}, remove() {} }, setPointerCapture() {}, hidden: false };
  target.closest = () => target;
  return target;
}

test('touch actions survive remaps and simultaneous fire/look/move pointers release independently', () => harness(({ input }) => {
  input.touchMode = true;
  input.setBindings({ fire: ['KeyT'], sprint: ['KeyZ'], reload: ['KeyU'] });
  const touch = Object.create(TouchControls.prototype);
  Object.assign(touch, { input, pointers: new Map(), settings: { touchSensitivity: 1 }, knob: { style: {} } });
  const event = (target, pointerId, x = 0, y = 0) => ({ target, pointerId, pointerType: 'touch', clientX: x, clientY: y, preventDefault() {}, stopPropagation() {} });
  const fire = touchButton('fire', { touch: 'fire' });
  const look = touchButton(undefined, { touch: 'look' });
  const move = touchButton(undefined, { touch: 'move' });
  move.getBoundingClientRect = () => ({ x: 0, y: 0, width: 100, height: 100 });
  touch.start(event(move, 1, 50, 20));
  touch.start(event(look, 2));
  touch.start(event(fire, 3));
  touch.start(event(fire, 4));
  assert.ok(input.moveY > 0);
  assert.equal(input.fire, true);
  assert.equal(input.consumeAction('fire'), true);
  touch.move(event(look, 2, 10, 5));
  assert.ok(input.mouseX > 0);
  touch.end(event(fire, 3));
  assert.equal(input.fire, true);
  touch.end(event(fire, 4));
  assert.equal(input.fire, false);
  assert.ok(input.moveY > 0);
  touch.start(event(touchButton('reload'), 5));
  assert.equal(input.consumeAction('reload'), true);
  touch.start(event(touchButton('sprint', { toggle: 'sprint' }), 6));
  assert.equal(input.actionDown('sprint'), true);
  assert.equal(input.keys.size, 0);
  touch.start(event(fire, 7));
  assert.equal(input.actionDown('sprint'), false);
  touch.end(event(move, 1));
  assert.equal(input.moveY, 0);
  input.onReset = () => touch.reset();
  input.reset();
  assert.equal(touch.pointers.size, 0);
  assert.equal(input.fire, false);
}));
