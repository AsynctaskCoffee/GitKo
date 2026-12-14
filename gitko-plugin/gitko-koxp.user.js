// ==UserScript==
// @name         GitKo External Koxp v2
// @namespace    https://github.com/AsynctaskCoffee/GitKo
// @version      2.0.0
// @description  Harici (External) olarak her türlü GitKo / WebGL KO istemcisine bağlanan seri skill, oto kutu, oto pot ve kalıcı bellekli Koxp eklentisi.
// @match        *://*/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  const isKoClient = () => !!(window.__ko || document.getElementById('sahne') || document.getElementById('kohud'));
  if (!isKoClient()) return;

  const MEM_KEY = 'gitko_koxp_mem_v2';
  const JOB_PROFILES = {
    warrior: { label: 'Warrior', skills: ['Slash', 'Stroke', 'Scream', 'Leg Cutting', 'Hell Blade'] },
    rogue: { label: 'Rogue', skills: ['Jab', 'Thrust', 'Pierce', 'Shock', 'Spike'] },
    mage: { label: 'Mage', skills: ['Fireball', 'Inferno', 'Meteor', 'Supernova', 'Frost Nova'] },
    priest: { label: 'Priest', skills: ['Heal', 'Massive', 'Malice', 'Torment', 'Judgement'] },
  };
  const DEFAULT_MEM = {
    active: false, minimized: false, tab: 'attack', job: 'warrior',
    speedMs: 380, rangeM: 45, autoTarget: true, autoBuff: true,
    autoLoot: true, autoPotHp: true, hpPct: 60, autoPotMp: true, mpPct: 35,
    autoTown: false, townPct: 18, looted: 0,
  };
  const loadMem = () => { try { return { ...DEFAULT_MEM, ...JSON.parse(localStorage.getItem(MEM_KEY) || '{}') }; } catch { return { ...DEFAULT_MEM }; } };
  const saveMem = (m) => { try { localStorage.setItem(MEM_KEY, JSON.stringify(m)); } catch {} };

  if (document.getElementById('gk-koxp-box')) return;
  const mem = loadMem();
  let timer = null, skillIdx = 0, buffTick = 0;

  const box = document.createElement('div');
  box.id = 'gk-koxp-box';
  box.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:99999;width:276px;border-radius:10px;background:rgba(10,13,20,0.93);border:1px solid rgba(212,175,55,0.55);color:#f0e6c8;font:12px/1.35 system-ui,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,0.65);backdrop-filter:blur(8px);overflow:hidden';
  box.innerHTML = `
    <div id="gkk-head" style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:linear-gradient(90deg,rgba(212,175,55,0.2),rgba(20,25,38,0.9));border-bottom:1px solid rgba(212,175,55,0.28);cursor:move;user-select:none">
      <span style="font-weight:800;color:#ffd56b">⚡ GitKo Koxp (External)</span>
      <div style="display:flex;gap:5px">
        <button id="gkk-toggle" style="padding:2px 9px;border-radius:5px;border:1px solid #d4af37;background:${mem.active ? '#2c7a3f' : '#2a2f3d'};color:#fff;font-weight:700;cursor:pointer;font-size:11px">${mem.active ? 'AÇIK' : 'KAPALI'}</button>
        <button id="gkk-min" style="padding:2px 7px;border-radius:5px;border:1px solid #444d63;background:#1b2130;color:#ccc;cursor:pointer;font-size:11px">${mem.minimized ? '+' : '—'}</button>
      </div>
    </div>
    <div id="gkk-body" style="padding:8px 10px;display:${mem.minimized ? 'none' : 'block'}">
      <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:6px">
        <select id="gkk-job" style="flex:1;background:#161b26;color:#fff;border:1px solid #3a4256;border-radius:5px;padding:2px 5px;font-size:11px">${Object.entries(JOB_PROFILES).map(([k, v]) => `<option value="${k}" ${mem.job === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
        <input id="gkk-speed" type="number" min="150" max="2000" step="50" value="${mem.speedMs}" style="width:62px;background:#161b26;color:#fff;border:1px solid #3a4256;border-radius:5px;padding:2px 5px;font-size:11px" title="Hız (ms)">
      </div>
      <div style="display:flex;gap:8px;margin-bottom:6px;font-size:11px;flex-wrap:wrap">
        <label><input id="gkk-target" type="checkbox" ${mem.autoTarget ? 'checked' : ''}> Oto Target</label>
        <label><input id="gkk-loot" type="checkbox" ${mem.autoLoot ? 'checked' : ''}> Oto Kutu</label>
        <label><input id="gkk-pot-hp" type="checkbox" ${mem.autoPotHp ? 'checked' : ''}> Oto Pot</label>
      </div>
      <div id="gkk-stats" style="font-size:11px;opacity:.85;border-top:1px solid rgba(255,255,255,0.12);padding-top:5px">Bellek: ${mem.looted} kutu</div>
    </div>
  `;
  document.body.append(box);

  const $ = (s) => box.querySelector(s);
  async function step() {
    if (!mem.active) return;
    const ko = window.__ko;
    const cb = ko?.state?.combat;
    const chr = ko?.character;
    if (!ko || !cb || !chr || cb.dead) return;
    const prof = JOB_PROFILES[mem.job] || JOB_PROFILES.warrior;
    const skillName = prof.skills[skillIdx % prof.skills.length];
    skillIdx++;
    const st = cb.stats || chr;
    if (mem.autoPotHp && Number(st.hp) > 0 && Number(st.hp) < Number(st.max_hp || 1) * (mem.hpPct / 100)) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '9', bubbles: true }));
    }
    if (mem.autoTarget && cb.mobs && ko?.player?.position) {
      if (!cb.genie?.saldiriyor?.()) {
        const p = ko.player.position;
        let best = null, bestD = mem.rangeM;
        for (const m of cb.mobs.values()) {
          if (cb.genie?.olu?.(m) || m.dying > performance.now() || !(Number(m.hp) > 0) || !m.pos) continue;
          const d = Math.hypot(m.pos.x - p.x, m.pos.z - p.z);
          if (d < bestD) { bestD = d; best = m; }
        }
        if (best) cb.genie?.saldir?.(best);
      }
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { key: String((skillIdx % 5) + 1), bubbles: true }));
    if (mem.autoBuff && ++buffTick % 18 === 0) window.dispatchEvent(new KeyboardEvent('keydown', { key: '8', bubbles: true }));
    if (mem.autoLoot && ko?.sb && chr.id && ko?.player?.position) {
      ko.sb.from('loot_boxes').select('id,x,z').eq('zone', chr.zone || 'moradon').limit(8).then(({ data: rows }) => {
        for (const r of rows || []) {
          ko.sb.rpc('pet_topla', { p_char: chr.id, p_box: r.id, p_x: ko.player.position.x, p_z: ko.player.position.z }).then(({ data }) => {
            if (data?.ok) { mem.looted++; ko.state?.inv?.reload?.(); saveMem(mem); }
          }).catch(() => {});
        }
      }).catch(() => {});
    }
    $('#gkk-stats').textContent = `Bellek: ${mem.looted} kutu · ${skillName}`;
  }
  function syncLoop() {
    if (timer) { clearInterval(timer); timer = null; }
    if (mem.active) timer = setInterval(step, Math.max(150, Number(mem.speedMs) || 380));
    $('#gkk-toggle').textContent = mem.active ? 'AÇIK' : 'KAPALI';
    $('#gkk-toggle').style.background = mem.active ? '#2c7a3f' : '#2a2f3d';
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
  $('#gkk-target').addEventListener('change', (e) => { mem.autoTarget = e.target.checked; saveMem(mem); });
  $('#gkk-loot').addEventListener('change', (e) => { mem.autoLoot = e.target.checked; saveMem(mem); });
  $('#gkk-pot-hp').addEventListener('change', (e) => { mem.autoPotHp = e.target.checked; saveMem(mem); });
  if (mem.active) syncLoop();
})();
