// UMBRAL 70 — Procedural Post-Apocalyptic Ruined Sector Generator

export const ROOM_W = 1040;
export const ROOM_H = 660;
export const WALL_T = 46;
export const DOOR_W = 112;

export const DIRS = {
  N: { dx: 0, dy: -1, opp: 'S' },
  S: { dx: 0, dy: 1, opp: 'N' },
  E: { dx: 1, dy: 0, opp: 'W' },
  W: { dx: -1, dy: 0, opp: 'E' },
};

export const SECTOR_NAMES = [
  'SECTOR I // SUBURBIOS DE CENIZA',
  'SECTOR II // METRO SINÁPTICO',
  'SECTOR III // LA AGUJA DEL CISMA',
];

export function getSectorTitle(floor) {
  if (floor <= SECTOR_NAMES.length) return SECTOR_NAMES[floor - 1];
  return `BRECHA ASTRAL // BUCLE +${floor - 3}`;
}

export function getDoorRect(dir) {
  const cx = ROOM_W / 2;
  const cy = ROOM_H / 2;
  if (dir === 'N') return { x: cx - DOOR_W / 2, y: 0, w: DOOR_W, h: WALL_T };
  if (dir === 'S') return { x: cx - DOOR_W / 2, y: ROOM_H - WALL_T, w: DOOR_W, h: WALL_T };
  if (dir === 'W') return { x: 0, y: cy - DOOR_W / 2, w: WALL_T, h: DOOR_W };
  return { x: ROOM_W - WALL_T, y: cy - DOOR_W / 2, w: WALL_T, h: DOOR_W };
}

export function getDoorTriggerRect(dir) {
  const cx = ROOM_W / 2;
  const cy = ROOM_H / 2;
  if (dir === 'N') return { x: cx - DOOR_W * 0.42, y: WALL_T - 14, w: DOOR_W * 0.84, h: 28 };
  if (dir === 'S') return { x: cx - DOOR_W * 0.42, y: ROOM_H - WALL_T - 14, w: DOOR_W * 0.84, h: 28 };
  if (dir === 'W') return { x: WALL_T - 14, y: cy - DOOR_W * 0.42, w: 28, h: DOOR_W * 0.84 };
  return { x: ROOM_W - WALL_T - 14, y: cy - DOOR_W * 0.42, w: 28, h: DOOR_W * 0.84 };
}

export function getSpawnPosForEntry(entryFromDir) {
  const cx = ROOM_W / 2;
  const cy = ROOM_H / 2;
  const margin = WALL_T + 56;
  if (entryFromDir === 'N') return { x: cx, y: margin };
  if (entryFromDir === 'S') return { x: cx, y: ROOM_H - margin };
  if (entryFromDir === 'W') return { x: margin, y: cy };
  if (entryFromDir === 'E') return { x: ROOM_W - margin, y: cy };
  return { x: cx, y: cy };
}

