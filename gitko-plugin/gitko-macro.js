// GitKo Koxp v4.5 — Real Combat/Skill/Animation/Buff/Pot/Loot/RPR/Route Engine
// Integrates with window.__ko.state.combat (genie, useSkill, mobs, stats), state.inv, state.col, and yetenekler.json

const MEM_KEY = 'gitko_koxp_mem_v4';

const OPCODE = {
  WIZ_MOVE: 0x06,
  WIZ_ATTACK: 0x08,
  WIZ_TRADE_NPC: 0x25,
  WIZ_ITEM_GET: 0x26,
  WIZ_MAGIC_PROCESS: 0x31,
  WIZ_TOWN: 0x48,
};

const JOB_PROFILES = {
  auto: { label: 'Auto (Karakter Job)' },
  warrior: { label: 'Warrior' },
  rogue: { label: 'Rogue (Asas)' },
  archer: { label: 'Rogue (Archer)' },
  mage: { label: 'Mage' },
  priest: { label: 'Priest' },
};

const DEFAULT_MEM = {
  active: false,
  minimized: false,
  tab: 'attack',
  job: 'auto',
  speedMs: 360,
  rangeM: 55,
  autoTarget: true,
  rAttack: true,
  autoBuff: true,
  autoLoot: true,
  autoPotHp: true,
  hpPct: 68,
  autoPotMp: true,
  mpPct: 35,
  autoTown: false,
  townPct: 18,
  autoRoute: false,
  waypoints: [],
  wpIdx: 0,
  autoSupply: true,
  moveMult: 1.2,
  looted: 0,
  kills: 0,
  supplies: 0,
};

const loadMem = () => {
  try { return { ...DEFAULT_MEM, ...JSON.parse(localStorage.getItem(MEM_KEY) || '{}') }; } catch { return { ...DEFAULT_MEM }; }
};
const saveMem = (m) => { try { localStorage.setItem(MEM_KEY, JSON.stringify(m)); } catch {} };

