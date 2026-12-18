// Hook-driven roguelite Cyber-Mods and synergy system

export const RARITY_LABEL = {
  common: 'COMÚN',
  rare: 'RARO',
  epic: 'ÉPICO',
  glitch: 'GLITCH',
};

export const UPGRADES_POOL = [
  {
    id: 'split_matrix',
    name: 'Matriz de Bifurcación',
    icon: '⑂',
    rarity: 'epic',
    tag: 'SINERGIA: MULTIDISPARO',
    desc: '+2 proyectiles adicionales por disparo (ligero abanico, -12% daño base por bala).',
    maxStacks: 2,
    apply(p) {
      p.mods.extraProjectiles += 2;
      p.mods.extraSpread += 0.12;
      p.mods.damageMult *= 0.88;
    },
  },
  {
    id: 'ricochet_protocol',
    name: 'Protocolo Rebote',
    icon: '⤾',
    rarity: 'rare',
    tag: 'SINERGIA: REBOTE',
    desc: 'Tus disparos rebotan +2 veces en muros y pilares ganando +15% daño tras cada rebote.',
    maxStacks: 2,
    apply(p) {
      p.mods.bounces += 2;
    },
  },
  {
    id: 'phase_piercer',
    name: 'Perforador de Fase',
    icon: '⟿',
    rarity: 'rare',
    tag: 'SINERGIA: PERFORACIÓN',
    desc: 'Tus proyectiles atraviesan +2 enemigos adicionales y hacen +15% de daño.',
    maxStacks: 2,
    apply(p) {
      p.mods.extraPierce += 2;
      p.mods.damageMult *= 1.15;
    },
  },
  {
    id: 'chain_lightning',
    name: 'Arco Voltaico',
    icon: '⚡',
    rarity: 'epic',
    tag: 'HOOK: AL IMPACTAR',
    desc: '40% de probabilidad al impactar de lanzar un rayo eléctrico que salta hasta 2 enemigos cercanos.',
    maxStacks: 2,
    apply(p) {
      p.mods.chainLightning += 1;
    },
  },
  {
    id: 'cryo_rounds',
    name: 'Munición Criogénica',
    icon: '❄',
    rarity: 'common',
    tag: 'HOOK: CONTROL',
    desc: 'Tus impactos congelan parcialmente al objetivo (-35% velocidad durante 2.2s) y +10% daño.',
    maxStacks: 2,
    apply(p) {
      p.mods.cryoLevel += 1;
      p.mods.damageMult *= 1.1;
    },
  },
  {
    id: 'volatile_detonation',
    name: 'Detonación Volátil',
    icon: '✹',
    rarity: 'epic',
    tag: 'HOOK: AL ELIMINAR',
    desc: 'Los enemigos eliminados explotan en una onda de plasma que daña a todos los cercanos.',
    maxStacks: 2,
    apply(p) {
      p.mods.explodeOnKill += 1;
    },
  },
  {
    id: 'dash_nova',
    name: 'Nova de Impulso',
    icon: '◎',
    rarity: 'rare',
    tag: 'HOOK: AL HACER DASH',
    desc: 'Cada Dash libera una onda eléctrica de 125px que daña, empuja y destruye balas enemigas.',
    maxStacks: 2,
    apply(p) {
      p.mods.dashNova += 1;
    },
  },
  {
    id: 'phantom_mines',
    name: 'Minas Fantasma',
    icon: '◈',
    rarity: 'rare',
    tag: 'HOOK: AL HACER DASH',
    desc: 'Dejas una mina holográfica explosiva al iniciar un Dash que detona cuando se acercan enemigos.',
    maxStacks: 2,
    apply(p) {
      p.mods.dashMines += 1;
    },
  },
  {
    id: 'orbital_blades',
    name: 'Sierras Orbitales',
    icon: '❂',
    rarity: 'epic',
    tag: 'PASIVA: DEFENSA',
    desc: 'Invoca +2 cuchillas de plasma que orbitan a tu alrededor cortando enemigos y bloqueando balas.',
    maxStacks: 2,
    apply(p) {
      p.mods.orbitalBlades += 2;
    },
  },
  {
    id: 'homing_drones',
    name: 'Micro-Misiles Guía',
    icon: '➤',
    rarity: 'epic',
    tag: 'HOOK: AL DISPARAR',
    desc: 'Cada 3 disparos lanza un micro-misil teledirigido que persigue al enemigo más cercano.',
    maxStacks: 2,
    apply(p) {
      p.mods.homingMissiles += 1;
    },
  },
  {
    id: 'overclock_trigger',
    name: 'Gatillo Overclock',
    icon: '⏩',
    rarity: 'common',
    tag: 'ESTADÍSTICA: CADENCIA',
    desc: '+28% velocidad de disparo y +20% velocidad de proyectil.',
    maxStacks: 3,
    apply(p) {
      p.mods.fireRateMult *= 1.28;
      p.mods.bulletSpeedMult *= 1.2;
    },
  },
  {
    id: 'crit_singularity',
    name: 'Singularidad Crítica',
    icon: '✦',
    rarity: 'rare',
    tag: 'ESTADÍSTICA: CRÍTICOS',
    desc: '+18% probabilidad crítica y +45% multiplicador de daño crítico.',
    maxStacks: 3,
    apply(p) {
      p.mods.critChance += 0.18;
      p.mods.critMult += 0.45;
    },
  },
  {
    id: 'vampiric_siphon',
    name: 'Sifón de Nanobots',
    icon: '✚',
    rarity: 'rare',
    tag: 'HOOK: SUPERVIVENCIA',
    desc: '24% de probabilidad al eliminar un enemigo de recuperar +5 HP.',
    maxStacks: 2,
    apply(p) {
      p.mods.vampLevel += 1;
    },
  },
  {
    id: 'aegis_capacitor',
    name: 'Escudo Aegis+',
    icon: '⛨',
    rarity: 'common',
    tag: 'DEFENSA: ESCUDO',
    desc: '+2 puntos de Escudo máximo (se regenera completamente al limpiar cada sala).',
    maxStacks: 3,
    apply(p) {
      p.maxShield += 2;
      p.shield = p.maxShield;
    },
  },
  {
    id: 'nanite_hull',
    name: 'Blindaje de Nanitas',
    icon: '♥',
    rarity: 'common',
    tag: 'DEFENSA: VIDA',
    desc: '+30 HP máximo y cura inmediatamente 45 HP.',
    maxStacks: 4,
    apply(p) {
      p.maxHp += 30;
      p.hp = Math.min(p.maxHp, p.hp + 45);
    },
  },
  {
    id: 'adrenaline_thrusters',
    name: 'Propulsores Adrenalina',
    icon: '»',
    rarity: 'common',
    tag: 'MOVILIDAD',
    desc: '+1 carga máxima de Dash, -18% enfriamiento de Dash y +14% velocidad de movimiento.',
    maxStacks: 2,
    apply(p) {
      p.maxDashCharges += 1;
      p.dashCharges = p.maxDashCharges;
      p.mods.dashCooldownMult *= 0.82;
      p.mods.moveSpeedMult *= 1.14;
    },
  },
  {
    id: 'emp_overdrive',
    name: 'Sobrecarga EMP',
    icon: '◉',
    rarity: 'common',
    tag: 'HABILIDAD ESPECIAL',
    desc: '-35% enfriamiento del Pulso EMP y +80% daño eléctrico de la onda EMP.',
    maxStacks: 2,
    apply(p) {
      p.mods.empCooldownMult *= 0.65;
      p.mods.empDamageMult *= 1.8;
    },
  },
  {
    id: 'glass_cannon',
    name: 'Núcleo Inestable // GLITCH',
    icon: '☠',
    rarity: 'glitch',
    tag: 'ALTO RIESGO / ALTO DAÑO',
    desc: '+55% daño total y +15% cadencia, pero reduce tu HP máximo en 20%.',
    maxStacks: 1,
    apply(p) {
      p.mods.damageMult *= 1.55;
      p.mods.fireRateMult *= 1.15;
      p.maxHp = Math.max(45, Math.round(p.maxHp * 0.8));
      p.hp = Math.min(p.hp, p.maxHp);
    },
  },
];

const RARITY_WEIGHTS = {
  common: 44,
  rare: 32,
  epic: 18,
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