function buildObstacles(type, templateIdx) {
  const cx = ROOM_W / 2;
  const cy = ROOM_H / 2;
  const obstacles = [];
  const barrels = [];

  if (type === 'start' || type === 'shop' || type === 'treasure') {
    obstacles.push(
      { x: 160, y: 140, w: 48, h: 48 },
      { x: ROOM_W - 208, y: 140, w: 48, h: 48 },
      { x: 160, y: ROOM_H - 188, w: 48, h: 48 },
      { x: ROOM_W - 208, y: ROOM_H - 188, w: 48, h: 48 }
    );
    return { obstacles, barrels };
  }

  if (type === 'boss') {
    obstacles.push(
      { x: 220, y: 170, w: 58, h: 58 },
      { x: ROOM_W - 278, y: 170, w: 58, h: 58 },
      { x: 220, y: ROOM_H - 228, w: 58, h: 58 },
      { x: ROOM_W - 278, y: ROOM_H - 228, w: 58, h: 58 }
    );
    barrels.push(
      { x: cx - 190, y: cy, radius: 18, hp: 20, exploded: false },
      { x: cx + 190, y: cy, radius: 18, hp: 20, exploded: false }
    );
    return { obstacles, barrels };
  }

  const t = templateIdx % 5;
  if (t === 0) {
    obstacles.push(
      { x: 245, y: 175, w: 66, h: 52 },
      { x: ROOM_W - 311, y: 175, w: 66, h: 52 },
      { x: 245, y: ROOM_H - 227, w: 66, h: 52 },
      { x: ROOM_W - 311, y: ROOM_H - 227, w: 66, h: 52 }
    );
    barrels.push(
      { x: cx - 135, y: cy, radius: 18, hp: 18, exploded: false },
      { x: cx + 135, y: cy, radius: 18, hp: 18, exploded: false }
    );
  } else if (t === 1) {
    obstacles.push(
      { x: cx - 54, y: cy - 42, w: 108, h: 84 },
      { x: 180, y: 145, w: 46, h: 46 },
      { x: ROOM_W - 226, y: ROOM_H - 191, w: 46, h: 46 }
    );
    barrels.push(
      { x: cx, y: 165, radius: 18, hp: 18, exploded: false },
      { x: cx, y: ROOM_H - 165, radius: 18, hp: 18, exploded: false }
    );
  } else if (t === 2) {
    obstacles.push(
      { x: 290, y: 185, w: 42, h: 120 },
      { x: 290, y: ROOM_H - 305, w: 42, h: 120 },
      { x: ROOM_W - 332, y: 185, w: 42, h: 120 },
      { x: ROOM_W - 332, y: ROOM_H - 305, w: 42, h: 120 }
    );
    barrels.push(
      { x: cx, y: cy, radius: 18, hp: 18, exploded: false },
      { x: 185, y: cy, radius: 18, hp: 18, exploded: false },
      { x: ROOM_W - 185, y: cy, radius: 18, hp: 18, exploded: false }
    );
  } else if (t === 3) {
    obstacles.push(
      { x: 220, y: 165, w: 120, h: 38 },
      { x: ROOM_W - 340, y: ROOM_H - 203, w: 120, h: 38 },
      { x: cx - 28, y: cy - 28, w: 56, h: 56 }
    );
    barrels.push(
      { x: ROOM_W - 230, y: 190, radius: 18, hp: 18, exploded: false },
      { x: 230, y: ROOM_H - 190, radius: 18, hp: 18, exploded: false }
    );
  } else {
    obstacles.push(
      { x: 220, y: 190, w: 40, h: 40 },
      { x: cx - 20, y: 155, w: 40, h: 40 },
      { x: ROOM_W - 260, y: 190, w: 40, h: 40 },
      { x: 220, y: ROOM_H - 230, w: 40, h: 40 },
      { x: cx - 20, y: ROOM_H - 195, w: 40, h: 40 },
      { x: ROOM_W - 260, y: ROOM_H - 230, w: 40, h: 40 }
    );
    barrels.push(
      { x: cx - 150, y: cy - 60, radius: 18, hp: 18, exploded: false },
      { x: cx + 150, y: cy + 60, radius: 18, hp: 18, exploded: false }
    );
  }

  return { obstacles, barrels };
}

function generateShopInventory(floor, rng) {
  return [
    {
      id: 'med_elixir',
      name: 'Elixir de Ceniza (+50 HP)',
      desc: 'Restaura instantáneamente 50 puntos de vitalidad de Kael.',
      cost: 28 + floor * 6,
      sold: false,
      type: 'heal',
      amount: 50,
    },
    {
      id: 'mental_catalyst',
      name: 'Catalizador Mental (+8% Potencial)',
      desc: 'Expande inmediatamente tu Potencial Mental +8% hacia el Umbral 70%.',
      cost: 44 + floor * 8,
      sold: false,
      type: 'potential',
      amount: 8,
    },
    {
      id: 'max_hp_vessel',
      name: 'Reliquia de Sangre (+25 Max HP)',
      desc: 'Aumenta tu vitalidad máxima en +25 y cura 25 HP.',
      cost: 42 + floor * 8,
      sold: false,
      type: 'maxhp',
      amount: 25,
    },
    {
      id: 'shield_relic',
      name: 'Amuleto de Vespera (+1 Escudo)',
      desc: 'Añade +1 carga de Escudo Astral recargable al limpiar cada sala.',
      cost: 48 + floor * 10,
      sold: false,
      type: 'shield',
      amount: 1,
    },
    {
      id: 'boon_altar',
      name: 'Orbe de Sinapsis (Elegir Bendición)',
      desc: 'Invoca inmediatamente una selección de 3 Bendiciones Sinápticas.',
      cost: 54 + floor * 10,
      sold: false,
      type: 'upgrade',
    },
    {
      id: 'synapse_cache',
      name: 'Fragmentos del Silencio (+18 ✦)',
      desc: 'Convierte Ecos de la incursión en Fragmentos permanentes para el Santuario.',
      cost: 45 + floor * 8,
      sold: false,
      type: 'shards',
      amount: 18,
    },
  ].slice(0, rng.chance(0.5) ? 5 : 6);
}

