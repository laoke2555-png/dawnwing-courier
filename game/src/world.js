// The archipelago: a seeded scatter of cone islands, the courier ring route
// and the home runway. Everything is plain data in metres — x east, z north,
// y up — so the painter, the physics and the minimap all read the same world.

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildWorld(mission) {
  const rng = makeRng(mission.seed);
  const rings = [];
  let z = -700;
  for (let i = 0; i < mission.rings; i++) {
    z += 640 + rng() * 160;
    rings.push({
      x: Math.sin(i * 1.15 + mission.seed) * 520 + (rng() - 0.5) * 180,
      y: 175 + Math.sin(i * 0.9) * 85 + rng() * 55,
      z,
      r: mission.ringRadius,
      passed: false,
      missed: false,
    });
  }
  const last = rings[rings.length - 1];
  const runway = {
    x: last.x * 0.35,
    z: last.z + 1150,
    length: 560,
    width: 48,
    heading: 0, // due north, like the route
    elev: 14,
  };
  const islands = [];
  // The home island under the strip, flattened so the runway sits on it.
  islands.push({ x: runway.x, z: runway.z, r: 620, h: 26, home: true, trees: [], houses: [] });
  let guard = 0;
  while (islands.length < 30 && guard++ < 600) {
    const isl = {
      x: (rng() - 0.5) * 5600,
      z: -1900 + rng() * (runway.z + 2600),
      r: 200 + rng() * 460,
      h: 24 + rng() * 135,
      trees: [],
      houses: [],
    };
    if (Math.hypot(isl.x - runway.x, isl.z - runway.z) < isl.r + 520) continue;
    if (rings.some((g) => Math.hypot(isl.x - g.x, isl.z - g.z) < isl.r * 0.75 + 130)) continue;
    if (Math.abs(isl.x) < isl.r * 0.6 && isl.z < -500) continue; // keep the departure clear
    const treeCount = 14 + Math.floor(rng() * 26);
    for (let i = 0; i < treeCount; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * 0.78;
      isl.trees.push({ a, d, s: 0.7 + rng() * 0.9 });
    }
    if (rng() < 0.45) {
      const n = 3 + Math.floor(rng() * 6);
      for (let i = 0; i < n; i++) {
        const a = rng() * Math.PI * 2;
        const d = 0.45 + rng() * 0.4;
        isl.houses.push({ a, d, hue: rng() });
      }
    }
    isl.lighthouse = rng() < 0.16;
    islands.push(isl);
  }
  // Trees and houses for the home island too, kept off the strip itself.
  const home = islands[0];
  for (let i = 0; i < 42; i++) {
    const a = rng() * Math.PI * 2;
    const d = 0.35 + Math.sqrt(rng()) * 0.6;
    if (Math.abs(Math.cos(a) * d * home.r) < 90) continue;
    home.trees.push({ a, d, s: 0.7 + rng() * 0.9 });
  }
  for (let i = 0; i < 7; i++) {
    home.houses.push({ a: (i % 2 ? 1 : -1) * (0.9 + rng() * 0.5), d: 0.55 + rng() * 0.3, hue: rng() });
  }
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (rng() - 0.5) * 6400,
      y: 330 + rng() * 260,
      z: -2000 + rng() * (runway.z + 3200),
      s: 90 + rng() * 190,
      puffs: 4 + Math.floor(rng() * 4),
      seed: rng() * 100,
    });
  }
  const boats = [];
  for (let i = 0; i < 9; i++) {
    boats.push({ x: (rng() - 0.5) * 4200, z: -1500 + rng() * (runway.z + 2000), a: rng() * Math.PI * 2 });
  }
  return { rings, runway, islands, clouds, boats, start: { x: 0, y: 190, z: -1500, heading: 0 } };
}

// Ground height under a point: the tallest island cone there, flattened near
// the runway so a landing roll is level. 0 is open sea.
export function terrainHeight(world, x, z) {
  let h = 0;
  for (const isl of world.islands) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d >= isl.r) continue;
    const t = 1 - d / isl.r;
    const cone = isl.h * Math.pow(t, 1.35);
    if (cone > h) h = cone;
  }
  const rw = world.runway;
  const along = Math.abs(z - rw.z);
  const across = Math.abs(x - rw.x);
  if (along < rw.length / 2 + 130 && across < 150) {
    const blend = Math.min(1, Math.max(0, (150 - across) / 90));
    h = h * (1 - blend) + rw.elev * blend;
  }
  return h;
}
