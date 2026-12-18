// UMBRAL 70 — Hades-style Psionic Boons ("Sinapsis") & Magical Synergies

export const RARITY_LABEL = {
  common: 'COMÚN',
  rare: 'RARA',
  epic: 'ÉPICA',
  glitch: 'ASCENDIDA',
};

export const UPGRADES_POOL = [
  {
    id: 'ether_edge',
    name: 'Corte de Éter',
    icon: '⚔',
    rarity: 'common',
    tag: 'PODER: AMPLIFICACIÓN',
    desc: '+24% tamaño/alcance de hechizos y tajos, y +18% daño mágico.',
    maxStacks: 3,
    apply(p) {
      p.mods.damageMult *= 1.18;
      p.mods.rangeMult *= 1.24;
    },
  },
  {
    id: 'zagreus_echo',
    name: 'Eco de Sinapsis',
    icon: '⑂',
    rarity: 'epic',
    tag: 'SINERGIA: MULTILANZAMIENTO',
    desc: '+2 proyectiles mágicos adicionales por ataque en abanico (-10% daño base por proyectil).',
    maxStacks: 2,
    apply(p) {
      p.mods.extraProjectiles += 2;
      p.mods.extraSpread += 0.13;
      p.mods.damageMult *= 0.9;
    },
  },
  {
    id: 'ember_step',
    name: 'Paso de Brasas',
    icon: '🔥',
    rarity: 'rare',
    tag: 'PASO ASTRAL (DASH)',
    desc: 'Cada Paso Astral libera una nova ígnea de 135px que quema, empuja y desintegra balas enemigas.',
    maxStacks: 2,
    apply(p) {
      p.mods.dashNova += 1;
    },
  },
  {
    id: 'runic_ricochet',
    name: 'Reflejo Rúnico',
    icon: '⤾',
    rarity: 'rare',
    tag: 'SINERGIA: REBOTE',
    desc: 'Tus hechizos rebotan +2 veces en ruinas y columnas ganando +18% de daño por cada rebote.',
    maxStacks: 2,
    apply(p) {
      p.mods.bounces += 2;
    },
  },
  {
    id: 'gravity_tide',
    name: 'Marea Gravitacional',
    icon: '◉',
    rarity: 'epic',
    tag: 'COLAPSO PSÍQUICO',
    desc: '-32% enfriamiento del Colapso Psíquico, +85% daño y atrae enemigos antes de aturdirlos.',
    maxStacks: 2,
    apply(p) {
      p.mods.empCooldownMult *= 0.68;
      p.mods.empDamageMult *= 1.85;
      p.mods.gravityPull = true;
    },
  },
  {
    id: 'orbital_runes',
    name: 'Filos Orbitales',
    icon: '❂',
    rarity: 'epic',
    tag: 'MAGIA DEFENSIVA',
    desc: 'Invoca +2 runas astrales giratorias que orbitan a Kael cortando enemigos y bloqueando balas.',
    maxStacks: 2,
    apply(p) {
      p.mods.orbitalBlades += 2;
    },
  },
  {
    id: 'chain_synapse',
    name: 'Sinapsis en Cadena',
    icon: '⚡',
    rarity: 'epic',
    tag: 'AL IMPACTAR',
    desc: '45% de probabilidad al impactar de desatar un arco psiónico que salta hasta a 3 enemigos.',
    maxStacks: 2,
    apply(p) {
      p.mods.chainLightning += 1;
    },
  },
  {
    id: 'astral_frost',
    name: 'Escarcha Astral',
    icon: '❄',
    rarity: 'common',
    tag: 'CONTROL MENTAL',
    desc: 'Tus hechizos ralentizan un 38% a los enemigos durante 2.3s y otorgan +12% daño mágico.',
    maxStacks: 2,
    apply(p) {
      p.mods.cryoLevel += 1;
      p.mods.damageMult *= 1.12;
    },
  },
  {
    id: 'soul_implosion',
    name: 'Implosión de Alma',
    icon: '✹',
    rarity: 'epic',
    tag: 'AL ELIMINAR',
    desc: 'Los enemigos derrotados implotan en energía amatista dañando a todos los cercanos.',
    maxStacks: 2,
    apply(p) {
      p.mods.explodeOnKill += 1;
    },
  },
  {
    id: 'vital_siphon',
    name: 'Sifón Vital',
    icon: '✚',
    rarity: 'rare',
    tag: 'SUPERVIVENCIA',
    desc: '25% de probabilidad al derrotar un enemigo de absorber +6 HP de su esencia psíquica.',
    maxStacks: 2,
    apply(p) {
      p.mods.vampLevel += 1;
    },
  },
  {
    id: 'golden_aegis',
    name: 'Égida Dorada',
    icon: '⛨',
    rarity: 'common',
    tag: 'DEFENSA Y MOVILIDAD',
    desc: '+2 Escudo máximo recargable por sala y +1 carga adicional de Paso Astral.',
    maxStacks: 2,
    apply(p) {
      p.maxShield += 2;
      p.shield = p.maxShield;
      p.maxDashCharges += 1;
      p.dashCharges = p.maxDashCharges;
    },
  },
  {
    id: 'astral_mines',
    name: 'Sellos Explosivos',
    icon: '◈',
    rarity: 'rare',
    tag: 'PASO ASTRAL (DASH)',
    desc: 'Dejas un sello rúnico explosivo al iniciar un Paso Astral que detona al acercarse enemigos.',
    maxStacks: 2,
    apply(p) {
      p.mods.dashMines += 1;
    },
  },
  {
    id: 'homing_wisps',
    name: 'Espíritus Guía',
    icon: '➤',
    rarity: 'epic',
    tag: 'AL LANZAR',
    desc: 'Cada 3 ataques invoca una esquirla astral teledirigida que persigue al enemigo más cercano.',
    maxStacks: 2,
    apply(p) {
      p.mods.homingMissiles += 1;
    },
  },
  {
    id: 'haste_pulse',
    name: 'Pulso Acelerado',
    icon: '⏩',
    rarity: 'common',
    tag: 'CADENCIA ARCANO',
    desc: '+28% velocidad de ataque/lanzamiento y +15% velocidad de movimiento.',
    maxStacks: 3,
    apply(p) {
      p.mods.fireRateMult *= 1.28;
      p.mods.moveSpeedMult *= 1.15;
    },
  },
  {
    id: 'cisma_eye',
    name: 'Ojo del Cisma',
    icon: '✦',
    rarity: 'rare',
    tag: 'CRÍTICOS',
    desc: '+18% probabilidad crítica, +45% daño crítico y +1 perforación en proyectiles.',
    maxStacks: 3,
    apply(p) {
      p.mods.critChance += 0.18;
      p.mods.critMult += 0.45;
      p.mods.extraPierce += 1;
    },
  },
  {
    id: 'vessel_of_ash',
    name: 'Velo de Ceniza',
    icon: '♥',
    rarity: 'common',
    tag: 'VITALIDAD',
    desc: '+35 HP máximo y restaura inmediatamente 50 HP.',
    maxStacks: 4,
    apply(p) {
      p.maxHp += 35;
      p.hp = Math.min(p.maxHp, p.hp + 50);
    },
  },
  {
    id: 'paradox_70',
    name: 'Paradoja 70% // ASCENSIÓN',
    icon: '☠',
    rarity: 'glitch',
    tag: 'ALTO RIESGO / POTENCIAL',
    desc: '+58% daño mágico y +10% Potencial Mental inmediato, pero reduce tu HP máximo en 20%.',
    maxStacks: 1,
    apply(p, game) {
      p.mods.damageMult *= 1.58;
      p.addMentalPotential(10, game);
      p.maxHp = Math.max(50, Math.round(p.maxHp * 0.8));
      p.hp = Math.min(p.hp, p.maxHp);
    },
  },
];

const RARITY_WEIGHTS = {
  common: 42,
  rare: 32,
  epic: 20,
  glitch: 6,
};

export function rollUpgrades(player, rng, count = 3) {
  const ownedCounts = new Map();
  for (const mod of player.acquiredMods) {
    ownedCounts.set(mod.id, (ownedCounts.get(mod.id) || 0) + 1);
  }

  const eligible = UPGRADES_POOL.filter((u) => (ownedCounts.get(u.id) || 0) < u.maxStacks);
  const picked = [];
  const pool = eligible.slice();

  while (picked.length < count && pool.length > 0) {
    const totalWeight = pool.reduce((sum, u) => sum + (RARITY_WEIGHTS[u.rarity] || 10), 0);
    let r = rng.next() * totalWeight;
    let chosenIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      r -= RARITY_WEIGHTS[pool[i].rarity] || 10;
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }
    picked.push(pool[chosenIdx]);
    pool.splice(chosenIdx, 1);
  }

  return picked;
}
