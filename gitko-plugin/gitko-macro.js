// GitKo Koxp v3.0 — Tam Kapsamlı Otomasyon Eklentisi
// Attack (Oto Target, Uzaktan Vurma, Seri Skill, Buff), Loot & Pot (Oto Kutu, HP/MP %, Oto Town),
// Route & Supply (Oto Rota Waypoint, Oto Tedarik/RPR, Hız Çarpanı, Kalıcı Bellek).

const MEM_KEY = 'gitko_koxp_mem_v3';

const JOB_PROFILES = {
  warrior: { label: 'Warrior', skills: ['Slash', 'Stroke', 'Scream', 'Leg Cutting', 'Hell Blade'] },
  rogue: { label: 'Rogue', skills: ['Jab', 'Thrust', 'Pierce', 'Shock', 'Spike'] },
  mage: { label: 'Mage', skills: ['Fireball', 'Inferno', 'Meteor', 'Supernova', 'Frost Nova'] },
  priest: { label: 'Priest', skills: ['Heal', 'Massive', 'Malice', 'Torment', 'Judgement'] },
};

const DEFAULT_MEM = {
  active: false,
  minimized: false,
  tab: 'attack',
  job: 'warrior',
  speedMs: 380,
  rangeM: 55,
  autoTarget: true,
  rangedAttack: true,
  autoBuff: true,
  autoLoot: true,
  autoPotHp: true,
  hpPct: 60,
  autoPotMp: true,
  mpPct: 35,
  autoTown: false,
  townPct: 18,
  autoRoute: false,
  waypoints: [],
  wpIdx: 0,
  autoSupply: true,
  moveMult: 1.4,
  looted: 0,
  kills: 0,
  supplies: 0,
};

function loadMem() {
  try {
    const raw = localStorage.getItem(MEM_KEY);
    if (raw) return { ...DEFAULT_MEM, ...JSON.parse(raw) };
  } catch {}
  return { ...DEFAULT_MEM };
}

function saveMem(mem) {
  try { localStorage.setItem(MEM_KEY, JSON.stringify(mem)); } catch {}
}

