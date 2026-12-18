// UMBRAL 70 — Sanctuary Permanent Synaptic Seals (localStorage meta-progression)

const STORAGE_KEY = 'umbral_70_save_v2';

export const IMPLANTS_CATALOG = [
  {
    id: 'synapse_start',
    name: 'Despertar Temprano',
    desc: 'Inicias cada incursión con +4% extra de Potencial Mental hacia el 70%.',
    maxLevel: 5,
    baseCost: 18,
    costStep: 18,
    formatBonus: (lvl) => `+${lvl * 4}% Mental inicial`,
  },
  {
    id: 'vitality',
    name: 'Templo de Carne',
    desc: '+18 HP máximo por nivel al despertar en el Santuario.',
    maxLevel: 5,
    baseCost: 15,
    costStep: 15,
    formatBonus: (lvl) => `+${lvl * 18} HP`,
  },
  {
    id: 'firepower',
    name: 'Voluntad Concentrada',
    desc: '+9% de poder mágico base en todas tus disciplinas por nivel.',
    maxLevel: 5,
    baseCost: 20,
    costStep: 20,
    formatBonus: (lvl) => `+${lvl * 9}% Magia`,
  },
  {
    id: 'shielding',
    name: 'Velo de Vespera',
    desc: '+1 carga de Escudo Astral recargable por sala (máx. +3).',
    maxLevel: 3,
    baseCost: 28,
    costStep: 32,
    formatBonus: (lvl) => `+${lvl} Escudo`,
  },
  {
    id: 'thrusters',
    name: 'Reflejos de Eco',
    desc: '-10% enfriamiento del Paso Astral y +5% velocidad por nivel.',
    maxLevel: 4,
    baseCost: 20,
    costStep: 22,
    formatBonus: (lvl) => `-${lvl * 10}% CD Dash`,
  },
  {
    id: 'optics',
    name: 'Visión del Cisma',
    desc: '+5% probabilidad crítica y +25 Ecos (moneda de Mercader) por nivel.',
    maxLevel: 4,
    baseCost: 22,
    costStep: 22,
    formatBonus: (lvl) => `+${lvl * 5}% Crit · +${lvl * 25} ◈`,
  },
];

function defaultSave() {
  return {
    version: 2,
    shards: 30,
    bestFloor: 0,
    bestPotential: 15,
    runsPlayed: 0,
    victories: 0,
    lastRunVictory: null,
    selectedWeapon: 'astral_blade',
    muted: false,
    implants: {
      synapse_start: 0,
      vitality: 0,
      firepower: 0,
      shielding: 0,
      thrusters: 0,
      optics: 0,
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
      // Ignore storage errors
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

  recordRunEnd({ floor, shardsEarned, victory, peakPotential = 15 }) {
    this.data.runsPlayed += 1;
    this.data.shards += shardsEarned;
    this.data.lastRunVictory = !!victory;
    if (floor > this.data.bestFloor) this.data.bestFloor = floor;
    if (peakPotential > (this.data.bestPotential || 0)) this.data.bestPotential = Math.floor(peakPotential);
    if (victory) this.data.victories += 1;
    this.save();
  }

  getMetaBonuses() {
    const imp = this.data.implants;
    return {
      bonusPotential: (imp.synapse_start || 0) * 4,
      bonusHp: (imp.vitality || 0) * 18,
      damageMult: 1 + (imp.firepower || 0) * 0.09,
      bonusShield: imp.shielding || 0,
      dashCooldownMult: 1 - (imp.thrusters || 0) * 0.1,
      moveSpeedMult: 1 + (imp.thrusters || 0) * 0.05,
      bonusCritChance: (imp.optics || 0) * 0.05,
      startingCredits: (imp.optics || 0) * 25,
    };
  }
}