let YETENEK_DB = null;
function loadYetenekler() {
  if (!YETENEK_DB) {
    YETENEK_DB = fetch('./assets/yetenek/yetenekler.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j?.yetenekler || {})
      .catch(() => ({}));
  }
  return YETENEK_DB;
}

function classGroupOf(cls) {
  const c = Number(cls) || 1;
  if ([1, 5, 6].includes(c)) return 1;
  if ([2, 7, 8].includes(c)) return 2;
  if ([3, 9, 10].includes(c)) return 3;
  if ([4, 11, 12].includes(c)) return 4;
  if ([13, 14, 15].includes(c)) return 13;
  return 1;
}

function validSkillPrefixes(nation, cls) {
  const ulus = Number(nation) === 2 ? 2 : 1;
  const g = classGroupOf(cls);
  const byGrp = { 1: [1, 5, 6], 2: [2, 7, 8], 3: [3, 9, 10], 4: [4, 11, 12], 13: [13, 14, 15] };
  return new Set((byGrp[g] || [1]).map((c) => ulus * 100 + c));
}

function pickClassSkills(yetenekler, chr, mode, hasBow) {
  if (!yetenekler || !chr) return { attacks: [], buffs: [], heals: [] };
  const prefixes = validSkillPrefixes(chr.nation, chr.class);
  const lv = Number(chr.level) || 1;
  const grp = classGroupOf(chr.class);
  const isArcher = mode === 'archer' || (mode === 'auto' && grp === 2 && hasBow);
  const attacks = [], buffs = [], heals = [];

  for (const s of Object.values(yetenekler)) {
    if (!s?.id) continue;
    const pref = Math.floor(Number(s.id) / 1000);
    if (!prefixes.has(pref)) continue;
    if ((Number(s.seviye) || 0) > lv) continue;
    const num = Number(s.id) % 1000;
    const ad = String(s.ad || '');
    if (/dribble|shoot|teleport|summon|blink|gate|resurrection/i.test(ad)) continue;

    // Buffs (tip1 === 4, target self)
    if (s.tip1 === 4 && (s.hedef === 1 || s.hedef === 6)) {
      if (/sprint|swift|defense|strength|armor|fresh|insensibility|wolf/i.test(ad)) {
        // Avoid Wolf if no blood of wolf unless item check later
        buffs.push(s);
      }
      continue;
    }
    // Self heals
    if (s.tip1 === 3 && /heal|minor|restore/i.test(ad) && (s.hedef === 1 || s.hedef === 2 || s.hedef === 6)) {
      heals.push(s);
      continue;
    }
    // Offensive skills by class / weapon
    if (s.hedef === 7 || s.hedef === 5) {
      if (grp === 2) {
        if (isArcher && s.tip1 === 2 && !/blow/i.test(ad)) attacks.push(s);
        else if (!isArcher && s.tip1 === 1 && (!hasBow)) attacks.push(s);
      } else if (grp === 3) {
        if (s.tip1 === 3 && Number(s.alan || 0) === 0) attacks.push(s);
      } else if (grp === 4) {
        if ((s.tip1 === 1 || s.tip1 === 3) && !/heal|cure|malice|parasite/i.test(ad)) attacks.push(s);
      } else {
        if (s.tip1 === 1) attacks.push(s);
      }
    }
  }
  attacks.sort((a, b) => (b.seviye || 0) - (a.seviye || 0) || (b.id || 0) - (a.id || 0));
  heals.sort((a, b) => (b.seviye || 0) - (a.seviye || 0));
  // Keep best 4 usable attacks + basic Stroke fallback
  return {
    attacks: attacks.slice(0, 5),
    buffs: buffs.slice(0, 3),
    heals: heals.slice(0, 2),
  };
}

const KO_PTR = {
  readChr() {
    const ko = window.__ko;
    const c = ko?.character;
    const p = ko?.player?.position;
    if (!c) return null;
    const st = ko?.state?.combat?.stats || {};
    return {
      id: c.id,
      name: c.name,
      zone: c.zone || 'moradon',
      nation: Number(c.nation) || 1,
      class: Number(c.class) || 1,
      hp: Number(st.hp ?? c.hp) || 0,
      maxHp: Number(st.max_hp ?? c.max_hp) || 1,
      mp: Number(st.mp ?? c.mp) || 0,
      maxMp: Number(st.max_mp ?? c.max_mp) || 1,
      x: p?.x ?? 0,
      y: p?.y ?? 0,
      z: p?.z ?? 0,
      exp: Number(st.exp ?? c.exp) || 0,
      level: Number(st.level ?? c.level) || 1,
      gold: Number(st.gold ?? c.gold) || 0,
    };
  },
  findNearestMob(rangeM) {
    const cb = window.__ko?.state?.combat;
    const p = window.__ko?.player?.position;
    if (!cb?.mobs || !p) return null;
    let best = null, bestD = rangeM;
    for (const m of cb.mobs.values()) {
      if (cb.genie?.olu?.(m) || m.dying > performance.now() || !(Number(m.hp) > 0) || !m.pos) continue;
      const d = Math.hypot(m.pos.x - p.x, m.pos.z - p.z);
      if (d < bestD) { bestD = d; best = m; }
    }
    return best;
  },
};

function moveStepToward(ko, tx, tz, stepSize) {
  const p = ko?.player?.position;
  if (!p) return true;
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  if (d < 0.8) {
    ko.state.avatar?.setClip?.('breath');
    return true;
  }
  const step = Math.min(d, stepSize);
  const col = ko.state?.col, hAt = ko.state?.heightAt;
  const baseAng = Math.atan2(dx, dz);
  const angles = col ? [0, 0.65, -0.65, 1.25, -1.25] : [0];
  for (const off of angles) {
    const ang = baseAng + off;
    const ux = Math.sin(ang), uz = Math.cos(ang);
    const nx = p.x + ux * step, nz = p.z + uz * step;
    const ny = typeof hAt === 'function' ? (hAt(nx, nz) ?? p.y) : p.y;
    if (Math.abs(ny - p.y) > step * 2.0 + 0.6) continue;
    if (col) {
      const hit = col.segment(p.x, p.y + 0.8, p.z, ux, 0, uz, step + 0.45);
      if (hit >= 0) continue;
    }
    p.x = nx; p.y = ny; p.z = nz;
    ko.state.target = null;
    ko.state.yaw = ang;
    ko.state.avatar?.setClip?.('run');
    return false;
  }
  return false;
}

export function initGitKoPlugin() {
  if (document.getElementById('gk-koxp-box')) return;
  const mem = loadMem();
  let timer = null, skillIdx = 0, buffIdx = 0, tick = 0, busyStep = false;
  let potHpCd = 0, potMpCd = 0, townCd = 0, lastKilledMobId = null;
  const skillCd = new Map();
  const pktLog = [];

  loadYetenekler();

  const box = document.createElement('div');
  box.id = 'gk-koxp-box';
  box.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9900;width:308px;border-radius:10px;background:rgba(10,13,20,0.95);border:1px solid rgba(212,175,55,0.6);color:#f0e6c8;font:12px/1.35 system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,0.7);backdrop-filter:blur(8px);overflow:hidden';

  const rowCss = 'display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px';
  const inpCss = 'background:#161b26;color:#fff;border:1px solid #3a4256;border-radius:5px;padding:2px 5px;font-size:11px';

  box.innerHTML = `
    <div id="gkk-head" style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:linear-gradient(90deg,rgba(212,175,55,0.24),rgba(20,25,38,0.94));border-bottom:1px solid rgba(212,175,55,0.3);cursor:move;user-select:none">
      <span style="font-weight:800;color:#ffd56b">⚡ GitKo Koxp v4.5</span>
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
        <div style="${rowCss}"><span>Job:</span><select id="gkk-job" style="${inpCss};flex:1">${Object.entries(JOB_PROFILES).map(([k, v]) => `<option value="${k}" ${mem.job === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div>
        <div style="${rowCss}"><span>Hız (ms):</span><input id="gkk-speed" type="number" min="150" max="2000" step="50" value="${mem.speedMs}" style="${inpCss};width:62px"><span>Menzil:</span><input id="gkk-range" type="number" min="10" max="150" value="${mem.rangeM}" style="${inpCss};width:50px"></div>
        <div style="${rowCss}">
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-target" type="checkbox" ${mem.autoTarget ? 'checked' : ''}> Oto Target</label>
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-r" type="checkbox" ${mem.rAttack ? 'checked' : ''}> R+Skill Kombo</label>
        </div>
        <div style="${rowCss}">
          <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input id="gkk-buff" type="checkbox" ${mem.autoBuff ? 'checked' : ''}> Oto Buff/Sprint</label>
          <span>Yürüme:</span><input id="gkk-move" type="number" min="0.8" max="2.5" step="0.2" value="${mem.moveMult}" style="${inpCss};width:50px">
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
          <button id="gkk-do-supply" style="${inpCss};cursor:pointer">RPR Yap</button>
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
        Hazır · ${mem.kills} kill · ${mem.looted} kutu · ${mem.supplies} RPR
      </div>
    </div>
  `;
  document.body.append(box);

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

  async function useInventoryPot(ko, chr, isHp) {
    const items = ko.state?.inv?.items;
    if (items) {
      for (const [slot, entry] of items) {
        if (slot < 14 || slot > 41) continue;
        const num = Number(entry?.row?.item_num || 0);
        const kind = Number(entry?.it?.Kind || 0);
        const nm = String(entry?.it?.strName || '');
        const matchHp = kind === 97 || (num >= 389010000 && num <= 389015999) || /hp|healing pot|water of/i.test(nm);
        const matchMp = kind === 98 || (num >= 389016000 && num <= 389021999) || /mp|mana pot|potion of soul/i.test(nm);
        if ((isHp && matchHp) || (!isHp && matchMp)) {
          const { data } = await ko.sb.rpc('esya_kullan', { p_char: chr.id, p_slot: slot });
          if (data?.ok) {
            ko.state.combat?.applyStats?.(data);
            ko.state.inv?.reload?.();
            ko.state.combat?.benFx?.(isHp ? 10001 : 10002, { boyut: 0.7 });
            logPkt('SEND', OPCODE.WIZ_ITEM_GET, `${isHp ? 'HP' : 'MP'} pot slot=${slot}`);
            return true;
          }
        }
      }
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { key: isHp ? '9' : '0', bubbles: true }));
    return false;
  }

  async function doSupplyRepair(ko) {
    const chr = KO_PTR.readChr();
    if (!ko?.sb || !chr) return;
    logPkt('SEND', OPCODE.WIZ_TRADE_NPC, 'RPR+Supply');
    const { data } = await ko.sb.rpc('npc_repair', { p_char: chr.id, p_onay: true });
    if (data?.ok) {
      ko.state?.inv?.reload?.();
      ko.hud?.notice?.('Koxp: Eşyalar tamir edildi (RPR).', 'bilgi');
      logPkt('RECV', OPCODE.WIZ_TRADE_NPC, `repaired=${data.adet ?? 0} cost=${data.tutar ?? 0}`);
    }
    mem.supplies++; saveMem(mem);
    $('#gkk-stats').textContent = `RPR tamam · ${mem.kills} kill · ${mem.looted} kutu · ${mem.supplies} RPR`;
  }

  async function doTown(ko) {
    const chr = KO_PTR.readChr();
    if (!ko || !chr) return;
    logPkt('SEND', OPCODE.WIZ_TOWN, 'TOWN');
    ko.state?.combat?.cancel?.();
    if (typeof ko.hud?.onTown === 'function') ko.hud.onTown();
    else {
      await ko.sb?.rpc?.('town', { p_char: chr.id }).catch(() => {});
      if (ko.player?.position) {
        ko.player.position.x = 306; ko.player.position.z = 352;
        if (ko.state?.heightAt) ko.player.position.y = ko.state.heightAt(306, 352);
      }
    }
  }

  async function collectNearbyBoxes(ko, chr) {
    if (!ko?.sb) return;
    const { data: rows } = await ko.sb.from('loot_boxes').select('id,x,z').eq('zone', chr.zone).limit(10);
    for (const r of rows || []) {
      const d = Math.hypot((r.x ?? chr.x) - chr.x, (r.z ?? chr.z) - chr.z);
      if (d > Math.max(45, mem.rangeM)) continue;
      logPkt('SEND', OPCODE.WIZ_ITEM_GET, `box=${r.id}`);
      const res = await ko.sb.rpc('pet_topla', { p_char: chr.id, p_box: r.id, p_x: chr.x, p_z: chr.z }).catch(() => null);
      if (res?.data?.ok) {
        mem.looted++; saveMem(mem);
        ko.state?.inv?.reload?.();
        if (res.data.total_gold != null) ko.state?.combat?.applyStats?.({ gold: res.data.total_gold });
        logPkt('RECV', OPCODE.WIZ_ITEM_GET, `gold=+${res.data.gold || 0} items=${res.data.alinan?.length || 0}`);
      }
    }
  }

  function stepRoute(ko) {
    if (!mem.autoRoute || !mem.waypoints.length || !ko?.player?.position) return;
    const wp = mem.waypoints[mem.wpIdx % mem.waypoints.length];
    const d = Math.hypot(wp.x - ko.player.position.x, wp.z - ko.player.position.z);
    if (d < 2.0) { mem.wpIdx = (mem.wpIdx + 1) % mem.waypoints.length; saveMem(mem); }
    else {
      moveStepToward(ko, wp.x, wp.z, 2.2 * (Number(mem.moveMult) || 1.2));
      logPkt('SEND', OPCODE.WIZ_MOVE, `wp=(${wp.x},${wp.z})`);
    }
  }

  async function step() {
    if (!mem.active || busyStep) return;
    busyStep = true;
    try {
      const ko = window.__ko;
      const chr = KO_PTR.readChr();
      const cb = ko?.state?.combat;
      if (!ko || !chr || !cb || cb.dead || ko.state?.baslamadi) return;

      tick++;
      const now = performance.now();
      const hasBow = !!cb.takiliYay?.();
      const yetenekler = await loadYetenekler();
      const { attacks, buffs, heals } = pickClassSkills(yetenekler, chr, mem.job, hasBow);

      if (mem.autoTown && chr.hp > 0 && chr.hp < chr.maxHp * (mem.townPct / 100) && now > townCd) {
        townCd = now + 8000;
        await doTown(ko);
        return;
      }

      if (mem.autoPotHp && chr.hp > 0 && chr.hp < chr.maxHp * (mem.hpPct / 100) && now > potHpCd) {
        potHpCd = now + 1800;
        await useInventoryPot(ko, chr, true);
      }
      if (mem.autoPotMp && chr.mp < chr.maxMp * (mem.mpPct / 100) && now > potMpCd) {
        potMpCd = now + 2000;
        await useInventoryPot(ko, chr, false);
      }

      if (mem.autoBuff && buffs.length && tick % 18 === 0 && !cb.genie?.mesgul?.()) {
        const bf = buffs[buffIdx++ % buffs.length];
        const bNext = skillCd.get(bf.id) || 0;
        if (now >= bNext && chr.mp >= (bf.mp || 0)) {
          skillCd.set(bf.id, now + Math.max(8000, (bf.bekleme || 45) * 1000));
          logPkt('SEND', OPCODE.WIZ_MAGIC_PROCESS, `buff=${bf.id}(${bf.ad})`);
          await cb.useSkill?.(bf);
        }
      }

      if (mem.autoSupply && tick % 120 === 0) await doSupplyRepair(ko);

      if (mem.autoLoot && tick % 3 === 0) await collectNearbyBoxes(ko, chr);

      let statusSkill = attacks[0]?.ad || 'R-Attack';
      if (mem.autoTarget) {
        let mob = cb.target && !cb.genie?.olu?.(cb.target) && Number(cb.target.hp) > 0 ? cb.target : null;
        if (!mob) {
          if (lastKilledMobId != null) {
            mem.kills++; saveMem(mem);
            lastKilledMobId = null;
          }
          mob = KO_PTR.findNearestMob(mem.rangeM);
        }
        if (mob) {
          lastKilledMobId = mob.id;
          cb.genie?.sec?.(mob);
          const dx = mob.pos.x - chr.x, dz = mob.pos.z - chr.z;
          const distM = Math.hypot(dx, dz);
          const atkSk = attacks.length ? attacks[skillIdx % attacks.length] : null;
          const ranged = atkSk ? (atkSk.tip1 === 2 || atkSk.tip1 === 3) : hasBow;
          const reach = ranged ? (atkSk?.tip1 === 2 ? (cb.yayMenzili?.() || 22) : 17) : 2.9;

          if (distM > reach) {
            moveStepToward(ko, mob.pos.x, mob.pos.z, 2.5 * (Number(mem.moveMult) || 1.2));
            statusSkill = `Koşuyor → ${mob.t?.name || 'Mob'} (${Math.round(distM)}m)`;
          } else {
            ko.state.target = null;
            ko.state.yaw = Math.atan2(dx, dz);
            if (mem.rAttack && !ranged && !cb.genie?.saldiriyor?.()) {
              cb.genie?.saldir?.(mob);
            }
            if (atkSk && !cb.genie?.mesgul?.() && chr.mp >= (atkSk.mp || 0)) {
              const cdAt = skillCd.get(atkSk.id) || 0;
              if (now >= cdAt) {
                skillIdx++;
                const cdMs = Math.max(450, (Number(atkSk.bekleme) || 10) * 100);
                skillCd.set(atkSk.id, now + cdMs);
                statusSkill = atkSk.ad;
                logPkt('SEND', OPCODE.WIZ_MAGIC_PROCESS, `skill=${atkSk.id}(${atkSk.ad}) mob=${mob.id}`);
                const res = await cb.useSkill?.(atkSk);
                if (res?.ok) logPkt('RECV', OPCODE.WIZ_MAGIC_PROCESS, `ok mob=${mob.id}`);
              }
            }
          }
        } else {
          stepRoute(ko);
          statusSkill = mem.autoRoute && mem.waypoints.length ? 'Oto Rota' : 'Hedef Aranıyor';
        }
      } else {
        stepRoute(ko);
      }

      if (heals.length && chr.hp > 0 && chr.hp < chr.maxHp * 0.6 && !cb.genie?.mesgul?.()) {
        const hs = heals[0];
        if (chr.mp >= (hs.mp || 0) && now >= (skillCd.get(hs.id) || 0)) {
          skillCd.set(hs.id, now + 2200);
          await cb.useSkill?.(hs);
        }
      }

      $('#gkk-stats').textContent = `Aktif · ${mem.kills} kill · ${mem.looted} kutu · ${mem.supplies} RPR · ${statusSkill}`;
    } finally {
      busyStep = false;
    }
  }

  function syncLoop() {
    if (timer) { clearInterval(timer); timer = null; }
    if (mem.active) timer = setInterval(() => { step().catch(() => {}); }, Math.max(180, Number(mem.speedMs) || 360));
    const btn = $('#gkk-toggle');
    btn.textContent = mem.active ? 'AÇIK' : 'KAPALI';
    btn.style.background = mem.active ? '#2c7a3f' : '#2a2f3d';
    if (!mem.active) {
      $('#gkk-stats').textContent = `Duraklatıldı · ${mem.kills} kill · ${mem.looted} kutu · ${mem.supplies} RPR`;
    }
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
  $('#gkk-range').addEventListener('change', (e) => { mem.rangeM = Number(e.target.value) || 55; saveMem(mem); });
  $('#gkk-target').addEventListener('change', (e) => { mem.autoTarget = e.target.checked; saveMem(mem); });
  $('#gkk-r').addEventListener('change', (e) => { mem.rAttack = e.target.checked; saveMem(mem); });
  $('#gkk-buff').addEventListener('change', (e) => { mem.autoBuff = e.target.checked; saveMem(mem); });
  $('#gkk-move').addEventListener('change', (e) => { mem.moveMult = Number(e.target.value) || 1.2; saveMem(mem); });
  $('#gkk-loot').addEventListener('change', (e) => { mem.autoLoot = e.target.checked; saveMem(mem); });
  $('#gkk-pot-hp').addEventListener('change', (e) => { mem.autoPotHp = e.target.checked; saveMem(mem); });
  $('#gkk-hp-pct').addEventListener('change', (e) => { mem.hpPct = Number(e.target.value) || 68; saveMem(mem); });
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
  $('#gkk-do-supply').addEventListener('click', () => doSupplyRepair(window.__ko));
  $('#gkk-pkt-send').addEventListener('click', () => {
    const hex = $('#gkk-pkt-hex').value.trim(); if (!hex) return;
    logPkt('INJ', parseInt(hex.slice(0, 2), 16) || 0, hex);
    $('#gkk-pkt-hex').value = '';
  });
  $('#gkk-reset').addEventListener('click', () => { Object.assign(mem, DEFAULT_MEM); saveMem(mem); location.reload(); });

  window.__koKoxp = { step, doSupplyRepair, doTown, mem };
  if (mem.active) syncLoop();
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGitKoPlugin);
  else initGitKoPlugin();
}