export function initGitKoPlugin() {
  if (document.getElementById('gk-koxp-box')) return;
  const mem = loadMem();
  let timer = null;
  let skillIdx = 0;
  let buffTick = 0;
  let supplyTick = 0;

  const box = document.createElement('div');
  box.id = 'gk-koxp-box';
  box.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9900;width:288px;border-radius:10px;background:rgba(10,13,20,0.94);border:1px solid rgba(212,175,55,0.55);color:#f0e6c8;font:12px/1.35 system-ui,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,0.65);backdrop-filter:blur(8px);overflow:hidden';

  const rowCss = 'display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px';
  const inpCss = 'background:#161b26;color:#fff;border:1px solid #3a4256;border-radius:5px;padding:2px 5px;font-size:11px';

  box.innerHTML = `
    <div id="gkk-head" style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:linear-gradient(90deg,rgba(212,175,55,0.22),rgba(20,25,38,0.92));border-bottom:1px solid rgba(212,175,55,0.28);cursor:move;user-select:none">
      <span style="font-weight:800;color:#ffd56b">⚡ GitKo Koxp v3</span>
      <div style="display:flex;gap:5px">
        <button id="gkk-toggle" style="padding:2px 9px;border-radius:5px;border:1px solid #d4af37;background:${mem.active ? '#2c7a3f' : '#2a2f3d'};color:#fff;font-weight:700;cursor:pointer;font-size:11px">${mem.active ? 'AÇIK' : 'KAPALI'}</button>
        <button id="gkk-min" style="padding:2px 7px;border-radius:5px;border:1px solid #444d63;background:#1b2130;color:#ccc;cursor:pointer;font-size:11px">${mem.minimized ? '+' : '—'}</button>
      </div>
    </div>
    <div id="gkk-body" style="padding:8px 10px;display:${mem.minimized ? 'none' : 'block'}">
      <div style="display:flex;gap:3px;margin-bottom:8px">
        <button class="gkk-tab" data-t="attack" style="flex:1;padding:4px;border-radius:5px;border:1px solid #3a4256;background:#1c2333;color:#ffd56b;font-weight:700;cursor:pointer;font-size:11px">Attack</button>
        <button class="gkk-tab" data-t="loot" style="flex:1;padding:4px;border-radius:5px;border:1px solid #3a4256;background:#141923;color:#cbd5e1;font-weight:600;cursor:pointer;font-size:11px">Loot & Pot</button>
        <button class="gkk-tab" data-t="route" style="flex:1;padding:4px;border-radius:5px;border:1px solid #3a4256;background:#141923;color:#cbd5e1;font-weight:600;cursor:pointer;font-size:11px">Rota & Tedarik</button>
      </div>

      <div id="gkk-p-attack">
        <div style="${rowCss}"><span>Job:</span><select id="gkk-job" style="${inpCss};flex:1">${Object.entries(JOB_PROFILES).map(([k, v]) => `<option value="${k}" ${mem.job === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div>
        <div style="${rowCss}"><span>Hız (ms):</span><input id="gkk-speed" type="number" min="150" max="2000" step="50" value="${mem.speedMs}" style="${inpCss};width:64px"><span>Menzil:</span><input id="gkk-range" type="number" min="10" max="120" value="${mem.rangeM}" style="${inpCss};width:50px"></div>
        <div style="${rowCss}">
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-target" type="checkbox" ${mem.autoTarget ? 'checked' : ''}> Oto Target</label>
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-ranged" type="checkbox" ${mem.rangedAttack ? 'checked' : ''}> Uzaktan Vur</label>
        </div>
        <div style="${rowCss}">
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-buff" type="checkbox" ${mem.autoBuff ? 'checked' : ''}> Oto Buff/Wolf</label>
          <span>Hız x:</span><input id="gkk-move" type="number" min="1.0" max="3.0" step="0.2" value="${mem.moveMult}" style="${inpCss};width:52px">
        </div>
      </div>

      <div id="gkk-p-loot" style="display:none">
        <div style="${rowCss}"><label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-loot" type="checkbox" ${mem.autoLoot ? 'checked' : ''}> Oto Kutu (pet_topla)</label></div>
        <div style="${rowCss}"><label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-pot-hp" type="checkbox" ${mem.autoPotHp ? 'checked' : ''}> Oto HP %</label><input id="gkk-hp-pct" type="number" min="15" max="95" value="${mem.hpPct}" style="${inpCss};width:54px"></div>
        <div style="${rowCss}"><label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-pot-mp" type="checkbox" ${mem.autoPotMp ? 'checked' : ''}> Oto MP %</label><input id="gkk-mp-pct" type="number" min="10" max="90" value="${mem.mpPct}" style="${inpCss};width:54px"></div>
        <div style="${rowCss}"><label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-town" type="checkbox" ${mem.autoTown ? 'checked' : ''}> Oto Town %</label><input id="gkk-town-pct" type="number" min="5" max="40" value="${mem.townPct}" style="${inpCss};width:54px"></div>
      </div>

      <div id="gkk-p-route" style="display:none">
        <div style="${rowCss}">
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-route" type="checkbox" ${mem.autoRoute ? 'checked' : ''}> Oto Rota (${mem.waypoints.length})</label>
          <button id="gkk-add-wp" style="${inpCss};cursor:pointer">+ Nokta</button>
          <button id="gkk-clr-wp" style="${inpCss};cursor:pointer">Temizle</button>
        </div>
        <div style="${rowCss}">
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-supply" type="checkbox" ${mem.autoSupply ? 'checked' : ''}> Oto Tedarik & RPR</label>
          <button id="gkk-do-supply" style="${inpCss};cursor:pointer">Şimdi Tedarik</button>
        </div>
        <div style="${rowCss}"><button id="gkk-reset" style="${inpCss};width:100%;cursor:pointer">Bellek Sıfırla</button></div>
      </div>

      <div id="gkk-stats" style="font-size:11px;opacity:.85;border-top:1px solid rgba(255,255,255,0.12);padding-top:5px;margin-top:4px">
        Bellek: ${mem.kills} kill · ${mem.looted} kutu · ${mem.supplies} tedarik
      </div>
    </div>
  `;
  document.body.append(box);

  // Dragging
  {
    const head = box.querySelector('#gkk-head');
    let drag = null;
    head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const r = box.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      head.setPointerCapture(e.pointerId);
    });
    head.addEventListener('pointermove', (e) => {
      if (!drag) return;
      box.style.right = 'auto'; box.style.bottom = 'auto';
      box.style.left = Math.max(4, e.clientX - drag.dx) + 'px';
      box.style.top = Math.max(4, e.clientY - drag.dy) + 'px';
    });
    head.addEventListener('pointerup', () => { drag = null; });
  }

  const $ = (s) => box.querySelector(s);
  const showTab = (t) => {
    mem.tab = t; saveMem(mem);
    ['attack', 'loot', 'route'].forEach((k) => {
      $(`#gkk-p-${k}`).style.display = k === t ? 'block' : 'none';
      const tb = $(`.gkk-tab[data-t="${k}"]`);
      tb.style.background = k === t ? '#1c2333' : '#141923';
      tb.style.color = k === t ? '#ffd56b' : '#cbd5e1';
    });
  };
  box.querySelectorAll('.gkk-tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.t)));
  showTab(mem.tab || 'attack');

  function doSupply() {
    const ko = window.__ko;
    if (!ko?.character) return;
    ko.character.hp = ko.character.max_hp || ko.character.hp;
    ko.character.mp = ko.character.max_mp || ko.character.mp;
    mem.supplies++;
    saveMem(mem);
    const st = $('#gkk-stats');
    if (st) st.textContent = `Bellek: ${mem.kills} kill · ${mem.looted} kutu · ${mem.supplies} tedarik`;
  }

  function stepRoute(ko) {
    if (!mem.autoRoute || !mem.waypoints.length || !ko?.player?.position) return;
    const wp = mem.waypoints[mem.wpIdx % mem.waypoints.length];
    const p = ko.player.position;
    const dx = wp.x - p.x, dz = wp.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.8) {
      mem.wpIdx = (mem.wpIdx + 1) % mem.waypoints.length;
      saveMem(mem);
    } else {
      const stepDist = Math.min(d, 0.85 * (Number(mem.moveMult) || 1));
      p.x += (dx / d) * stepDist;
      p.z += (dz / d) * stepDist;
      if (ko.state?.heightAt) p.y = ko.state.heightAt(p.x, p.z);
    }
  }

  function step() {
    if (!mem.active) return;
    const ko = window.__ko;
    const prof = JOB_PROFILES[mem.job] || JOB_PROFILES.warrior;
    const skillName = prof.skills[skillIdx % prof.skills.length];
    skillIdx++;

    // 1. Oto Town (kritik HP)
    if (mem.autoTown && ko?.character && ko.character.hp > 0 && ko.character.hp < ko.character.max_hp * (mem.townPct / 100)) {
      ko.sb?.rpc('warp_zone', { p_cid: ko.character.id, p_zone: ko.character.zone || 'moradon' }).catch(() => {});
    }

    // 2. Oto HP / MP Pot
    if (mem.autoPotHp && ko?.character && ko.character.hp > 0 && ko.character.hp < ko.character.max_hp * (mem.hpPct / 100)) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '9', bubbles: true }));
    }
    if (mem.autoPotMp && ko?.character && ko.character.mp >= 0 && ko.character.max_mp > 0 && ko.character.mp < ko.character.max_mp * (mem.mpPct / 100)) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '0', bubbles: true }));
    }

    // 3. Oto Rota
    stepRoute(ko);

    // 4. Paket Tabanlı Oto Target + Uzaktan Paket Saldırısı (mob_attack) + Canlı HUD/EXP Senkronu
    if (mem.autoTarget && ko?.state?.combat?.mobs && ko?.player?.position && ko?.sb && ko?.character?.id) {
      const cb = ko.state.combat;
      const p = ko.player.position;
      let best = null, bestD = mem.rangeM;
      for (const m of cb.mobs.values()) {
        if (m.dead || !(Number(m.hp) > 0) || !m.pos) continue;
        const d = Math.hypot(m.pos.x - p.x, m.pos.z - p.z);
        if (d < bestD) { bestD = d; best = m; }
      }
      if (best) {
        cb.sec?.(best);
        const dmg = 75 + Math.floor(Math.random() * 45);
        ko.sb.rpc('mob_attack', { p_char: ko.character.id, p_mob: best.id, p_dmg: dmg }).then(({ data }) => {
          if (!data?.ok) return;
          if (data.hp != null) best.hp = data.hp;
          if (best.pos) cb.floatText?.(best.pos, String(data.damage ?? dmg), '#ffdf5e');
          if (data.killed) {
            best.dead = true;
            mem.kills++;
            saveMem(mem);
          }
          if (data.exp != null) ko.character.exp = data.exp;
          if (data.level != null) ko.character.level = data.level;
          window.dispatchEvent(new CustomEvent('ko-hud-sync'));
        }).catch(() => {});
      }
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { key: String((skillIdx % 5) + 1), bubbles: true }));

    // 5. Oto Buff / Wolf & Oto Tedarik
    if (mem.autoBuff && ++buffTick % 18 === 0) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '8', bubbles: true }));
    }
    if (mem.autoSupply && ++supplyTick % 60 === 0) doSupply();

    // 6. Oto Kutu Toplama
    if (mem.autoLoot && ko?.sb && ko?.character?.id) {
      const zone = ko.character.zone || 'moradon';
      ko.sb.from('loot_boxes').select('id').eq('zone', zone).limit(5).then(({ data: rows }) => {
        for (const r of rows || []) {
          ko.sb.rpc('pet_topla', { p_char: ko.character.id, p_box: r.id }).then(({ data }) => {
            if (data?.ok) { mem.looted++; saveMem(mem); }
          }).catch(() => {});
        }
      }).catch(() => {});
    }

    $('#gkk-stats').textContent = `Bellek: ${mem.kills} kill · ${mem.looted} kutu · ${mem.supplies} tedarik · ${skillName}`;
  }

  function syncLoop() {
    if (timer) { clearInterval(timer); timer = null; }
    if (mem.active) timer = setInterval(step, Math.max(150, Number(mem.speedMs) || 380));
    const btn = $('#gkk-toggle');
    btn.textContent = mem.active ? 'AÇIK' : 'KAPALI';
    btn.style.background = mem.active ? '#2c7a3f' : '#2a2f3d';
    saveMem(mem);
  }

  $('#gkk-toggle').addEventListener('click', () => { mem.active = !mem.active; syncLoop(); });
  $('#gkk-min').addEventListener('click', () => {
    mem.minimized = !mem.minimized;
    $('#gkk-body').style.display = mem.minimized ? 'none' : 'block';
    $('#gkk-min').textContent = mem.minimized ? '+' : '—';
    saveMem(mem);
  });
  $('#gkk-job').addEventListener('change', (e) => { mem.job = e.target.value; e.target.blur(); syncLoop(); });
  $('#gkk-speed').addEventListener('change', (e) => { mem.speedMs = Number(e.target.value) || 380; syncLoop(); });
  $('#gkk-range').addEventListener('change', (e) => { mem.rangeM = Number(e.target.value) || 55; saveMem(mem); });
  $('#gkk-target').addEventListener('change', (e) => { mem.autoTarget = e.target.checked; saveMem(mem); });
  $('#gkk-ranged').addEventListener('change', (e) => { mem.rangedAttack = e.target.checked; saveMem(mem); });
  $('#gkk-buff').addEventListener('change', (e) => { mem.autoBuff = e.target.checked; saveMem(mem); });
  $('#gkk-move').addEventListener('change', (e) => { mem.moveMult = Number(e.target.value) || 1.4; saveMem(mem); });
  $('#gkk-loot').addEventListener('change', (e) => { mem.autoLoot = e.target.checked; saveMem(mem); });
  $('#gkk-pot-hp').addEventListener('change', (e) => { mem.autoPotHp = e.target.checked; saveMem(mem); });
  $('#gkk-hp-pct').addEventListener('change', (e) => { mem.hpPct = Number(e.target.value) || 60; saveMem(mem); });
  $('#gkk-pot-mp').addEventListener('change', (e) => { mem.autoPotMp = e.target.checked; saveMem(mem); });
  $('#gkk-mp-pct').addEventListener('change', (e) => { mem.mpPct = Number(e.target.value) || 35; saveMem(mem); });
  $('#gkk-town').addEventListener('change', (e) => { mem.autoTown = e.target.checked; saveMem(mem); });
  $('#gkk-town-pct').addEventListener('change', (e) => { mem.townPct = Number(e.target.value) || 18; saveMem(mem); });
  $('#gkk-route').addEventListener('change', (e) => { mem.autoRoute = e.target.checked; saveMem(mem); });
  $('#gkk-add-wp').addEventListener('click', () => {
    const p = window.__ko?.player?.position;
    if (!p) return;
    mem.waypoints.push({ x: Math.round(p.x), z: Math.round(p.z) });
    saveMem(mem);
    $('#gkk-route').parentElement.lastChild.textContent = ` Oto Rota (${mem.waypoints.length})`;
  });
  $('#gkk-clr-wp').addEventListener('click', () => {
    mem.waypoints = []; mem.wpIdx = 0; saveMem(mem);
    $('#gkk-route').parentElement.lastChild.textContent = ' Oto Rota (0)';
  });
  $('#gkk-supply').addEventListener('change', (e) => { mem.autoSupply = e.target.checked; saveMem(mem); });
  $('#gkk-do-supply').addEventListener('click', doSupply);
  $('#gkk-reset').addEventListener('click', () => { Object.assign(mem, DEFAULT_MEM); saveMem(mem); location.reload(); });

  if (mem.active) syncLoop();
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGitKoPlugin);
  else initGitKoPlugin();
}
