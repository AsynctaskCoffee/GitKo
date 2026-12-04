// GitKo Macro & Auto-Loot Plugin (v1.0)
// Tüm joblar (Warrior, Rogue, Mage, Priest) için seri skill, oto kutu toplama ve kalıcı bellek (localStorage).

const MEM_KEY = 'gitko_plugin_mem_v1';

const JOB_PROFILES = {
  warrior: {
    label: 'Warrior',
    skills: ['Slash', 'Stroke', 'Scream', 'Leg Cutting', 'Hell Blade'],
    intervalMs: 450,
  },
  rogue: {
    label: 'Rogue',
    skills: ['Jab', 'Thrust', 'Pierce', 'Shock', 'Spike'],
    intervalMs: 380,
  },
  mage: {
    label: 'Mage',
    skills: ['Fireball', 'Inferno', 'Meteor', 'Supernova', 'Frost Nova'],
    intervalMs: 650,
  },
  priest: {
    label: 'Priest',
    skills: ['Heal', 'Massive', 'Malice', 'Torment', 'Judgement'],
    intervalMs: 550,
  },
};

function loadMem() {
  try {
    const raw = localStorage.getItem(MEM_KEY);
    if (raw) return { active: false, autoLoot: true, autoPot: true, job: 'warrior', intervalMs: 420, kills: 0, looted: 0, ...JSON.parse(raw) };
  } catch {}
  return { active: false, autoLoot: true, autoPot: true, job: 'warrior', intervalMs: 420, kills: 0, looted: 0 };
}

function saveMem(mem) {
  try { localStorage.setItem(MEM_KEY, JSON.stringify(mem)); } catch {}
}

export function initGitKoPlugin() {
  if (document.getElementById('gk-plugin-box')) return;
  const mem = loadMem();
  let timer = null;
  let skillIdx = 0;

  const box = document.createElement('div');
  box.id = 'gk-plugin-box';
  box.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9900;width:230px;padding:10px 12px;border-radius:10px;background:rgba(10,13,20,0.9);border:1px solid rgba(212,175,55,0.5);color:#f0e6c8;font:12px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.55);backdrop-filter:blur(6px)';

  box.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-weight:700;color:#ffd56b">
      <span>⚡ GitKo Macro</span>
      <button id="gkp-toggle" style="padding:3px 9px;border-radius:6px;border:1px solid #d4af37;background:${mem.active ? '#2c7a3f' : '#2a2f3d'};color:#fff;font-weight:700;cursor:pointer">${mem.active ? 'AÇIK' : 'KAPALI'}</button>
    </div>
    <div style="display:flex;gap:6px;margin-bottom:6px;align-items:center">
      <span style="opacity:.8">Job:</span>
      <select id="gkp-job" style="flex:1;background:#161b26;color:#fff;border:1px solid #3a4256;border-radius:5px;padding:2px 4px">
        ${Object.entries(JOB_PROFILES).map(([k, v]) => `<option value="${k}" ${mem.job === k ? 'selected' : ''}>${v.label}</option>`).join('')}
      </select>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:6px;font-size:11px">
      <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkp-loot" type="checkbox" ${mem.autoLoot ? 'checked' : ''}> Oto Kutu</label>
      <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkp-pot" type="checkbox" ${mem.autoPot ? 'checked' : ''}> Oto Pot</label>
    </div>
    <div id="gkp-stats" style="font-size:11px;opacity:.8;border-top:1px solid rgba(255,255,255,0.1);padding-top:5px">
      Bellek: ${mem.looted} kutu · ${JOB_PROFILES[mem.job]?.skills[0] || 'Skill'}
    </div>
  `;
  document.body.append(box);

  const btn = box.querySelector('#gkp-toggle');
  const jobSel = box.querySelector('#gkp-job');
  const lootCb = box.querySelector('#gkp-loot');
  const potCb = box.querySelector('#gkp-pot');
  const stats = box.querySelector('#gkp-stats');

  function step() {
    if (!mem.active) return;
    const ko = window.__ko;
    const prof = JOB_PROFILES[mem.job] || JOB_PROFILES.warrior;
    const skillName = prof.skills[skillIdx % prof.skills.length];
    skillIdx++;

    // 1. Seri skill / saldırı tetikleme (oyun içi hedef varsa)
    if (ko?.combat?.attackNearest) {
      ko.combat.attackNearest();
    } else if (ko?.player) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: String((skillIdx % 5) + 1), bubbles: true }));
    }

    // 2. Oto Kutu Toplama (yakındaki sandıkları belleğe alarak toplar)
    if (mem.autoLoot && ko?.sb && ko?.character?.id) {
      ko.sb.rpc('pet_topla', { p_cid: ko.character.id }).then(({ data }) => {
        if (data?.collected > 0) {
          mem.looted += data.collected;
          saveMem(mem);
        }
      }).catch(() => {});
    }

    // 3. Oto Pot (HP %55 altı)
    if (mem.autoPot && ko?.character && ko.character.hp > 0 && ko.character.hp < ko.character.max_hp * 0.55) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '9', bubbles: true }));
    }

    stats.textContent = `Bellek: ${mem.looted} kutu · ${skillName}`;
  }

  function syncLoop() {
    if (timer) { clearInterval(timer); timer = null; }
    if (mem.active) {
      const ms = JOB_PROFILES[mem.job]?.intervalMs || mem.intervalMs || 420;
      timer = setInterval(step, ms);
    }
    btn.textContent = mem.active ? 'AÇIK' : 'KAPALI';
    btn.style.background = mem.active ? '#2c7a3f' : '#2a2f3d';
    saveMem(mem);
  }

  btn.addEventListener('click', () => { mem.active = !mem.active; syncLoop(); });
  jobSel.addEventListener('change', () => { mem.job = jobSel.value; syncLoop(); });
  lootCb.addEventListener('change', () => { mem.autoLoot = lootCb.checked; saveMem(mem); });
  potCb.addEventListener('change', () => { mem.autoPot = potCb.checked; saveMem(mem); });

  if (mem.active) syncLoop();
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGitKoPlugin);
  else initGitKoPlugin();
}
