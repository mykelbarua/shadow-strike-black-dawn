import { MISSIONS, DIFFICULTIES } from '../data/missions.js';

export class MissionSelect {
  constructor(root, { onStart, onBack, onExport, onImport }, saves) {
    this.saves = saves;
    this.element = document.createElement('section');
    this.element.className = 'mission-select screen'; this.element.dataset.screen = 'missions'; this.element.hidden = true;
    this.element.innerHTML = `<header><div class="eyebrow">OPERATIONS / VARDONA</div><h2>SELECT MISSION</h2><p>Both operations are available. Start anywhere; your progress stays independent.</p></header><div class="mission-cards"></div><footer><button data-back>Back to main menu</button><button data-export>Export progress</button><label class="import-progress">Import progress<input type="file" accept="application/json,.json" aria-label="Import progress"></label><span role="status" class="save-notice"></span></footer>`;
    root.append(this.element);
    this.element.querySelector('[data-back]').addEventListener('click', onBack);
    this.element.querySelector('[data-export]').addEventListener('click', onExport);
    this.element.querySelector('input').addEventListener('change', async event => {
      const file = event.target.files[0]; if (!file) return;
      try { if (file.size > 1024 * 1024) throw new Error('Save file exceeds 1 MB.'); onImport(await file.text()); this.render(); }
      catch (error) { this.element.querySelector('.save-notice').textContent = error.message; }
      event.target.value = '';
    });
    this.element.addEventListener('click', event => {
      const button = event.target.closest('[data-start-mission]'); if (!button) return;
      const card = button.closest('article');
      onStart(button.dataset.startMission, card.querySelector('select').value);
    });
    this.render();
  }
  render() {
    this.element.querySelector('.mission-cards').innerHTML = MISSIONS.map(mission => {
      const progress = this.saves.value.missions[mission.id];
      return `<article><div class="eyebrow">LEVEL ${mission.number} <span>${progress.completed ? 'COMPLETED' : 'AVAILABLE'}</span></div><h3>${mission.title}</h3><p>${mission.description}</p><dl><dt>LOCATION</dt><dd>${mission.location}</dd><dt>ESTIMATE</dt><dd>${mission.duration}</dd><dt>RECOMMENDED</dt><dd>${mission.recommended}</dd><dt>RECORD</dt><dd>${progress.bestTime ? `${Math.floor(progress.bestTime / 60)}m ${Math.floor(progress.bestTime % 60)}s` : 'No completion recorded'}</dd><dt>EVIDENCE</dt><dd>${progress.evidence.length} / ${mission.evidenceTotal}</dd></dl><label>Difficulty<select aria-label="${mission.title} difficulty">${Object.entries(DIFFICULTIES).map(([id, difficulty]) => `<option value="${id}" ${id === progress.difficulty ? 'selected' : ''}>${difficulty.name}</option>`).join('')}</select></label><button class="primary" data-start-mission="${mission.id}">Start Mission ${mission.number} <b>↗</b></button></article>`;
    }).join('');
  }
}
