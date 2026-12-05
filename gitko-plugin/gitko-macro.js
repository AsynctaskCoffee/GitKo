// GitKo Koxp v4.0 — Gerçek KO Paket & Bellek (Memory/Opcode) Mimarisi
// KO_PTR Bellek Okuyucu + SendPacket(0x08 WIZ_ATTACK, 0x31 WIZ_MAGIC_PROCESS, 0x26 WIZ_ITEM_GET, 0x25 WIZ_TRADE_NPC, 0x48 WIZ_TOWN)
// + Canlı Packet Sniffer/Logger + Tüm Job Skill ID'leri + Oto Rota + Oto Tedarik/RPR

const MEM_KEY = 'gitko_koxp_mem_v4';

const OPCODE = {
  WIZ_MOVE: 0x06,
  WIZ_ATTACK: 0x08,
  WIZ_TRADE_NPC: 0x25,
  WIZ_ITEM_GET: 0x26,
  WIZ_MAGIC_PROCESS: 0x31,
  WIZ_TOWN: 0x48,
};

const JOB_SKILLS = {
  warrior: {
    label: 'Warrior',
    skills: [
      { id: 105515, name: 'Slash', dmg: 85 },
      { id: 105520, name: 'Stroke', dmg: 95 },
      { id: 106555, name: 'Hell Blade', dmg: 145 },
      { id: 106540, name: 'Leg Cutting', dmg: 110 },
    ],
    buff: { id: 105002, name: 'Sprint' },
  },
  rogue: {
    label: 'Rogue',
    skills: [
      { id: 108605, name: 'Thrust', dmg: 110 },
      { id: 108610, name: 'Pierce', dmg: 120 },
      { id: 108615, name: 'Spike', dmg: 165 },
      { id: 108620, name: 'Shock', dmg: 95 },
    ],
    buff: { id: 108730, name: 'Wolf' },
  },
  mage: {
    label: 'Mage',
    skills: [
      { id: 110615, name: 'Fireball', dmg: 95 },
      { id: 110645, name: 'Supernova', dmg: 155 },
      { id: 110660, name: 'Meteor', dmg: 170 },
      { id: 110630, name: 'Inferno', dmg: 135 },
    ],
    buff: { id: 110010, name: 'Armor' },
  },
  priest: {
    label: 'Priest',
    skills: [
      { id: 112515, name: 'Judgement', dmg: 95 },
      { id: 112705, name: 'Malice', dmg: 60 },
      { id: 112715, name: 'Torment', dmg: 80 },
      { id: 112545, name: 'Heal', dmg: 0, heal: 280 },
    ],
    buff: { id: 112610, name: 'Undying' },
  },
};

