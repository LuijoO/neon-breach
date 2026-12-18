// Meta-progression persistence in localStorage

const STORAGE_KEY = 'neon_breach_save_v1';

export const IMPLANTS_CATALOG = [
  {
    id: 'vitality',
    name: 'Chasis Reforzado',
    desc: '+15 HP máximo por nivel al iniciar cada incursión.',
    maxLevel: 5,
    baseCost: 15,
    costStep: 15,
    formatBonus: (lvl) => `+${lvl * 15} HP`,
  },
  {
    id: 'firepower',
    name: 'Núcleo Balístico',
    desc: '+8% de daño base de armas por nivel.',
    maxLevel: 5,
    baseCost: 20,
    costStep: 20,
    formatBonus: (lvl) => `+${lvl * 8}% Daño`,
  },
  {
    id: 'shielding',
    name: 'Condensador Aegis',
    desc: '+1 punto de Escudo recargable por sala (máx. +3).',
    maxLevel: 3,
    baseCost: 30,
    costStep: 35,
    formatBonus: (lvl) => `+${lvl} Escudo`,
  },
  {
    id: 'thrusters',
    name: 'Servos de Impulso',
    desc: '-10% enfriamiento de Dash y +5% velocidad por nivel.',
    maxLevel: 4,
    baseCost: 20,
    costStep: 22,
    formatBonus: (lvl) => `-${lvl * 10}% CD Dash`,
  },
  {
    id: 'optics',
    name: 'Óptica Neural Crítica',
    desc: '+5% probabilidad de impacto crítico por nivel.',
    maxLevel: 4,
    baseCost: 25,
    costStep: 25,
    formatBonus: (lvl) => `+${lvl * 5}% Crit`,
  },
  {
    id: 'broker',
    name: 'Bypass Financiero',
    desc: 'Empiezas cada incursión con +25 Créditos extra por nivel.',
    maxLevel: 4,
    baseCost: 18,
    costStep: 18,
    formatBonus: (lvl) => `+${lvl * 25} ◈`,
  },
];

function defaultSave() {
  return {
    version: 1,
    shards: 25, // Small welcome bonus so player can test meta-implants early!
    bestFloor: 0,
    runsPlayed: 0,
    victories: 0,
    selectedWeapon: 'pulse_carbine',
    muted: false,
    implants: {
      vitality: 0,
      firepower: 0,
      shielding: 0,
      thrusters: 0,
      optics: 0,
      broker: 0,
    },
  };
}

export class MetaStorage {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      const base = defaultSave();
      return {
        ...base,
        ...parsed,
        implants: {
          ...base.implants,
          ...(parsed.implants || {}),
        },
      };
    } catch {
      return defaultSave();
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore private-mode storage quota errors
    }
  }

  getImplantLevel(id) {
    return this.data.implants[id] || 0;
  }

  getImplantCost(implant) {
    const lvl = this.getImplantLevel(implant.id);
    return implant.baseCost + lvl * implant.costStep;
  }

  buyImplant(id) {
    const implant = IMPLANTS_CATALOG.find((i) => i.id === id);
    if (!implant) return false;
    const lvl = this.getImplantLevel(id);
    if (lvl >= implant.maxLevel) return false;
    const cost = this.getImplantCost(implant);
    if (this.data.shards < cost) return false;

    this.data.shards -= cost;
    this.data.implants[id] = lvl + 1;
    this.save();
    return true;
  }

  setSelectedWeapon(weaponId) {
    this.data.selectedWeapon = weaponId;
    this.save();
  }

  setMuted(muted) {
    this.data.muted = !!muted;
    this.save();
  }

  recordRunEnd({ floor, shardsEarned, victory }) {
    this.data.runsPlayed += 1;
    this.data.shards += shardsEarned;
    if (floor > this.data.bestFloor) this.data.bestFloor = floor;
    if (victory) this.data.victories += 1;
    this.save();
  }

  getMetaBonuses() {
    const imp = this.data.implants;
    return {
      bonusHp: (imp.vitality || 0) * 15,
      damageMult: 1 + (imp.firepower || 0) * 0.08,
      bonusShield: imp.shielding || 0,
      dashCooldownMult: 1 - (imp.thrusters || 0) * 0.1,
      moveSpeedMult: 1 + (imp.thrusters || 0) * 0.05,
      bonusCritChance: (imp.optics || 0) * 0.05,
      startingCredits: (imp.broker || 0) * 25,
    };
  }
}
