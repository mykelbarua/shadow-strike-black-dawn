import { MISSIONS, DIFFICULTIES } from '../data/missions.js';
import { WEAPONS } from '../data/weapons.js';

const LOADOUT_CAPS = { primary: 2, Pistol: 1, Melee: 1 };
const loadoutSlot = weapon => (weapon.category === 'Pistol' ? 'Pistol' : weapon.category === 'Melee' ? 'Melee' : 'primary');

export class MissionSelect {
  constructor(root, { onStart, onBack, onExport, onImport }, saves) {
    this.saves = saves;
    this.element = document.createElement('section');
    this.element.className = 'mission-select screen'; this.element.dataset.screen = 'missions'; this.element.hidden = true;
    this.element.innerHTML = `<header><div class="eyebrow">OPERATIONS / VARDONA</div><h2>SELECT MISSION</h2><p>Choose any available operation. Progress is saved for each mission.</p></header><div class="mission-cards"></div><footer><button data-back>Back to main menu</button><button data-export>Export progress</button><label class="import-progress">Import progress<input type="file" accept="application/json,.json" aria-label="Import progress"></label><span role="status" class="save-notice"></span></footer>`;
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
    // Loadout edits enforce the two-primary / sidearm / melee slot caps.
    this.element.addEventListener('change', event => {
      const input = event.target.closest('[data-loadout]'); if (!input) return;
      const card = input.closest('article');
      const id = card.dataset.missionId;
      const selected = [...card.querySelectorAll('[data-loadout]:checked')].map(box => box.dataset.loadout);
      const chosen = WEAPONS.filter(weapon => selected.includes(weapon.id));
      const counts = { primary: 0, Pistol: 0, Melee: 0 };
      for (const weapon of chosen) counts[loadoutSlot(weapon)]++;
      if (counts.primary > LOADOUT_CAPS.primary || counts.Pistol > LOADOUT_CAPS.Pistol || counts.Melee > LOADOUT_CAPS.Melee) {
        input.checked = false;
        this.element.querySelector('.save-notice').textContent = 'Loadout limit: 2 primary weapons, 1 sidearm, 1 melee weapon.';
        return;
      }
      this.element.querySelector('.save-notice').textContent = '';
      this.saves.setMission(id, { loadout: WEAPONS.filter(weapon => selected.includes(weapon.id)).map(weapon => weapon.id) });
    });
    this.render();
  }
  render() {
    this.element.querySelector('.mission-cards').innerHTML = MISSIONS.map(mission => {
      const progress = this.saves.value.missions[mission.id];
      return `<article data-mission-id="${mission.id}"><div class="eyebrow">LEVEL ${mission.number} <span>${progress.completed ? 'COMPLETED' : 'AVAILABLE'}</span></div><h3>${mission.title}</h3><p>${mission.description}</p><dl><dt>LOCATION</dt><dd>${mission.location}</dd><dt>ESTIMATE</dt><dd>${mission.duration}</dd><dt>RECOMMENDED</dt><dd>${mission.recommended}</dd><dt>RECORD</dt><dd>${progress.bestTime ? `${Math.floor(progress.bestTime / 60)}m ${Math.floor(progress.bestTime % 60)}s` : 'No completion recorded'}</dd><dt>EVIDENCE</dt><dd>${progress.evidence.length} / ${mission.evidenceTotal}</dd></dl><label>Difficulty<select aria-label="${mission.title} difficulty">${Object.entries(DIFFICULTIES).map(([id, difficulty]) => `<option value="${id}" ${id === progress.difficulty ? 'selected' : ''}>${difficulty.name}</option>`).join('')}</select></label>${mission.id === 'underground-signal' ? '<p>Field survival loadout: limited P-9 + blade. Primary weapons and tactical kit are recovered during this operation.</p>' : ''}<div class="loadout-picker" ${mission.id === 'underground-signal' ? 'hidden' : ''}>${WEAPONS.map(weapon => `<label class="loadout-item"><input type="checkbox" data-loadout="${weapon.id}" ${progress.loadout.includes(weapon.id) ? 'checked' : ''}><span>${weapon.short}</span></label>`).join('')}</div><button class="primary" data-start-mission="${mission.id}">Start Mission ${mission.number} <b>↗</b></button></article>`;
    }).join('');
  }
}