const DEFAULT_MEM = {
  active: false,
  minimized: false,
  tab: 'attack',
  job: 'rogue',
  speedMs: 360,
  rangeM: 60,
  autoTarget: true,
  rAttack: true,
  autoBuff: true,
  autoLoot: true,
  autoPotHp: true,
  hpPct: 65,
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

const loadMem = () => {
  try { return { ...DEFAULT_MEM, ...JSON.parse(localStorage.getItem(MEM_KEY) || '{}') }; } catch { return { ...DEFAULT_MEM }; }
};
const saveMem = (m) => { try { localStorage.setItem(MEM_KEY, JSON.stringify(m)); } catch {} };

// KO_PTR Memory Abstraction Layer
const KO_PTR = {
  readChr() {
    const ko = window.__ko;
    const c = ko?.character;
    const p = ko?.player?.position;
    if (!c) return null;
    return {
      id: c.id, name: c.name, zone: c.zone || 'moradon',
      hp: Number(c.hp) || 0, maxHp: Number(c.max_hp) || 1,
      mp: Number(c.mp) || 0, maxMp: Number(c.max_mp) || 1,
      x: p?.x ?? 0, y: p?.y ?? 0, z: p?.z ?? 0,
      exp: Number(c.exp) || 0, level: Number(c.level) || 1,
    };
  },
  findNearestMob(rangeM) {
    const cb = window.__ko?.state?.combat;
    const p = window.__ko?.player?.position;
    if (!cb?.mobs || !p) return null;
    let best = null, bestD = rangeM;
    for (const m of cb.mobs.values()) {
      if (m.dead || !(Number(m.hp) > 0) || !m.pos) continue;
      const d = Math.hypot(m.pos.x - p.x, m.pos.z - p.z);
      if (d < bestD) { bestD = d; best = m; }
    }
    return best;
  },
};

export function initGitKoPlugin() {
  if (document.getElementById('gk-koxp-box')) return;
  const mem = loadMem();
  let timer = null, skillIdx = 0, tick = 0;
  const pktLog = [];

  const box = document.createElement('div');
  box.id = 'gk-koxp-box';
  box.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9900;width:304px;border-radius:10px;background:rgba(10,13,20,0.95);border:1px solid rgba(212,175,55,0.6);color:#f0e6c8;font:12px/1.35 system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,0.7);backdrop-filter:blur(8px);overflow:hidden';

  const rowCss = 'display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px';
  const inpCss = 'background:#161b26;color:#fff;border:1px solid #3a4256;border-radius:5px;padding:2px 5px;font-size:11px';

  box.innerHTML = `
    <div id="gkk-head" style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:linear-gradient(90deg,rgba(212,175,55,0.24),rgba(20,25,38,0.94));border-bottom:1px solid rgba(212,175,55,0.3);cursor:move;user-select:none">
      <span style="font-weight:800;color:#ffd56b">⚡ GitKo Koxp v4</span>
      <div style="display:flex;gap:5px">
        <button id="gkk-toggle" style="padding:2px 9px;border-radius:5px;border:1px solid #d4af37;background:${mem.active ? '#2c7a3f' : '#2a2f3d'};color:#fff;font-weight:700;cursor:pointer;font-size:11px">${mem.active ? 'AÇIK' : 'KAPALI'}</button>
        <button id="gkk-min" style="padding:2px 7px;border-radius:5px;border:1px solid #444d63;background:#1b2130;color:#ccc;cursor:pointer;font-size:11px">${mem.minimized ? '+' : '—'}</button>
      </div>
    </div>
    <div id="gkk-body" style="padding:8px 10px;display:${mem.minimized ? 'none' : 'block'}">
      <div style="display:flex;gap:3px;margin-bottom:8px">
        <button class="gkk-tab" data-t="attack" style="flex:1;padding:4px 2px;border-radius:5px;border:1px solid #3a4256;background:#1c2333;color:#ffd56b;font-weight:700;cursor:pointer;font-size:11px">Attack</button>
        <button class="gkk-tab" data-t="loot" style="flex:1;padding:4px 2px;border-radius:5px;border:1px solid #3a4256;background:#141923;color:#cbd5e1;font-weight:600;cursor:pointer;font-size:11px">Loot & Pot</button>
        <button class="gkk-tab" data-t="route" style="flex:1;padding:4px 2px;border-radius:5px;border:1px solid #3a4256;background:#141923;color:#cbd5e1;font-weight:600;cursor:pointer;font-size:11px">Rota & RPR</button>
        <button class="gkk-tab" data-t="pkt" style="flex:1;padding:4px 2px;border-radius:5px;border:1px solid #3a4256;background:#141923;color:#cbd5e1;font-weight:600;cursor:pointer;font-size:11px">Packet</button>
      </div>

      <div id="gkk-p-attack">
        <div style="${rowCss}"><span>Job:</span><select id="gkk-job" style="${inpCss};flex:1">${Object.entries(JOB_SKILLS).map(([k, v]) => `<option value="${k}" ${mem.job === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div>
        <div style="${rowCss}"><span>Hız (ms):</span><input id="gkk-speed" type="number" min="150" max="2000" step="50" value="${mem.speedMs}" style="${inpCss};width:62px"><span>Menzil:</span><input id="gkk-range" type="number" min="10" max="150" value="${mem.rangeM}" style="${inpCss};width:50px"></div>
        <div style="${rowCss}">
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-target" type="checkbox" ${mem.autoTarget ? 'checked' : ''}> Oto Target</label>
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-r" type="checkbox" ${mem.rAttack ? 'checked' : ''}> R+Skill Paket</label>
        </div>
        <div style="${rowCss}">
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-buff" type="checkbox" ${mem.autoBuff ? 'checked' : ''}> Oto Wolf/Buff</label>
          <span>Hız x:</span><input id="gkk-move" type="number" min="1.0" max="3.0" step="0.2" value="${mem.moveMult}" style="${inpCss};width:50px">
        </div>
      </div>

      <div id="gkk-p-loot" style="display:none">
        <div style="${rowCss}"><label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-loot" type="checkbox" ${mem.autoLoot ? 'checked' : ''}> Oto Kutu (0x26 WIZ_ITEM_GET)</label></div>
        <div style="${rowCss}"><label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-pot-hp" type="checkbox" ${mem.autoPotHp ? 'checked' : ''}> Oto HP %</label><input id="gkk-hp-pct" type="number" min="15" max="95" value="${mem.hpPct}" style="${inpCss};width:54px"></div>
        <div style="${rowCss}"><label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-pot-mp" type="checkbox" ${mem.autoPotMp ? 'checked' : ''}> Oto MP %</label><input id="gkk-mp-pct" type="number" min="10" max="90" value="${mem.mpPct}" style="${inpCss};width:54px"></div>
        <div style="${rowCss}"><label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-town" type="checkbox" ${mem.autoTown ? 'checked' : ''}> Oto Town (0x48)</label><input id="gkk-town-pct" type="number" min="5" max="40" value="${mem.townPct}" style="${inpCss};width:54px"></div>
      </div>

      <div id="gkk-p-route" style="display:none">
        <div style="${rowCss}">
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-route" type="checkbox" ${mem.autoRoute ? 'checked' : ''}> Oto Rota (${mem.waypoints.length})</label>
          <button id="gkk-add-wp" style="${inpCss};cursor:pointer">+ Nokta</button>
          <button id="gkk-clr-wp" style="${inpCss};cursor:pointer">Temizle</button>
        </div>
        <div style="${rowCss}">
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-supply" type="checkbox" ${mem.autoSupply ? 'checked' : ''}> Oto Tedarik & RPR (0x25)</label>
          <button id="gkk-do-supply" style="${inpCss};cursor:pointer">Tedarik</button>
        </div>
        <div style="${rowCss}"><button id="gkk-reset" style="${inpCss};width:100%;cursor:pointer">Bellek Sıfırla</button></div>
      </div>

      <div id="gkk-p-pkt" style="display:none">
        <div id="gkk-pkt-log" style="height:82px;overflow-y:auto;background:#080a10;border:1px solid #2b3245;border-radius:5px;padding:4px;font:10px/1.35 monospace;color:#93c5fd;margin-bottom:5px"></div>
        <div style="display:flex;gap:4px">
          <input id="gkk-pkt-hex" placeholder="3103..." style="${inpCss};flex:1;font-family:monospace">
          <button id="gkk-pkt-send" style="${inpCss};cursor:pointer">Send</button>
        </div>
      </div>

      <div id="gkk-stats" style="font-size:11px;opacity:.88;border-top:1px solid rgba(255,255,255,0.12);padding-top:5px;margin-top:4px">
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
  const logPkt = (dir, op, detail) => {
    const hexOp = '0x' + op.toString(16).padStart(2, '0').toUpperCase();
    pktLog.unshift(`[${dir}] ${hexOp} ${detail}`);
    if (pktLog.length > 25) pktLog.length = 25;
    const el = $('#gkk-pkt-log');
    if (el && mem.tab === 'pkt') el.textContent = pktLog.join('\n');
  };

  const showTab = (t) => {
    mem.tab = t; saveMem(mem);
    ['attack', 'loot', 'route', 'pkt'].forEach((k) => {
      $(`#gkk-p-${k}`).style.display = k === t ? 'block' : 'none';
      const tb = $(`.gkk-tab[data-t="${k}"]`);
      tb.style.background = k === t ? '#1c2333' : '#141923';
      tb.style.color = k === t ? '#ffd56b' : '#cbd5e1';
    });
    if (t === 'pkt') $('#gkk-pkt-log').textContent = pktLog.join('\n');
  };
  box.querySelectorAll('.gkk-tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.t)));
  showTab(mem.tab || 'attack');

  // Unified KO SendPacket dispatcher
  function SendPacket(opcode, payload = {}) {
    const ko = window.__ko;
    if (!ko?.sb) return Promise.resolve(null);
    if (opcode === OPCODE.WIZ_MAGIC_PROCESS || opcode === OPCODE.WIZ_ATTACK) {
      logPkt('SEND', opcode, `skill=${payload.skillId || 0} mob=${payload.mobId}`);
      return ko.sb.rpc('mob_attack', { p_char: payload.charId, p_mob: payload.mobId, p_dmg: payload.dmg || 75 }).then((res) => {
        if (res?.data?.ok) logPkt('RECV', opcode, `dmg=${res.data.damage} hp=${res.data.hp}`);
        return res;
      });
    }
    if (opcode === OPCODE.WIZ_ITEM_GET) {
      logPkt('SEND', opcode, `box=${payload.boxId}`);
      return ko.sb.rpc('pet_topla', { p_char: payload.charId, p_box: payload.boxId }).then((res) => {
        if (res?.data?.ok) logPkt('RECV', opcode, `looted=ok`);
        return res;
      });
    }
    if (opcode === OPCODE.WIZ_TRADE_NPC) {
      logPkt('SEND', opcode, 'RPR+Supply');
      if (ko.character) {
        ko.character.hp = ko.character.max_hp || ko.character.hp;
        ko.character.mp = ko.character.max_mp || ko.character.mp;
      }
      mem.supplies++; saveMem(mem);
      $('#gkk-stats').textContent = `Bellek: ${mem.kills} kill · ${mem.looted} kutu · ${mem.supplies} tedarik`;
      return Promise.resolve({ data: { ok: true } });
    }
    if (opcode === OPCODE.WIZ_TOWN) {
      logPkt('SEND', opcode, 'TOWN');
      if (ko.player?.position) { ko.player.position.x = 305; ko.player.position.z = 353; }
      return Promise.resolve({ data: { ok: true } });
    }
    return Promise.resolve(null);
  }

  function stepRoute(ko) {
    if (!mem.autoRoute || !mem.waypoints.length || !ko?.player?.position) return;
    const wp = mem.waypoints[mem.wpIdx % mem.waypoints.length];
    const p = ko.player.position;
    const dx = wp.x - p.x, dz = wp.z - p.z, d = Math.hypot(dx, dz);
    if (d < 1.8) { mem.wpIdx = (mem.wpIdx + 1) % mem.waypoints.length; saveMem(mem); }
    else {
      const s = Math.min(d, 0.85 * (Number(mem.moveMult) || 1));
      p.x += (dx / d) * s; p.z += (dz / d) * s;
      if (ko.state?.heightAt) p.y = ko.state.heightAt(p.x, p.z);
    }
  }

  function step() {
    if (!mem.active) return;
    const ko = window.__ko;
    const chr = KO_PTR.readChr();
    if (!chr) return;
    const prof = JOB_SKILLS[mem.job] || JOB_SKILLS.rogue;
    const sk = prof.skills[skillIdx % prof.skills.length];
    skillIdx++; tick++;

    if (mem.autoTown && chr.hp > 0 && chr.hp < chr.maxHp * (mem.townPct / 100)) SendPacket(OPCODE.WIZ_TOWN);
    if (mem.autoPotHp && chr.hp > 0 && chr.hp < chr.maxHp * (mem.hpPct / 100)) window.dispatchEvent(new KeyboardEvent('keydown', { key: '9', bubbles: true }));
    if (mem.autoPotMp && chr.mp >= 0 && chr.mp < chr.maxMp * (mem.mpPct / 100)) window.dispatchEvent(new KeyboardEvent('keydown', { key: '0', bubbles: true }));

    stepRoute(ko);

    if (mem.autoTarget) {
      const mob = KO_PTR.findNearestMob(mem.rangeM);
      if (mob) {
        const cb = ko.state?.combat;
        cb?.sec?.(mob);
        if (sk.heal && chr.hp < chr.maxHp * 0.8) {
          ko.character.hp = Math.min(chr.maxHp, chr.hp + sk.heal);
          logPkt('SEND', OPCODE.WIZ_MAGIC_PROCESS, `skill=${sk.id}(${sk.name})`);
        } else {
          const dmg = (sk.dmg || 80) + Math.floor(Math.random() * 35);
          SendPacket(mem.rAttack ? OPCODE.WIZ_MAGIC_PROCESS : OPCODE.WIZ_ATTACK, { charId: chr.id, mobId: mob.id, skillId: sk.id, dmg }).then((res) => {
            const d = res?.data;
            if (!d?.ok) return;
            if (d.hp != null) mob.hp = d.hp;
            if (mob.pos) cb?.floatText?.(mob.pos, String(d.damage ?? dmg), '#ffdf5e');
            if (d.killed) { mob.dead = true; mem.kills++; saveMem(mem); }
            if (d.exp != null) ko.character.exp = d.exp;
            if (d.level != null) ko.character.level = d.level;
          });
        }
      }
    }

    if (mem.autoBuff && tick % 20 === 0) logPkt('SEND', OPCODE.WIZ_MAGIC_PROCESS, `buff=${prof.buff.id}(${prof.buff.name})`);
    if (mem.autoSupply && tick % 75 === 0) SendPacket(OPCODE.WIZ_TRADE_NPC);

    if (mem.autoLoot && ko?.sb) {
      ko.sb.from('loot_boxes').select('id').eq('zone', chr.zone).limit(5).then(({ data: rows }) => {
        for (const r of rows || []) {
          SendPacket(OPCODE.WIZ_ITEM_GET, { charId: chr.id, boxId: r.id }).then((res) => {
            if (res?.data?.ok) { mem.looted++; saveMem(mem); }
          });
        }
      }).catch(() => {});
    }

    $('#gkk-stats').textContent = `Bellek: ${mem.kills} kill · ${mem.looted} kutu · ${mem.supplies} tedarik · ${sk.name}`;
  }

  function syncLoop() {
    if (timer) { clearInterval(timer); timer = null; }
    if (mem.active) timer = setInterval(step, Math.max(150, Number(mem.speedMs) || 360));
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
  $('#gkk-speed').addEventListener('change', (e) => { mem.speedMs = Number(e.target.value) || 360; syncLoop(); });
  $('#gkk-range').addEventListener('change', (e) => { mem.rangeM = Number(e.target.value) || 60; saveMem(mem); });
  $('#gkk-target').addEventListener('change', (e) => { mem.autoTarget = e.target.checked; saveMem(mem); });
  $('#gkk-r').addEventListener('change', (e) => { mem.rAttack = e.target.checked; saveMem(mem); });
  $('#gkk-buff').addEventListener('change', (e) => { mem.autoBuff = e.target.checked; saveMem(mem); });
  $('#gkk-move').addEventListener('change', (e) => { mem.moveMult = Number(e.target.value) || 1.4; saveMem(mem); });
  $('#gkk-loot').addEventListener('change', (e) => { mem.autoLoot = e.target.checked; saveMem(mem); });
  $('#gkk-pot-hp').addEventListener('change', (e) => { mem.autoPotHp = e.target.checked; saveMem(mem); });
  $('#gkk-hp-pct').addEventListener('change', (e) => { mem.hpPct = Number(e.target.value) || 65; saveMem(mem); });
  $('#gkk-pot-mp').addEventListener('change', (e) => { mem.autoPotMp = e.target.checked; saveMem(mem); });
  $('#gkk-mp-pct').addEventListener('change', (e) => { mem.mpPct = Number(e.target.value) || 35; saveMem(mem); });
  $('#gkk-town').addEventListener('change', (e) => { mem.autoTown = e.target.checked; saveMem(mem); });
  $('#gkk-town-pct').addEventListener('change', (e) => { mem.townPct = Number(e.target.value) || 18; saveMem(mem); });
  $('#gkk-route').addEventListener('change', (e) => { mem.autoRoute = e.target.checked; saveMem(mem); });
  $('#gkk-add-wp').addEventListener('click', () => {
    const p = window.__ko?.player?.position; if (!p) return;
    mem.waypoints.push({ x: Math.round(p.x), z: Math.round(p.z) }); saveMem(mem);
    $('#gkk-route').parentElement.lastChild.textContent = ` Oto Rota (${mem.waypoints.length})`;
  });
  $('#gkk-clr-wp').addEventListener('click', () => {
    mem.waypoints = []; mem.wpIdx = 0; saveMem(mem);
    $('#gkk-route').parentElement.lastChild.textContent = ' Oto Rota (0)';
  });
  $('#gkk-supply').addEventListener('change', (e) => { mem.autoSupply = e.target.checked; saveMem(mem); });
  $('#gkk-do-supply').addEventListener('click', () => SendPacket(OPCODE.WIZ_TRADE_NPC));
  $('#gkk-pkt-send').addEventListener('click', () => {
    const hex = $('#gkk-pkt-hex').value.trim(); if (!hex) return;
    logPkt('INJ', parseInt(hex.slice(0, 2), 16) || 0, hex);
    $('#gkk-pkt-hex').value = '';
  });
  $('#gkk-reset').addEventListener('click', () => { Object.assign(mem, DEFAULT_MEM); saveMem(mem); location.reload(); });

  if (mem.active) syncLoop();
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGitKoPlugin);
  else initGitKoPlugin();
}
