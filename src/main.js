import './style.css';
import './mobile.css';
import './ui/mission.css';
import { Game } from './core/Game.js';

const errors = [];
const warnings = [];
const originalWarn = console.warn.bind(console);
const originalError = console.error.bind(console);
const record = (list, message) => { if (list.length === 100) list.shift(); list.push(message); };
console.warn = (...args) => { record(warnings, args.map(String).join(' ')); originalWarn(...args); };
console.error = (...args) => { record(errors, args.map(String).join(' ')); originalError(...args); };
window.addEventListener('error', event => record(errors, event.message));
window.addEventListener('unhandledrejection', event => record(errors, String(event.reason)));

try {
  const game = new Game(document.querySelector('#game'), document.querySelector('#ui'));
  document.querySelector('#boot').remove();
  // Read-only diagnostics also support repeatable browser validation. The
  // debug hook is dev-only: it lets the test runner pump the real loop on
  // hosts that suspend animation frames, and is excluded from production.
  const snapshot = () => ({ ...game.snapshot(), errors: [...errors], warnings: [...warnings] });
  window.shadowStrike = Object.freeze({ snapshot });
  if (import.meta.env.DEV) {
    window.shadowStrikeDebug = { game, snapshot, step: count => { for (let i = 0; i < (count || 1); i++) game.tick(performance.now()); } };
  }
  window.addEventListener('pagehide', () => game.dispose(), { once: true });
  const canvas = document.querySelector('#game');
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    game.pause();
    game.ui.showToast('Graphics context interrupted. Reload this page to restore the renderer.', 30);
  });
} catch (error) {
  console.error(error);
  const boot = document.querySelector('#boot');
  boot.textContent = 'UNABLE TO INITIALIZE GRAPHICS';
  const message = document.createElement('span');
  message.textContent = 'Use a modern desktop browser with WebGL 2 and hardware acceleration enabled. ' + error.message;
  boot.append(message);
  const reload = document.createElement('button');
  reload.textContent = 'RETRY';
  reload.addEventListener('click', () => location.reload());
  boot.append(reload);
}