export function generateFloor(floor, rng) {
  const targetRooms = Math.min(12, 7 + floor);
  const rooms = new Map();
  const key = (gx, gy) => `${gx},${gy}`;

  const createRoom = (gx, gy, dist) => ({
    key: key(gx, gy),
    gx,
    gy,
    dist,
    type: 'combat',
    doors: {},
    visited: false,
    discovered: false,
    cleared: false,
    wave: 0,
    totalWaves: floor >= 2 ? 2 : 1,
    obstacles: [],
    barrels: [],
    interactables: [],
    pickups: [],
    mines: [],
    shopItems: null,
  });

  const start = createRoom(0, 0, 0);
  start.type = 'start';
  start.visited = true;
  start.discovered = true;
  start.cleared = true;
  rooms.set(start.key, start);

  const coords = [{ gx: 0, gy: 0 }];
  const dirKeys = Object.keys(DIRS);

  let guard = 0;
  while (rooms.size < targetRooms && guard < 300) {
    guard++;
    const base = rng.pick(coords);
    const dKey = rng.pick(dirKeys);
    const d = DIRS[dKey];
    const nx = base.gx + d.dx;
    const ny = base.gy + d.dy;
    const nKey = key(nx, ny);
    if (rooms.has(nKey)) continue;

    let adjacentCount = 0;
    for (const k2 of dirKeys) {
      if (rooms.has(key(nx + DIRS[k2].dx, ny + DIRS[k2].dy))) adjacentCount++;
    }
    if (adjacentCount > 2 && rng.chance(0.75)) continue;

    const parent = rooms.get(key(base.gx, base.gy));
    const room = createRoom(nx, ny, parent.dist + 1);
    rooms.set(nKey, room);
    coords.push({ gx: nx, gy: ny });
  }

  for (const room of rooms.values()) {
    for (const [dKey, d] of Object.entries(DIRS)) {
      const nKey = key(room.gx + d.dx, room.gy + d.dy);
      if (rooms.has(nKey)) {
        room.doors[dKey] = nKey;
      }
    }
  }

  const queue = [start];
  const visitedDist = new Map([[start.key, 0]]);
  while (queue.length > 0) {
    const cur = queue.shift();
    const curDist = visitedDist.get(cur.key);
    cur.dist = curDist;
    for (const neighborKey of Object.values(cur.doors)) {
      if (!visitedDist.has(neighborKey)) {
        visitedDist.set(neighborKey, curDist + 1);
        queue.push(rooms.get(neighborKey));
      }
    }
  }

  const nonStart = Array.from(rooms.values()).filter((r) => r.key !== start.key);
  nonStart.sort((a, b) => b.dist - a.dist);

  const deadEnds = nonStart.filter((r) => Object.keys(r.doors).length === 1);
  const bossRoom = deadEnds.length > 0 ? deadEnds[0] : nonStart[0];
  bossRoom.type = 'boss';
  bossRoom.totalWaves = 1;

  const remaining = nonStart.filter((r) => r.key !== bossRoom.key);
  const treasureRoom = remaining.find((r) => Object.keys(r.doors).length === 1) || remaining[0];
  if (treasureRoom) {
    treasureRoom.type = 'treasure';
    treasureRoom.cleared = true;
  }

  const remaining2 = remaining.filter((r) => r !== treasureRoom);
  const shopRoom = remaining2[Math.floor(remaining2.length / 2)] || remaining2[0];
  if (shopRoom) {
    shopRoom.type = 'shop';
    shopRoom.cleared = true;
    shopRoom.shopItems = generateShopInventory(floor, rng);
  }

  let templateCounter = rng.int(0, 4);
  for (const room of rooms.values()) {
    const geom = buildObstacles(room.type, templateCounter++);
    room.obstacles = geom.obstacles;
    room.barrels = geom.barrels;

    if (room.type === 'treasure') {
      room.interactables.push({
        type: 'upgrade_terminal',
        x: ROOM_W / 2,
        y: ROOM_H / 2,
        radius: 30,
        used: false,
        label: 'Pulsa [E] — Altar de Sinapsis (Bendición)',
      });
    } else if (room.type === 'shop') {
      room.interactables.push({
        type: 'shop_kiosk',
        x: ROOM_W / 2,
        y: ROOM_H / 2,
        radius: 34,
        used: false,
        label: 'Pulsa [E] — Mercader de Ceniza',
      });
    }
  }

  for (const nKey of Object.values(start.doors)) {
    rooms.get(nKey).discovered = true;
  }

  return {
    floor,
    title: getSectorTitle(floor),
    rooms,
    startKey: start.key,
    bossKey: bossRoom.key,
  };
}
