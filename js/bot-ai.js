// GitKo Living AI World Engine: 500 GTA6-Style Open-World Smart Bots (250 Karus + 250 El Morad)
// Handles living Moradon markets, anvil crafters, dungeon/field EXP parties, 70v70 Ronark Land PK warfare,
// smart player awareness (healing/assisting/taunting/remembering rivals/chat/PMs/parties/trades),
// stamina/resting routines, cross-zone travel, and live Open-World telemetry.
(() => {
  const g = globalThis;

  // Verified OpenKO item numbers from assets/solo/items.json
  const GEAR_PRESETS = {
    warrior: [
      { slot: 1, item_num: 205003007 }, { slot: 4, item_num: 205001007 },
      { slot: 10, item_num: 205002007 }, { slot: 12, item_num: 205004007 },
      { slot: 13, item_num: 205005007 }, { slot: 6, item_num: 156210007 },
    ],
    warrior2: [
      { slot: 1, item_num: 205003008 }, { slot: 4, item_num: 205001008 },
      { slot: 10, item_num: 205002008 }, { slot: 12, item_num: 205004008 },
      { slot: 13, item_num: 205005008 }, { slot: 6, item_num: 149101227 },
    ],
    rogue: [
      { slot: 1, item_num: 245003007 }, { slot: 4, item_num: 245001007 },
      { slot: 10, item_num: 245002007 }, { slot: 12, item_num: 245004007 },
      { slot: 13, item_num: 245005007 }, { slot: 6, item_num: 111210007 },
      { slot: 8, item_num: 111110007 },
    ],
    archer: [
      { slot: 1, item_num: 245003007 }, { slot: 4, item_num: 245001007 },
      { slot: 10, item_num: 245002007 }, { slot: 12, item_num: 245004007 },
      { slot: 13, item_num: 245005007 }, { slot: 6, item_num: 168410007 },
    ],
    mage: [
      { slot: 1, item_num: 265003007 }, { slot: 4, item_num: 265001007 },
      { slot: 10, item_num: 265002007 }, { slot: 12, item_num: 265004007 },
      { slot: 13, item_num: 265005007 }, { slot: 6, item_num: 181110007 },
    ],
    priest: [
      { slot: 1, item_num: 285003007 }, { slot: 4, item_num: 285001007 },
      { slot: 10, item_num: 285002007 }, { slot: 12, item_num: 285004007 },
      { slot: 13, item_num: 285005007 }, { slot: 6, item_num: 146210007 },
      { slot: 8, item_num: 179101297 },
    ],
  };

  const MERCHANT_CATALOG = [
    [156210007, 45000000, 1], [156210008, 135000000, 1], [111210007, 48000000, 1],
    [111110007, 18000000, 1], [181110007, 36000000, 1], [168410007, 29000000, 1],
    [146210007, 34000000, 1], [149101227, 92000000, 1], [179101297, 68000000, 1],
    [205001007, 22000000, 1], [205002007, 19000000, 1], [205003007, 14000000, 1],
    [245001007, 24000000, 1], [245002007, 20000000, 1], [265001007, 15000000, 1],
    [285001007, 16000000, 1], [379021000, 1250000, 20], [379025000, 1350000, 10],
    [381001000, 45000, 25], [379099000, 9500, 30], [320310126, 250000000, 1],
    [340410109, 210000000, 1], [330110255, 190000000, 1],
  ];

  const KARUS_BASE_NAMES = [
    'KralWarrior', 'xShadowBlade', 'KarusMageTR', 'BufferBaba', 'AsasKral',
    'RebornOrc', 'BuzPrensi', 'KaosEfendisi', 'AnkaPriest', 'KaraSovalye',
    'TurkoAsas', 'EfendiWarr', 'DarkTuarek', 'ZehirOkcu', 'KanliBalta',
    'DeliKurian', 'OrkSamani', 'DemirYumruk', 'GeceAvcisi', 'AtesBuyucusu',
    'KuzeyKurtu', 'OlumMelegi', 'SertCocuk', 'VahsiOrk', 'PazarciEmmi',
    'TicaretUstasi', 'AnvilKrali', 'UygunFiyat', 'Kelepirci', 'NoahAvcisi',
    'BowlKrali', 'SpikeMaster', 'SupernovaTR', 'CansizPriest', 'TankBaba',
    'LufersonGenc', 'ApostleCisi', 'UrukAvcisi', 'EslantKrali', 'CzYamyami',
    'ArdreamBeyi', 'KurianTR', 'DarbeVuran', 'GaddarAsas', 'KeskinNisan',
    'BuyuUstasi', 'YikilmazWarr', 'KutsalSifa', 'KaraFirtina', 'SonSavasci',
  ];

  const ELMO_BASE_NAMES = [
    'SirArthur', 'HolyLight', 'ElmoAsas', 'NovaQueen', 'BladeMaster',
    'HealMePls', 'AresKing', 'EagleEyeTR', 'ValkyrieX', 'PaladinCan',
    'GoldenSword', 'LightMage', 'JusticeBow', 'SacredPriest', 'BraveHeart',
    'SilverArrow', 'StormKnight', 'PhoenixFlame', 'AngelTouch', 'AresLegend',
    'RoyalMerchant', 'ElmoTuccar', 'BuscuAbi', 'ChitinSatan', 'UpgradePro',
    'RaptorBayi', 'ItemCenneti', 'BowlAvcisi', 'KritikVurus', 'MeteorRain',
    'DbPriest', 'AsasGirl', 'OkcuKral', 'SovalyeBerk', 'KardelenTR',
    'ElMoradBeyi', 'KoboldAvci', 'AshKnightTR', 'DarkMarePro', 'EslantHeal',
    'ArdreamKing', 'PorutuGucu', 'DemirKalkan', 'YildirimMage', 'SifaciEce',
    'GokhanWar', 'CesurYurek', 'KutsalKilic', 'SonSovalye', 'AydinlikOk',
  ];

  const KARUS_ROOTS = [
    'Kaos', 'Golge', 'Ork', 'Zehir', 'Buz', 'Ates', 'Kara', 'Vahsi', 'Kanli', 'Demir',
    'Kral', 'Kurian', 'Tuarek', 'Yaban', 'Gaddar', 'Sert', 'Firtina', 'Kuzey', 'Gece', 'Hancer',
    'Balta', 'Reborn', 'Tank', 'Spike', 'Nova',
  ];
  const ELMO_ROOTS = [
    'Sir', 'Holy', 'Ares', 'Valkyrie', 'Phoenix', 'Altin', 'Isik', 'Adalet', 'Cesur', 'Kral',
    'Gumus', 'Yildirim', 'Efsane', 'Kutsal', 'Melek', 'Sovalye', 'Blade', 'Storm', 'Falcon', 'Nova',
    'Guardian', 'Light', 'Shield', 'Arrow', 'Divine',
  ];
  const NAME_SUFFIXES = [
    'TR', 'Pro', 'Bey', 'King', 'Asas', 'Warr', 'Mage', 'Priest', '06', '34',
    '35', 'X', 'II', 'Prime', 'PvP', 'Solo', 'Reis', 'Pasa', 'Boss', 'Ghost',
  ];

  function generateNationNames(nation, count, seen) {
    const base = nation === 1 ? KARUS_BASE_NAMES : ELMO_BASE_NAMES;
    const roots = nation === 1 ? KARUS_ROOTS : ELMO_ROOTS;
    const out = [];
    for (const n of base) {
      if (out.length < count && !seen.has(n.toLowerCase())) {
        seen.add(n.toLowerCase());
        out.push(n);
      }
    }
    let idx = 0;
    while (out.length < count) {
      const r = roots[idx % roots.length];
      const sf = NAME_SUFFIXES[Math.floor(idx / roots.length) % NAME_SUFFIXES.length];
      const num = idx >= roots.length * NAME_SUFFIXES.length ? String(Math.floor(idx / 50) + 1) : '';
      const cand = `${r}${sf}${num}`.slice(0, 18);
      if (!seen.has(cand.toLowerCase())) {
        seen.add(cand.toLowerCase());
        out.push(cand);
      }
      idx++;
    }
    return out;
  }

  const CLANS = {
    1: [
      { id: 101, name: 'OttomanEmpire', grade: 1, cape: 11 },
      { id: 102, name: 'BloodBrothers', grade: 2, cape: 14 },
      { id: 103, name: 'HellGuards', grade: 3, cape: 12 },
      { id: 104, name: 'ShadowsTR', grade: 4, cape: 16 },
      { id: 105, name: 'ChaosArmy', grade: 5, cape: 18 },
    ],
    2: [
      { id: 201, name: 'KnightsOfAres', grade: 1, cape: 10 },
      { id: 202, name: 'RoyalCrusade', grade: 2, cape: 13 },
      { id: 203, name: 'HolyTemplars', grade: 3, cape: 15 },
      { id: 204, name: 'PhoenixGuard', grade: 4, cape: 17 },
      { id: 205, name: 'ValkyrieClan', grade: 5, cape: 11 },
    ],
  };

  const SHOP_TITLES = [
    'WTS +7 Raptor / Shard / Chitin ucuz!',
    'BUS 1.25m & Upgrade Sc Satis',
    '+7/+8 Itemler Gel Vatandas',
    'Toptan Chitin & Crimson +7',
    'Unique Taki & Silah Pazari',
    'En Ucuz Scroll & Pot Burada',
    'Pazarlik Olur PM At Kral',
    'Taze Shard +8 / Raptor +8 Burada!',
  ];

  const IDLE_CHATS = {
    merchant: [
      'Raptor +7 ve Shard +7 tezgahda gelin!',
      'BUS lazim olan ceksin 1.25m dip fiyat.',
      'Chitin +7 set parcalari pazarda beyler.',
      'Takas veya indirim icin PM atabilirsiniz.',
      'Ucuz pot ve scrollar kosedeki tezgahda!',
    ],
    anvil: [
      'Hadi bismillah +7 deniyorum!',
      'Anvil bugun cok yakiyor aman dikkat :(',
      'Kim +8 basti az once tebrikler!',
      'Trina atip +8 salliyorum sans dileyin!',
    ],
    city: [
      'Selamun aleykum Moradon ahalisi!',
      'CZ cikacak var mi pt kuralim?',
      'Bankaya ugrayip Eslant geciyorum.',
      '500 kisi aktif dunya efsane akiyor!',
      'Arena vs gelecek yazsin, kapisalim!',
    ],
    exp: [
      'Moblar guzel exp veriyor seri devam!',
      'Priest canimiza yetisiyorsun kralsin.',
      'Drop duserse paylasiriz gencler.',
      'Pt +1 yer var mi diye soran yazsin!',
      'Seri donun bu slot cok bereketli.',
    ],
    pk: [
      'Bowl temiz degil dikkatli ilerleyin!',
      'Karsi irk cok kalabalik arkadan dolasalim.',
      'Tek yemeyin pot basin devam!',
      '1v1 gel korkma!',
      'Mage ekip hazir mi? Novayla giriyoruz!',
    ],
    arena: [
      'Arenada vs atacak var mi?',
      'Guzel hasar cikti eline saglik!',
      'Pot basmak yok saf bilek vs!',
    ],
  };

  const PERSONALITIES = ['aggressive', 'tactical', 'friendly', 'greedy', 'protector'];

  const rand = (seed) => {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
  const dist = (x1, z1, x2, z2) => Math.hypot(x1 - x2, z1 - z2);

  function baseClassFor(cls) {
    const c = Number(cls) || 1;
    if (c >= 13) return 13;
    if (c <= 4) return c;
    return [0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4][c] || 1;
  }

  function buildBotRoster(getItemFn) {
    const bots = [];
    const globalSeen = new Set();
    // Allocation per nation: 250 Karus + 250 El Morad = 500 smart open-world bots!
    // Per nation (0..249):
    //   0..11   (12): Moradon Merchants (total 24 market stalls)
    //   12..18  (7):  Moradon Anvil Crafters (total 14)
    //   19..30  (12): Moradon City Travelers / Socialites (total 24)
    //   31..39  (9):  Moradon Arena Duelists (total 18)
    //   40..59  (20): Moradon Field EXP Parties (total 40 hunting outside walls)
    //   60..129 (70): Ronark Land / CZ (freezone_b) Squad Warfare (total 140)
    //   130..154 (25): Ardream (freezone) PK Squads (total 50)
    //   155..174 (20): Runar / War Zone (battlezone_b / war_a) Skirmishers (total 40)
    //   175..199 (25): Eslant (eslantzone) High-Level EXP & Boss Hunters (total 50)
    //   200..244 (45): Home Nation Castle & Slay Zones (karus2004 / elmo2004) (total 90)
    //   245..249 (5):  Arena / Delos Dungeon (arena / dungeon_b1th) Gladiators (total 10)
    for (const nation of [1, 2]) {
      const names = generateNationNames(nation, 250, globalSeen);
      const clans = CLANS[nation];
      const baseId = nation === 1 ? 2001 : 2501;

      for (let i = 0; i < 250; i++) {
        const id = baseId + i;
        const name = names[i];
        const r1 = rand(id * 3 + 1), r2 = rand(id * 5 + 7), r3 = rand(id * 11 + 13);

        let role = 'pk', zone = 'freezone_b', level = 72 + Math.floor(r1 * 12);
        let ax = 1020, az = 980, respawnX = 1020, respawnZ = 980;
        let partyId = null;

        if (i < 12) {
          role = 'merchant'; zone = 'moradon'; level = 55 + Math.floor(r1 * 28);
          const lane = Math.floor(i / 6);
          const col = i % 6;
          ax = 320 + col * 6.8 + (r2 - 0.5) * 1.2;
          az = (nation === 1 ? 354 - lane * 4.5 : 388 + lane * 4.5) + (r3 - 0.5) * 1.5;
          respawnX = ax; respawnZ = az;
        } else if (i < 19) {
          role = 'anvil'; zone = 'moradon'; level = 60 + Math.floor(r1 * 22);
          const aidx = i - 12;
          ax = 302 + (aidx % 4) * 3.2 + (nation - 1) * 1.5;
          az = 349 + Math.floor(aidx / 4) * 3.5;
          respawnX = 320; respawnZ = 370;
        } else if (i < 31) {
          role = 'city'; zone = 'moradon'; level = 45 + Math.floor(r1 * 38);
          const cidx = i - 19;
          ax = 315 + (cidx * 17) % 85;
          az = 335 + (cidx * 23) % 90;
          respawnX = 350; respawnZ = 370;
        } else if (i < 40) {
          role = 'arena'; zone = 'moradon'; level = 68 + Math.floor(r1 * 15);
          const arIdx = i - 31;
          ax = 696 + (arIdx % 5) * 7.5;
          az = (nation === 1 ? 450 : 478) + Math.floor(arIdx / 5) * 6;
          respawnX = ax; respawnZ = az;
        } else if ((nation === 1 && i >= 40 && i < 43) || (nation === 2 && i >= 40 && i < 42)) {
          role = 'exp'; zone = 'moradon'; level = 5 + Math.floor(r1 * 25);
          const slotIdx = nation === 1 ? (i - 40) : (3 + (i - 40)); // 5 total bots across 5 distinct Moradon slots
          const camps = [[250, 290], [210, 240], [160, 195], [115, 255], [410, 275]];
          const cp = camps[slotIdx % camps.length];
          ax = cp[0] + (r2 - 0.5) * 18;
          az = cp[1] + (r3 - 0.5) * 18;
          respawnX = 330; respawnZ = 355;
          partyId = (nation === 1 ? 9100 : 9200);
        } else if (i < 130) {
          role = 'pk'; zone = 'freezone_b'; level = 70 + Math.floor(r1 * 14);
          const sq = i - 60;
          if (sq < 35) { // Bowl central war
            ax = 955 + ((sq * 31) % 140);
            az = 915 + ((sq * 47) % 130);
          } else if (sq < 52) { // Bridges & Gate skirmishes
            ax = nation === 1 ? 700 + (sq - 35) * 28 : 1430 - (sq - 35) * 28;
            az = nation === 1 ? 555 + ((sq * 19) % 160) : 1245 - ((sq * 19) % 160);
          } else { // Farm / Cardinal / Blood Don / Dark Mare
            ax = 1690 + ((sq - 52) * 23) % 120;
            az = 300 + ((sq * 29) % 180);
          }
          respawnX = nation === 1 ? 615 : 1465;
          respawnZ = nation === 1 ? 625 : 1320;
          partyId = (nation === 1 ? 9300 : 9400) + Math.floor(sq / 8);
        } else if (i < 155) {
          role = 'pk'; zone = 'freezone'; level = 55 + Math.floor(r1 * 5);
          const sq = i - 130;
          ax = 430 + ((sq * 23) % 180);
          az = 380 + ((sq * 37) % 180);
          respawnX = nation === 1 ? 430 : 620;
          respawnZ = nation === 1 ? 420 : 580;
          partyId = (nation === 1 ? 9500 : 9600) + Math.floor(sq / 8);
        } else if (i < 175) {
          role = 'pk';
          zone = i % 2 === 0 ? 'battlezone_b' : 'war_a';
          level = 62 + Math.floor(r1 * 20);
          const sq = i - 155;
          ax = 450 + ((sq * 29) % 160);
          az = 450 + ((sq * 41) % 160);
          respawnX = nation === 1 ? 260 : 760;
          respawnZ = nation === 1 ? 260 : 760;
          partyId = (nation === 1 ? 9700 : 9750) + Math.floor(sq / 8);
        } else if (i < 200) {
          role = 'exp'; zone = 'eslantzone'; level = 65 + Math.floor(r1 * 18);
          const sq = i - 175;
          ax = (nation === 1 ? 620 : 180) + ((sq * 27) % 160);
          az = (nation === 1 ? 320 : 660) + ((sq * 33) % 140);
          respawnX = 510; respawnZ = 560;
          partyId = (nation === 1 ? 9800 : 9850) + Math.floor(sq / 8);
        } else if (i < 245) {
          role = i % 4 === 0 ? 'city' : 'exp';
          zone = nation === 1 ? 'karus2004' : 'elmo2004';
          level = 35 + Math.floor(r1 * 32);
          const sq = i - 200;
          ax = (nation === 1 ? 1050 : 1400) + ((sq * 37) % 280);
          az = (nation === 1 ? 1050 : 600) + ((sq * 43) % 450);
          respawnX = nation === 1 ? 1079 : 1320;
          respawnZ = nation === 1 ? 999 : 410;
          partyId = (nation === 1 ? 9900 : 9950) + Math.floor(sq / 8);
        } else {
          role = i % 2 === 0 ? 'arena' : 'exp';
          zone = i % 2 === 0 ? 'arena' : 'dungeon_b1th';
          level = 70 + Math.floor(r1 * 13);
          ax = 128 + (r2 - 0.5) * 40;
          az = 128 + (r3 - 0.5) * 40;
          respawnX = 128; respawnZ = 128;
        }

        const roleSlot = i % 5; // 0=Warrior, 1=Sin, 2=Archer, 3=Mage, 4=Priest
        const clsMap = [5, 7, 7, 9, 11];
        let cls = clsMap[roleSlot];
        if (i % 13 === 0) cls = 13;
        const bCls = baseClassFor(cls);
        let race;
        if (nation === 1) {
          race = bCls === 13 ? 6 : bCls === 1 ? 1 : bCls === 3 ? 3 : bCls === 4 ? 4 : 2;
        } else {
          race = bCls === 13 ? 14 : bCls === 1 ? (r2 > 0.45 ? 11 : 12) : (r2 > 0.5 ? 12 : 13);
        }

        const isArcher = roleSlot === 2;
        const presetKey = bCls === 1 || bCls === 13 ? (level >= 76 ? 'warrior2' : 'warrior')
          : bCls === 2 ? (isArcher ? 'archer' : 'rogue')
          : bCls === 3 ? 'mage' : 'priest';
        const equipList = GEAR_PRESETS[presetKey].map((e) => ({ ...e, items: getItemFn ? getItemFn(e.item_num) : null }));

        const clan = clans[i % clans.length];
        const isClanLeader = i < 5;
        const maxHp = Math.round(900 + level * 52 + (bCls === 1 ? 900 : bCls === 4 ? 500 : 0));
        const maxMp = Math.round(400 + level * 28 + (bCls === 3 ? 1200 : bCls === 4 ? 900 : 0));
        const np = role === 'pk' ? Math.round(5000 + r2 * 65000) : Math.round(400 + r2 * 7000);

        bots.push({
          id,
          name,
          nation,
          race,
          cls,
          bCls,
          isArcher,
          face: Math.floor(r1 * 4),
          hair: Math.floor(r2 * 5),
          personality: PERSONALITIES[id % PERSONALITIES.length],
          mood: 'active',
          stamina: 50 + Math.floor(r3 * 50),
          restUntil: 0,
          rivals: new Set(),
          level,
          exp: Math.floor(r3 * 500000),
          kills: Math.floor(r1 * 45),
          zone,
          ax,
          az,
          respawnX,
          respawnZ,
          x: ax,
          y: 10,
          z: az,
          yaw: r1 * Math.PI * 2,
          vx: 0,
          vz: 0,
          clip: role === 'merchant' ? 'sit_breath' : 'breath',
          hp: maxHp,
          max_hp: maxHp,
          mp: maxMp,
          max_mp: maxMp,
          dead: false,
          deadUntil: 0,
          stealthUntil: 0,
          potCdUntil: 0,
          atkCdUntil: 0,
          healCdUntil: 0,
          chatCdUntil: 0,
          mvSeq: 1,
          role,
          partyId,
          clan: clan.name,
          clanId: clan.id,
          clanGrade: clan.grade,
          clanLeader: isClanLeader,
          cape: clan.cape,
          np,
          equipList,
          gearCache: null,
          merchantTitle: role === 'merchant' ? pick(SHOP_TITLES, r2) : '',
          wpX: ax,
          wpZ: az,
          nextMoveAt: 0,
          targetKind: null,
          targetId: null,
          joined: false,
          seq: Date.now() + id * 10,
        });
      }
    }
    return bots;
  }

  function buildMerchantData(bots) {
    const stalls = [];
    const items = [];
    for (const b of bots) {
      if (b.role !== 'merchant') continue;
      stalls.push({
        char_id: b.id,
        name: b.name,
        zone: 'moradon',
        server_id: 1,
        x: b.x,
        z: b.z,
        yaw: b.yaw,
        baslik: b.merchantTitle,
        tur: 'sat',
        bakan: null,
      });
      const count = 4 + (b.id % 5);
      for (let slot = 0; slot < count; slot++) {
        const entry = MERCHANT_CATALOG[(b.id * 3 + slot * 5) % MERCHANT_CATALOG.length];
        items.push({
          id: b.id * 100 + slot,
          char_id: b.id,
          idx: slot,
          item_num: entry[0],
          price: entry[1],
          count: entry[2],
          durability: 9000,
          kc: false,
        });
      }
    }
    return { stalls, items };
  }

  class GitKoBotEngine {
    constructor(opts) {
      this.opts = opts;
      this.bots = buildBotRoster(opts.getItem);
      this.botById = new Map(this.bots.map((b) => [b.id, b]));
      const m = buildMerchantData(this.bots);
      this.merchantStalls = m.stalls;
      this.merchantItems = m.items;
      this.activeZone = null;
      this.subscribedZones = new Set();
      this.playerParties = new Map();
      this.playerPartyId = null;
      this.simTimer = null;
      this.bgTimer = null;
      this.tickStep = 0;
      this.lastTick = Date.now();
      this.warScore = { karus: 412, elmo: 398 };
      this.worldFeed = [
        { ts: Date.now() - 18000, type: 'pk', text: 'xShadowBlade, Bowl merkezde EagleEyeTR oyuncusunu dusurdu! (+50 NP)' },
        { ts: Date.now() - 42000, type: 'anvil', text: 'AnvilKrali, Raptor (+8) yukseltmesinde basarili oldu!' },
        { ts: Date.now() - 75000, type: 'boss', text: 'Eslant parti ekibi (5 kisi) Talos bossunu kesti!' },
      ];
    }

    pushFeed(type, text) {
      this.worldFeed.unshift({ ts: Date.now(), type, text });
      if (this.worldFeed.length > 20) this.worldFeed.length = 20;
    }

    getWorldStats() {
      const byZone = {};
      for (const b of this.bots) byZone[b.zone] = (byZone[b.zone] || 0) + 1;
      return {
        total: this.bots.length,
        karus: this.bots.filter((b) => b.nation === 1).length,
        elmo: this.bots.filter((b) => b.nation === 2).length,
        warScore: { ...this.warScore },
        byZone,
        feed: this.worldFeed.slice(0, 8),
      };
    }

    start() {
      if (this.simTimer) return;
      if (typeof setInterval === 'function') {
        this.simTimer = setInterval(() => this.tickActive(), 340);
        this.bgTimer = setInterval(() => this.tickBackground(), 3500);
      }
    }

    stop() {
      if (this.simTimer) { clearInterval(this.simTimer); this.simTimer = null; }
      if (this.bgTimer) { clearInterval(this.bgTimer); this.bgTimer = null; }
    }

    onZoneSubscribed(zone) {
      this.activeZone = zone;
      this.subscribedZones.add(zone);
      for (const b of this.bots) {
        if (b.zone === zone) {
          b.joined = false;
          b.gearCache = null;
        }
      }
      setTimeout(() => this.pushInitialZoneBots(zone), 250);
      setTimeout(() => this.refreshAllGear(), 1800);
    }

    onKimRequest(zone, targetId) {
      const b = this.botById.get(Number(targetId));
      if (!b || b.zone !== zone) return;
      this.sendBotMeta(b, false);
      this.sendBotPos(b, true);
      this.sendBotHp(b);
    }

    buildGearForBot(b) {
      if (b.gearCache && b.gearCache.length) return b.gearCache;
      try {
        const D = g.__ko?.state?.donanim;
        if (D?.gearCodes) {
          const eq = b.equipList.map((e) => ({
            slot: e.slot,
            org: e.items?.org_num || Math.floor(e.item_num / 1000) * 1000,
            num: e.item_num,
            el: 0,
            res: e.items?.model_res || 0,
            reb: 0,
            efekt: e.items?.efekt ?? null,
          }));
          const codes = D.gearCodes(eq);
          if (codes && codes.length) b.gearCache = codes;
          return codes || [];
        }
      } catch {}
      return b.gearCache || [];
    }

    refreshAllGear() {
      if (!this.activeZone) return;
      for (const b of this.bots) {
        if (b.zone !== this.activeZone) continue;
        const gArr = this.buildGearForBot(b);
        if (gArr.length) this.sendBotMeta(b, false);
      }
    }

    metaOf(b) {
      const gear = this.buildGearForBot(b);
      const now = Date.now();
      return {
        name: b.name,
        nation: b.nation,
        race: b.race,
        face: b.face,
        hair: b.hair,
        sr: null,
        cls: b.cls,
        level: b.level,
        gear,
        gmfx: false,
        gz: now < b.stealthUntil ? 1 : 0,
        gzs: now < b.stealthUntil ? Math.ceil((b.stealthUntil - now) / 1000) : 0,
        klan: b.clan,
        kl: b.clanLeader ? 1 : 0,
        pel: { k: b.clan, n: b.cape, u: 1, v: 1 },
        bo: 100,
        don: null,
        pt: null,
        gn: b.role === 'exp' ? 1 : 0,
        un: b.np > 35000 ? 'KareliDragon' : b.np > 20000 ? 'KareliSembol' : null,
        gm: 0,
        gg: 0,
        ck: null,
        gp: 0,
        yd: null,
        mv: `b${b.mvSeq}`,
      };
    }

    sendBotMeta(b, ilk = false) {
      const m = this.metaOf(b);
      this.opts.emitZone(b.zone, 'meta', { id: String(b.id), m, ...(ilk ? { ilk: 1 } : {}) });
    }

    sendBotPos(b, force = false) {
      try {
        const hAt = g.__ko?.state?.heightAt;
        if (typeof hAt === 'function') b.y = hAt(b.x, b.z) ?? b.y;
      } catch {}
      b.seq += 1;
      const pl = {
        id: String(b.id),
        s: b.seq,
        x: +b.x.toFixed(2),
        y: +b.y.toFixed(2),
        z: +b.z.toFixed(2),
        yaw: +b.yaw.toFixed(3),
        mv: `b${b.mvSeq}`,
      };
      if (Math.abs(b.vx) >= 0.05) pl.vx = +b.vx.toFixed(2);
      if (Math.abs(b.vz) >= 0.05) pl.vz = +b.vz.toFixed(2);
      if (b.clip && b.clip !== 'breath') pl.c = b.clip;
      if (Math.hypot(b.vx, b.vz) > 3.5) pl.r = 1;
      this.opts.emitZone(b.zone, 'pos', pl);
    }

    sendBotHp(b) {
      this.opts.emitZone(b.zone, 'hp', { id: String(b.id), hp: b.hp, max_hp: b.max_hp, dead: b.dead });
    }

    sendBotChat(b, text, shout = false) {
      if (!text) return;
      this.opts.emitZone(b.zone, 'chat', {
        id: b.id,
        name: b.name,
        nation: b.nation,
        text: String(text).slice(0, 180),
        x: +b.x.toFixed(1),
        z: +b.z.toFixed(1),
        ...(shout ? { b: 1 } : {}),
      });
    }

    pushInitialZoneBots(zone) {
      const list = this.bots.filter((b) => b.zone === zone);
      const batch = (start) => {
        if (this.activeZone !== zone) return;
        const end = Math.min(list.length, start + 25);
        for (let i = start; i < end; i++) {
          const b = list[i];
          b.joined = true;
          this.sendBotMeta(b, false);
          this.sendBotPos(b, true);
          this.sendBotHp(b);
        }
        if (end < list.length) setTimeout(() => batch(end), 120);
      };
      batch(0);
    }

    getAllAsCharacters() {
      return this.bots.map((b) => ({
        id: b.id,
        name: b.name,
        nation: b.nation,
        race: b.race,
        class: b.cls,
        face: b.face,
        hair: b.hair,
        level: b.level,
        exp: b.exp,
        zone: b.zone,
        x: b.x,
        y: b.y,
        z: b.z,
        yaw: b.yaw,
        hp: b.hp,
        max_hp: b.max_hp,
        mp: b.mp,
        max_mp: b.max_mp,
        dead: b.dead,
        ulus_puani: b.np,
        server_id: 1,
        gold: 50000000,
      }));
    }

    getClanLeaderboard(nation) {
      const list = CLANS[Number(nation)] || [];
      return list.map((c) => {
        const members = this.bots.filter((b) => b.clanId === c.id);
        const totalNp = members.reduce((s, m) => s + m.np, 0);
        return { id: c.id, ad: c.name, ulus: Number(nation), puan: totalNp, derece: c.grade };
      });
    }

    onPlayerBuyFromBot(botId, itemName) {
      const b = this.botById.get(Number(botId));
      if (!b || b.role !== 'merchant') return;
      if (Date.now() > b.chatCdUntil) {
        b.chatCdUntil = Date.now() + 5000;
        const replies = [
          `Eyvallah kral ${itemName || 'esya'} hayirli olsun!`,
          'Sagolasin, yine beklerim :)',
          'Baska lazim olan varsa sorabilirsin.',
        ];
        setTimeout(() => this.sendBotChat(b, replies[Math.floor(Math.random() * replies.length)]), 550);
      }
    }

    onPlayerChat(text, zone, px, pz) {
      const t = String(text || '').trim().toLowerCase();
      if (!t || t.startsWith('/')) return;
      const nearby = this.bots
        .filter((b) => b.zone === zone && !b.dead && dist(b.x, b.z, px, pz) <= 55)
        .sort((a, b) => dist(a.x, a.z, px, pz) - dist(b.x, b.z, px, pz));
      if (!nearby.length) return;

      const player = this.opts.getActivePlayer();
      const sameNation = nearby.filter((b) => !player || Number(b.nation) === Number(player.nation));
      const responder = sameNation[0] || nearby[0];
      if (!responder) return;

      if (/\b(buff|ac|heal|can|sifa|wolf|swift|sw)\b/i.test(t)) {
        const priest = sameNation.find((b) => b.bCls === 4) || sameNation.find((b) => b.bCls === 2);
        if (priest && player) {
          priest.wpX = px + 2; priest.wpZ = pz + 2;
          setTimeout(() => {
            this.castFriendlyBuffOnPlayer(priest, player);
            this.sendBotChat(priest, priest.bCls === 4 ? 'Attim buff + heal kral kolay gelsin!' : 'Swift / Wolf attim devam!');
          }, 600);
          return;
        }
      }

      if (/\b(sa|selam|slm|merhaba|hi|hello|naber|gg)\b/i.test(t)) {
        const rs = ['as hg kral!', 'aleykum selam hosgeldin', 'slm naber ortam harika!', 'as iyi oyunlar :)'];
        setTimeout(() => this.sendBotChat(responder, rs[Math.floor(Math.random() * rs.length)]), 500 + Math.random() * 500);
        if (nearby[1]) setTimeout(() => this.sendBotChat(nearby[1], 'as hosgeldin bro'), 1100 + Math.random() * 450);
        return;
      }

      if (/\b(pt|party|parti)\b/i.test(t)) {
        const mate = sameNation.find((b) => b.role !== 'merchant') || sameNation[0];
        if (mate) {
          setTimeout(() => this.sendBotChat(mate, mate.role === 'merchant' ? 'Ben pazarda oturuyorum ama gezenlere sag tiklayip pt atabilirsin!' : 'Sag tikla parti at kral kosarak geliyorum!'), 600);
        }
        return;
      }

      if (/\b(vs|duel|pk|kapıs|kapis|cz)\b/i.test(t)) {
        const fighter = nearby.find((b) => b.role === 'pk' || b.role === 'arena') || responder;
        setTimeout(() => this.sendBotChat(fighter, 'Gel arenaya veya CZ Bowl\'a 70v70 kapisalim!'), 600);
        return;
      }

      if (/\b(fiyat|kac|bus|chitin|raptor|shard|pazar|ucuz)\b/i.test(t)) {
        const merch = nearby.find((b) => b.role === 'merchant') || responder;
        setTimeout(() => this.sendBotChat(merch, 'Tabelaya tikla fiyatlara bak kral, en ucuz tezgah burada!'), 600);
        return;
      }

      if (Math.random() < 0.4) {
        const gen = ['aynen oyle kral', 'kolay gelsin', 'devamke', '500 bot acik dunya muthis akıyor :)'];
        setTimeout(() => this.sendBotChat(responder, gen[Math.floor(Math.random() * gen.length)]), 750);
      }
    }

    castFriendlyBuffOnPlayer(bot, player) {
      if (!player) return;
      this.opts.emitZone(bot.zone, 'anim', { id: String(bot.id), n: 'spell', h: 0 });
      const fxId = bot.bCls === 4 ? 10011 : 10021;
      this.opts.emitZone(bot.zone, 'fx', { k: 'o', id: fxId, o: String(player.id), b: 0.9, e: 2.2 });
      const healAmt = bot.bCls === 4 ? 960 : 0;
      if (healAmt > 0 && !player.dead) {
        player.hp = Math.min(player.max_hp || 2000, (player.hp || 0) + healAmt);
        this.opts.saveHook();
      }
      this.opts.emitChannel('oyun:genel', 'dost', {
        id: String(player.id),
        from: String(bot.id),
        ad: bot.name,
        skill: bot.bCls === 4 ? 211005 : 207002,
        hp: player.hp,
        max_hp: player.max_hp,
      });
    }

    generatePmReply(botId, playerText) {
      const b = this.botById.get(Number(botId));
      if (!b) return null;
      const t = String(playerText || '').toLowerCase();
      if (/nerde|nere|zone|konum/.test(t)) return `${b.zone} haritasindayim (${Math.round(b.x)}, ${Math.round(b.z)})!`;
      if (/pt|party|parti|gel/.test(t)) {
        return b.role === 'merchant'
          ? 'Pazar bozmak istemiyorum knk ama PK/EXP tayfadan birine pt at direkt kabul eder.'
          : 'Ayni ulusdaysak sag tiklayip parti at hemen geleyim!';
      }
      if (/fiyat|sat|buy|item|bus|chitin|raptor|shard/.test(t)) {
        return b.role === 'merchant'
          ? `Tezgahim (${Math.round(b.x)}, ${Math.round(b.z)}) Moradon merkezde, ustumdeki tabelaya tikla alabilirsin.`
          : 'Moradon merkezdeki pazarci botlarda +7/+8 itemler ve BUS var oraya bak.';
      }
      if (/vs|pk|kapis/.test(t)) return 'Moradon Arena veya CZ Bowl\'a gel bekliyorum!';
      const roleMsg = {
        merchant: 'Moradon pazarda bekliyorum, lazim bir sey varsa soyle.',
        anvil: 'Anvil basindayim sansima +8 deniyorum dua et!',
        exp: `${b.zone} slotunda exp kasiyoruz, ortam sahane.`,
        pk: `${b.zone} haritasinda PK atiyoruz, karsi irki kovaliyoruz!`,
        arena: 'Moradon arenada antrenman yapiyorum.',
        city: 'Moradon sokaklarinda geziyorum, selamlar!',
      };
      return roleMsg[b.role] || 'Selam! Oyuna hos geldin.';
    }

    handlePlayerPvpHit(attacker, botId, baseDamage) {
      const b = this.botById.get(Number(botId));
      if (!b) return { ok: false, reason: 'Target not found' };
      if (b.dead) return { ok: false, reason: 'ölü' };

      const z = b.zone;
      const inPvpZone = ['freezone', 'freezone_a', 'freezone_b', 'freezone_c', 'war_a', 'battlezone', 'battlezone_b', 'battlezone_c', 'clanfight', 'clanfight_b', 'clanfight_c'].includes(z);
      const inMoradonArena = z === 'moradon' && b.x > 684 && b.x < 735 && ((b.z > 440 && b.z < 491) || (b.z > 360 && b.z < 411));
      const inArenaMap = z === 'arena';
      if (!inPvpZone && !inMoradonArena && !inArenaMap) {
        return { ok: false, reason: 'Target is in a safe zone.' };
      }
      if (inPvpZone && Number(attacker.nation) === Number(b.nation)) {
        return { ok: false, reason: 'Cannot attack same nation player.' };
      }

      const miss = Math.random() < 0.08;
      const dmg = miss ? 0 : Math.max(40, Math.round(baseDamage * (0.9 + Math.random() * 0.25)));
      b.hp = Math.max(0, b.hp - dmg);
      b.targetKind = 'player';
      b.targetId = attacker.id;
      b.rivals.add(attacker.id);
      b.stealthUntil = 0;

      const now = Date.now();
      if (!miss && now > b.chatCdUntil) {
        b.chatCdUntil = now + 6500;
        if (b.hp > 0) {
          const reacts = b.hp < b.max_hp * 0.3
            ? ['Aga vurma canim kalmadi!', 'Pot yetismiyor help!', 'Kaciyorum ama intikamimi alacam!']
            : ['Oooo daldi, gel bakalim!', 'Iyi vurdun ama simdi sira bende!', 'Kacma 1v1!'];
          setTimeout(() => this.sendBotChat(b, reacts[Math.floor(Math.random() * reacts.length)]), 240);
        }
      }

      let npGain = 0, npLoss = 0;
      if (b.hp <= 0) {
        b.dead = true;
        b.deadUntil = now + 6500;
        b.clip = 'dead';
        b.vx = 0; b.vz = 0;
        if (inPvpZone) {
          npGain = 50;
          npLoss = Math.min(b.np, 25);
          b.np -= npLoss;
          attacker.ulus_puani = (Number(attacker.ulus_puani) || 0) + npGain;
          if (Number(attacker.nation) === 1) this.warScore.karus++; else this.warScore.elmo++;
          this.pushFeed('pk', `${attacker.name}, ${b.name} botunu (${b.zone}) dusurdu!`);
          this.opts.saveHook();
        }
        this.opts.emitZone(b.zone, 'anim', { id: String(b.id), n: 'dead', h: 1 });
        this.sendBotHp(b);
      } else {
        this.sendBotHp(b);
        if (b.hp < b.max_hp * 0.55 && now > b.potCdUntil) {
          b.potCdUntil = now + 2200;
          b.hp = Math.min(b.max_hp, b.hp + 720);
          this.opts.emitZone(b.zone, 'fx', { k: 'b', id: 10001, om: 900, b: 0.7 });
          this.sendBotHp(b);
        }
      }

      return {
        ok: true,
        hedef: b.id,
        ad: b.name,
        damage: dmg,
        miss,
        hp: b.hp,
        max_hp: b.max_hp,
        dead: b.dead,
        np: npGain ? { kazanc: npGain, kayip: npLoss } : null,
      };
    }

    tickActive() {
      const now = Date.now();
      const dt = Math.min(0.65, Math.max(0.05, (now - this.lastTick) / 1000));
      this.lastTick = now;
      this.tickStep = (this.tickStep + 1) % 4;

      const z = this.activeZone;
      if (!z || !this.subscribedZones.has(z)) return;

      const player = this.opts.getActivePlayer();
      const px = Number(g.__ko?.player?.position?.x ?? player?.x ?? 0);
      const pz = Number(g.__ko?.player?.position?.z ?? player?.z ?? 0);
      const pDead = !!player?.dead;
      const zoneBots = this.bots.filter((b) => b.zone === z);
      if (!zoneBots.length) return;

      const isPvpZone = ['freezone', 'freezone_a', 'freezone_b', 'freezone_c', 'war_a', 'battlezone', 'battlezone_b', 'battlezone_c'].includes(z);
      const isMoradon = z === 'moradon' || z === 'moradon_xmas';
      const mobs = (this.opts.getMobsForZone(z) || []).filter((m) => m.hp > 0);

      for (let bi = 0; bi < zoneBots.length; bi++) {
        const b = zoneBots[bi];
        if (!b.joined) {
          b.joined = true;
          this.sendBotMeta(b, false);
          this.sendBotPos(b, true);
          this.sendBotHp(b);
        }

        const pDistFromBot = dist(b.x, b.z, px, pz);
        // Far bots (> 95m) stagger updates every 4th tick (~1.3s) so 500-bot engine stays 60 FPS
        const isNear = pDistFromBot <= 95 || this.isBotWithPlayer(b);
        if (!isNear && (bi % 4) !== this.tickStep) continue;

        if (b.dead) {
          if (now >= b.deadUntil) {
            b.dead = false;
            b.hp = b.max_hp;
            b.mp = b.max_mp;
            b.x = b.respawnX + (Math.random() - 0.5) * 12;
            b.z = b.respawnZ + (Math.random() - 0.5) * 12;
            b.vx = 0; b.vz = 0;
            b.clip = 'breath';
            b.targetKind = null; b.targetId = null;
            this.opts.emitZone(b.zone, 'anim', { id: String(b.id), n: 'stopx' });
            this.sendBotPos(b, true);
            this.sendBotHp(b);
            if (now > b.chatCdUntil && Math.random() < 0.25) {
              b.chatCdUntil = now + 12000;
              this.sendBotChat(b, b.role === 'pk' ? 'Town dustum bufflayip donuyorum!' : 'Kalktim devam!');
            }
          }
          continue;
        }

        if (b.role === 'merchant') {
          b.clip = 'sit_breath';
          b.vx = 0; b.vz = 0;
          if (isNear && Math.random() < 0.009 && now > b.chatCdUntil) {
            b.chatCdUntil = now + 26000;
            this.sendBotChat(b, IDLE_CHATS.merchant[Math.floor(Math.random() * IDLE_CHATS.merchant.length)], Math.random() < 0.45);
          }
          if (isNear && Math.random() < 0.05) this.sendBotPos(b, false);
          continue;
        }

        // GTA6-style resting & stamina break in safe/city zones
        if (b.role === 'city' && now < b.restUntil) {
          b.vx = 0; b.vz = 0; b.clip = 'sit_breath';
          b.hp = Math.min(b.max_hp, b.hp + 20);
          if (Math.random() < 0.15) this.sendBotPos(b, false);
          continue;
        }

        if (b.hp < b.max_hp * 0.55 && now > b.potCdUntil) {
          b.potCdUntil = now + 2600;
          b.hp = Math.min(b.max_hp, b.hp + Math.round(b.max_hp * 0.28));
          if (isNear) this.opts.emitZone(b.zone, 'fx', { k: 'b', id: 10001, om: 800, b: 0.65 });
          this.sendBotHp(b);
        }

        // Smart Priest / Protector AI: heal injured party bots OR injured friendly player!
        // Smart HP potion self-preservation for all classes
        if (b.hp < b.max_hp * 0.42 && now > (b.potCdUntil || 0)) {
          b.potCdUntil = now + 5000;
          b.hp = Math.min(b.max_hp, b.hp + Math.round(b.max_hp * 0.28));
          if (isNear) this.opts.emitZone(b.zone, 'fx', { k: 'o', id: 10011, o: String(b.id), b: 0.7, e: 1.5 });
          this.sendBotHp(b);
        }

        if (b.bCls === 4 && now > b.healCdUntil) {
          const ally = zoneBots.find((o) => !o.dead && o.nation === b.nation && o.hp < o.max_hp * 0.72 && dist(b.x, b.z, o.x, o.z) <= 24);
          const pMate = player && !pDead && Number(player.nation) === b.nation && (this.isBotWithPlayer(b) || (pDistFromBot < 20 && b.personality === 'friendly')) && (player.hp || 0) < (player.max_hp || 1000) * 0.78;
          if (pMate) {
            b.healCdUntil = now + 3200;
            this.castFriendlyBuffOnPlayer(b, player);
          } else if (ally) {
            b.healCdUntil = now + 2900;
            ally.hp = Math.min(ally.max_hp, ally.hp + Math.round(ally.max_hp * 0.35));
            if (isNear) {
              this.opts.emitZone(b.zone, 'anim', { id: String(b.id), n: 'spell', h: 0 });
              this.opts.emitZone(b.zone, 'fx', { k: 'o', id: 10011, o: String(ally.id), b: 0.85, e: 2 });
            }
            this.sendBotHp(ally);
          }
        }

        if (this.isBotWithPlayer(b) && player) {
          if (pDistFromBot > 12) {
            this.moveTowards(b, px + Math.cos(b.id) * 3.5, pz + Math.sin(b.id) * 3.5, 6.2, dt);
          } else {
            const nearMob = mobs.find((m) => dist(px, pz, m.x, m.z) <= 18);
            if (nearMob) this.fightMob(b, nearMob, dt, now, isNear);
            else this.idleStep(b);
          }
          continue;
        }

        if (b.role === 'anvil') {
          const dAnv = dist(b.x, b.z, 305, 353);
          if (dAnv > 6.5) {
            this.moveTowards(b, 305 + (b.id % 3 - 1) * 2.4, 353 + ((b.id + 1) % 3 - 1) * 2.4, 4.4, dt);
          } else {
            b.vx = 0; b.vz = 0; b.clip = 'breath';
            b.yaw = Math.atan2(305 - b.x, 353 - b.z);
            if (now > b.nextMoveAt) {
              b.nextMoveAt = now + 11000 + Math.random() * 16000;
              const pass = Math.random() < 0.6;
              this.opts.emitZone(b.zone, 'fx', { k: 'ors', id: pass ? 10100 : 10101, x: 305, y: b.y + 1.2, z: 353 });
              if (Math.random() < 0.28) {
                const itNames = ['Raptor (+7)', 'Shard (+7)', 'Chitin Armor Pauldron (+7)', 'Iron Impact (+7)', 'Elixir Staff (+7)', 'Hell Breaker (+7)'];
                const itemN = itNames[Math.floor(Math.random() * itNames.length)];
                this.opts.emitAnnouncement({
                  tur: pass ? 'yuk_gecti' : 'yuk_yandi',
                  name: b.name,
                  ulus: b.nation,
                  text: itemN,
                  item_num: 156210007,
                });
                this.pushFeed('anvil', `${b.name}, ${itemN} basmada ${pass ? 'basarili oldu' : 'esyasini yakti'}!`);
                if (isNear) this.sendBotChat(b, pass ? `Gecti beee ${itemN}!!` : 'Off yine yandi anvil :(');
              }
            }
            if (Math.random() < 0.25) this.sendBotPos(b, false);
          }
          continue;
        }

        if (b.role === 'pk' || b.role === 'arena') {
          const canPvpBot = (other) => {
            if (other.id === b.id || other.dead) return false;
            if (b.role === 'arena') return other.role === 'arena' && dist(b.x, b.z, other.x, other.z) < 42;
            return isPvpZone && other.nation !== b.nation && dist(b.x, b.z, other.x, other.z) < 48;
          };
          const canAttackPlayer = () => {
            if (!player || pDead || !g.__ko?.player) return false;
            if (b.role === 'arena') {
              const pInArena = px > 684 && px < 735 && ((pz > 440 && pz < 491) || (pz > 360 && pz < 411));
              return pInArena && pDistFromBot < 36;
            }
            return isPvpZone && Number(player.nation) !== b.nation && pDistFromBot < 38;
          };

          // Tactical retreat if critically injured in open world
          if (b.hp < b.max_hp * 0.22) {
            this.moveTowards(b, b.respawnX, b.respawnZ, 7.0, dt);
            continue;
          }

          let enemyBot = null, bestD = 999;
          for (const other of zoneBots) {
            if (!canPvpBot(other)) continue;
            const d = dist(b.x, b.z, other.x, other.z);
            if (d < bestD) { bestD = d; enemyBot = other; }
          }
          const pAggro = (b.targetKind === 'player' || (player && b.rivals.has(player.id))) && canAttackPlayer();
          if (pAggro || (canAttackPlayer() && pDistFromBot < bestD && pDistFromBot < 32)) {
            this.fightPlayer(b, player, px, pz, dt, now, isPvpZone);
            continue;
          }
          if (enemyBot) {
            this.fightEnemyBot(b, enemyBot, dt, now, isPvpZone, isNear);
            continue;
          }
        }

        if (b.role === 'exp' && mobs.length) {
          let bestMob = null, bestD = 999;
          for (const m of mobs) {
            const d = dist(b.x, b.z, m.x, m.z);
            if (d < 60 && d < bestD) { bestD = d; bestMob = m; }
          }
          if (bestMob) {
            this.fightMob(b, bestMob, dt, now, isNear);
            continue;
          }
        }

        this.roamStep(b, dt, now, isMoradon, isNear);
      }
    }

    moveTowards(b, tx, tz, speed, dt) {
      const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
      if (d < 0.4) {
        b.vx = 0; b.vz = 0; b.clip = 'breath';
        this.sendBotPos(b, false);
        return true;
      }
      const step = Math.min(d, speed * dt);
      b.vx = (dx / d) * speed;
      b.vz = (dz / d) * speed;
      b.x += (dx / d) * step;
      b.z += (dz / d) * step;
      b.yaw = Math.atan2(dx, dz);
      b.clip = speed > 4 ? 'run' : 'walk';
      this.sendBotPos(b, false);
      return false;
    }

    idleStep(b) {
      b.vx = 0; b.vz = 0; b.clip = 'breath';
      this.sendBotPos(b, false);
    }

    roamStep(b, dt, now, isMoradon, isNear) {
      if (now > b.nextMoveAt || dist(b.x, b.z, b.wpX, b.wpZ) < 1.3) {
        if (isMoradon && b.role === 'city' && Math.random() < 0.22) {
          b.restUntil = now + 5000 + Math.random() * 5000;
          b.nextMoveAt = b.restUntil + 4000;
          return;
        }
        b.nextMoveAt = now + 3800 + Math.random() * 5500;
        if (isMoradon && b.role === 'city') {
          const spots = [[309, 398], [319, 431], [368, 424], [338, 318], [305, 353], [350, 380], [285, 340], [345, 445]];
          const s = spots[Math.floor(Math.random() * spots.length)];
          b.wpX = s[0] + (Math.random() - 0.5) * 10;
          b.wpZ = s[1] + (Math.random() - 0.5) * 10;
        } else {
          const r = b.role === 'pk' ? 42 : 22;
          b.wpX = b.ax + (Math.random() - 0.5) * r * 2;
          b.wpZ = b.az + (Math.random() - 0.5) * r * 2;
        }
      }
      const speed = b.role === 'pk' ? 6.2 : 3.2;
      this.moveTowards(b, b.wpX, b.wpZ, speed, dt);
      if (isNear && Math.random() < 0.006 && now > b.chatCdUntil) {
        b.chatCdUntil = now + 26000;
        const pool = IDLE_CHATS[b.role] || IDLE_CHATS.city;
        this.sendBotChat(b, pool[Math.floor(Math.random() * pool.length)]);
      }
    }

    attackRange(b) {
      return b.bCls === 3 ? 17 : b.isArcher ? 19 : 3.2;
    }

    fightMob(b, mob, dt, now, isNear = true) {
      const range = this.attackRange(b);
      const d = dist(b.x, b.z, mob.x, mob.z);
      if (d > range) {
        this.moveTowards(b, mob.x, mob.z, 6.2, dt);
        return;
      }
      b.vx = 0; b.vz = 0; b.clip = 'breath';
      b.yaw = Math.atan2(mob.x - b.x, mob.z - b.z);
      this.sendBotPos(b, false);
      if (now < b.atkCdUntil) return;
      b.atkCdUntil = now + (b.bCls === 3 ? 1800 : 1300);

      const dmg = Math.round(45 + b.level * 5.2 + Math.random() * 60);
      if (isNear) {
        this.opts.emitZone(b.zone, 'anim', { id: String(b.id), n: b.bCls === 3 ? 'spell' : 'attack', h: 0 });
        if (b.bCls === 3) {
          this.opts.emitZone(b.zone, 'fx', { k: 'z', id: 10042, x: mob.x, y: b.y + 0.1, z: mob.z, m: mob.id, b: 0.9 });
        }
      }
      this.opts.onMobDamage(b, mob, dmg);
    }

    fightEnemyBot(b, target, dt, now, isPvpZone, isNear = true) {
      const range = this.attackRange(b);
      const d = dist(b.x, b.z, target.x, target.z);

      if (b.bCls === 2 && !b.isArcher && d > 12 && d < 28 && now > b.stealthUntil + 12000 && Math.random() < 0.35) {
        b.stealthUntil = now + 5000;
        if (isNear) this.opts.emitZone(b.zone, 'fx', { k: 'gz', v: 1, s: 5, from: String(b.id) });
      }

      if (d > range) {
        this.moveTowards(b, target.x, target.z, 6.6, dt);
        return;
      }
      if ((b.bCls === 3 || b.isArcher) && d < 5.5 && Math.random() < 0.45) {
        const awayX = b.x - (target.x - b.x) / Math.max(0.5, d) * 8;
        const awayZ = b.z - (target.z - b.z) / Math.max(0.5, d) * 8;
        this.moveTowards(b, awayX, awayZ, 6.2, dt);
        return;
      }

      b.vx = 0; b.vz = 0; b.clip = 'breath';
      b.yaw = Math.atan2(target.x - b.x, target.z - b.z);
      this.sendBotPos(b, false);
      if (now < b.atkCdUntil) return;
      b.atkCdUntil = now + (b.bCls === 3 ? 1750 : 1200);

      if (b.stealthUntil > now) {
        b.stealthUntil = 0;
        if (isNear) this.opts.emitZone(b.zone, 'fx', { k: 'gz', v: 0, s: 0, from: String(b.id) });
      }

      const miss = Math.random() < 0.12;
      const dmg = miss ? 0 : Math.round(140 + b.level * 4.5 + Math.random() * 180);
      target.hp = Math.max(0, target.hp - dmg);
      target.targetKind = 'bot';
      target.targetId = b.id;

      if (isNear) {
        this.opts.emitZone(b.zone, 'anim', { id: String(b.id), n: b.bCls === 3 ? 'spell' : 'attack', h: 0 });
        if (b.bCls === 3 && !miss) this.opts.emitZone(b.zone, 'fx', { k: 'o', id: 10042, o: String(target.id), b: 0.75, e: 1.8 });
        else if (!miss) this.opts.emitZone(b.zone, 'fx', { k: 'o', id: 10031, o: String(target.id), b: 0.5, e: 1.2 });
      }

      if (target.hp <= 0) {
        target.dead = true;
        target.deadUntil = now + 7000;
        target.clip = 'dead';
        target.vx = 0; target.vz = 0;
        if (isPvpZone) {
          b.np += 50;
          b.kills++;
          target.np = Math.max(0, target.np - 25);
          if (b.nation === 1) this.warScore.karus++; else this.warScore.elmo++;
          if (Math.random() < 0.25) this.pushFeed('pk', `${b.name}, ${target.name} oyuncusunu ${b.zone} haritasinda kesti!`);
        }
        this.opts.emitZone(b.zone, 'anim', { id: String(target.id), n: 'dead', h: 1 });
        if (isNear && Math.random() < 0.35 && now > b.chatCdUntil) {
          b.chatCdUntil = now + 9000;
          this.sendBotChat(b, isPvpZone ? `${target.name} dustu, +50 NP!` : 'gg wp!');
        }
      }

      if (isNear) {
        this.opts.emitZone(b.zone, 'pvp', {
          from: String(b.id),
          hedef: String(target.id),
          damage: dmg,
          miss,
          hp: target.hp,
          max_hp: target.max_hp,
          dead: target.dead,
          ad: b.name,
          an: b.nation,
          npk: isPvpZone && target.dead ? 25 : 0,
        });
      }
      this.sendBotHp(target);
    }

    fightPlayer(b, player, px, pz, dt, now, isPvpZone) {
      const range = this.attackRange(b);
      const d = dist(b.x, b.z, px, pz);
      if (d > range) {
        this.moveTowards(b, px, pz, 6.5, dt);
        return;
      }
      b.vx = 0; b.vz = 0; b.clip = 'breath';
      b.yaw = Math.atan2(px - b.x, pz - b.z);
      this.sendBotPos(b, false);
      if (now < b.atkCdUntil) return;
      b.atkCdUntil = now + 1500;

      const miss = Math.random() < 0.14;
      const dmg = miss ? 0 : Math.max(45, Math.round(95 + b.level * 3.2 + Math.random() * 110));
      player.hp = Math.max(0, (Number(player.hp) || 0) - dmg);
      if (player.hp <= 0) player.dead = true;
      if (isPvpZone && player.dead) {
        b.np += 50;
        b.kills++;
        player.ulus_puani = Math.max(0, (Number(player.ulus_puani) || 0) - 25);
        if (b.nation === 1) this.warScore.karus++; else this.warScore.elmo++;
        this.pushFeed('pk', `${b.name}, ${player.name} karakterini ${b.zone} haritasinda yendi!`);
      }
      this.opts.saveHook();

      this.opts.emitZone(b.zone, 'anim', { id: String(b.id), n: b.bCls === 3 ? 'spell' : 'attack', h: 0 });
      if (!miss) this.opts.emitZone(b.zone, 'fx', { k: 'o', id: b.bCls === 3 ? 10042 : 10031, o: String(player.id), b: 0.6, e: 1.4 });
      this.opts.emitZone(b.zone, 'pvp', {
        from: String(b.id),
        hedef: String(player.id),
        damage: dmg,
        miss,
        hp: player.hp,
        max_hp: player.max_hp,
        dead: !!player.dead,
        ad: b.name,
        an: b.nation,
        npk: isPvpZone && player.dead ? 25 : 0,
      });
      if (player.dead) {
        b.targetKind = null; b.targetId = null;
        this.sendBotChat(b, 'Guzel savasti, eline saglik!');
      }
    }

    tickBackground() {
      let pkFlip = false;
      for (const b of this.bots) {
        if (b.zone === this.activeZone) continue;
        if (b.role === 'exp') {
          b.exp += 900 + Math.floor(Math.random() * 1500);
          if (b.exp > 300000 && b.level < 83) { b.level++; b.exp = 0; }
        } else if (b.role === 'pk' && Math.random() < 0.28) {
          const win = Math.random() < 0.58;
          b.np = Math.max(100, b.np + (win ? 50 : -25));
          if (win) {
            b.kills++;
            if (b.nation === 1) this.warScore.karus++; else this.warScore.elmo++;
            if (!pkFlip && Math.random() < 0.08) {
              pkFlip = true;
              this.pushFeed('pk', `${b.name} (${b.zone}) rakip ekipten bir kisiyi daha dusurdu! (NP: ${b.np.toLocaleString('tr-TR')})`);
            }
          }
        }
      }
    }

    inviteBot(playerChar, botId) {
      const b = this.botById.get(Number(botId));
      if (!b) return { ok: false, reason: 'Bot not found.' };
      if (Number(b.nation) !== Number(playerChar.nation)) return { ok: false, reason: 'You cannot invite a player of the opposite nation.' };
      if (b.role === 'merchant') {
        setTimeout(() => this.sendBotChat(b, 'Pazarda bekliyorum kral pt giremem kusura bakma!'), 500);
        return { ok: false, reason: `${b.name} is busy with a merchant stall.` };
      }
      if (!this.playerPartyId) this.playerPartyId = 5000 + Number(playerChar.id);
      if (!this.playerParties.has(this.playerPartyId)) this.playerParties.set(this.playerPartyId, new Set());
      const set = this.playerParties.get(this.playerPartyId);
      if (set.size >= 7) return { ok: false, reason: 'Party is full.' };
      set.add(b.id);
      setTimeout(() => this.sendBotChat(b, 'Partiye katildim kral, yanina geliyorum!'), 450);
      return { ok: true, partyId: this.playerPartyId, bot: b };
    }

    isBotWithPlayer(b) {
      return !!(this.playerPartyId && this.playerParties.get(this.playerPartyId)?.has(b.id));
    }

    leavePlayerParty(botId = null) {
      if (!this.playerPartyId) return;
      if (botId == null) {
        this.playerParties.delete(this.playerPartyId);
        this.playerPartyId = null;
      } else {
        this.playerParties.get(this.playerPartyId)?.delete(Number(botId));
      }
    }

    getPartyState(playerChar) {
      if (!this.playerPartyId) return null;
      const botsSet = this.playerParties.get(this.playerPartyId);
      if (!botsSet || !botsSet.size) return null;
      const list = [{
        id: playerChar.id,
        ad: playerChar.name,
        sv: playerChar.level,
        ulus: playerChar.nation,
        sinif: playerChar.class,
        irk: playerChar.race,
        hp: playerChar.hp,
        max_hp: playerChar.max_hp,
        mp: playerChar.mp,
        max_mp: playerChar.max_mp,
        zone: playerChar.zone,
      }];
      for (const bid of botsSet) {
        const b = this.botById.get(bid);
        if (!b) continue;
        list.push({
          id: b.id,
          ad: b.name,
          sv: b.level,
          ulus: b.nation,
          sinif: b.cls,
          irk: b.race,
          hp: b.hp,
          max_hp: b.max_hp,
          mp: b.mp,
          max_mp: b.max_mp,
          zone: b.zone,
        });
      }
      return { parti: this.playerPartyId, lider: playerChar.id, uyeler: list };
    }
  }

  g.GitKoBotEngine = GitKoBotEngine;
})();
