export class MissionDecision {
  constructor(game) {
    this.game = game;
    this.element = document.createElement('section'); this.element.className = 'overlay screen';
    this.element.dataset.screen = 'decision'; this.element.hidden = true;
    this.element.innerHTML = '<div class="overlay-card result-card"><div class="eyebrow">FIELD DECISION</div><h2></h2><p></p><div class="overlay-actions" data-options></div><button class="text-button" data-cancel>Cancel / return</button></div>';
    game.ui.root.append(this.element); game.ui.screens.push(this.element);
    this.keyHandler = event => {
      if (game.state !== 'decision') return;
      if (event.code === 'Escape') { event.preventDefault(); this.close(); }
      if (event.code === 'Tab') {
        const buttons = [...this.element.querySelectorAll('button')];
        if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1).focus(); }
        else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0].focus(); }
      }
    };
    window.addEventListener('keydown', this.keyHandler);
    this.element.addEventListener('click', event => {
      if (event.target.closest('[data-cancel]')) { this.close(); return; }
      const button = event.target.closest('[data-choice]'); if (!button) return;
      const option = this.options.find(item => item.id === button.dataset.choice); if (!option) return;
      if (this.selected !== option.id) {
        this.selected = option.id;
        this.element.querySelector('p').textContent = `${option.confirm} Select Confirm to commit this choice.`;
        this.render([{ ...option, label: 'Confirm decision' }]); return;
      }
      const callback = this.callback; this.close(); callback(option.id);
    });
  }
  render(options) {
    const container = this.element.querySelector('[data-options]'); container.replaceChildren();
    for (const option of options) {
      const button = document.createElement('button'); button.dataset.choice = option.id; button.textContent = option.label;
      container.append(button);
    }
    container.querySelector('button')?.focus();
  }
  open(title, text, options, callback) {
    this.options = options; this.callback = callback; this.selected = null;
    this.element.querySelector('h2').textContent = title; this.element.querySelector('p').textContent = text;
    this.game.state = 'decision'; this.game.input.active = false; this.game.input.unlock(); this.game.audio.setPaused(true);
    this.game.ui.setScreen('decision'); this.render(options);
  }
  close() { this.element.hidden = true; if (this.game.state === 'decision') this.game.resume(); }
  dispose() { window.removeEventListener('keydown', this.keyHandler); this.element.remove(); this.game.ui.screens = this.game.ui.screens.filter(screen => screen !== this.element); this.callback = null; }
}
