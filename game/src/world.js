// world.js — the archipelago: deterministic terrain, sea, runway and the
// lantern-ring course. Everything is a pure function of position so the
// renderer, the collision check and the minimap always agree.

export const WORLD = {
  seaLevel: 0,
  runway: { x: 0, z: 0, heading: 0, length: 900, width: 46 },
  homeIsland: { x: 0, z: 0, radius: 1500, peak: 130 },
};

// Seeded value noise — same hills every flight, no assets to load.
function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
function smoothNoise(x, z, scale) {
  const gx = x / scale, gz = z / scale;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

// Named islands the mail route hops between. Peaks stay clear of the rings.
export const ISLANDS = [
  { x: 0, z: 0, radius: 1500, peak: 130, name: "Home Field" },
  { x: -2600, z: 3400, radius: 1900, peak: 420, name: "Turtleback" },
  { x: 2400, z: 5200, radius: 1700, peak: 360, name: "Kite Hill" },
  { x: -900, z: 8200, radius: 2300, peak: 560, name: "Old Volcano" },
  { x: 3300, z: 9800, radius: 1800, peak: 300, name: "Palm Cay" },
  { x: -4200, z: 11200, radius: 2000, peak: 480, name: "Widow's Peak" },
  { x: 600, z: 13800, radius: 2400, peak: 520, name: "Far Lantern" },
  { x: -6800, z: 5200, radius: 1600, peak: 320, name: "Gull Rock" },
  { x: 7200, z: 7600, radius: 2100, peak: 440, name: "Amber Isle" },
  { x: 0, z: -5200, radius: 1900, peak: 380, name: "South Sister" },
];

export function terrainHeight(x, z) {
  let h = -26; // seabed
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isl.radius;
    if (d >= 1.25) continue;
    const dome = Math.max(0, 1 - d * d);
    const ridge = smoothNoise(x + isl.x, z + isl.z, 620) * 0.55
      + smoothNoise(x, z, 210) * 0.3;
    h = Math.max(h, dome * isl.peak * (0.45 + ridge) - 14);
  }
  // Flatten the home field so the runway sits on honest ground.
  const rdx = Math.abs(x - WORLD.runway.x), rdz = Math.abs(z - WORLD.runway.z);
  if (rdx < 420 && rdz < 820) {
    const t = Math.max(rdx / 420, rdz / 820);
    const flat = 6;
    h = h * Math.min(1, Math.max(0, (t - 0.55) / 0.45)) + flat * (1 - Math.min(1, Math.max(0, (t - 0.55) / 0.45)));
  }
  return h;
}

export function isOverRunway(x, z) {
  return Math.abs(x - WORLD.runway.x) <= WORLD.runway.width / 2 + 6
    && Math.abs(z - WORLD.runway.z) <= WORLD.runway.length / 2;
}

// The lantern course: rings to thread in order, then home to land.
// Altitudes step up and down so throttle discipline matters.
export const COURSE = [
  { x: 0, y: 300, z: 1900, r: 95, label: "Gate of Gulls" },
  { x: -1500, y: 430, z: 3300, r: 90, label: "Turtleback Saddle" },
  { x: 900, y: 560, z: 4800, r: 88, label: "Kite Hill Climb" },
  { x: 2400, y: 470, z: 6300, r: 86, label: "Amber Turn" },
  { x: 200, y: 700, z: 7900, r: 92, label: "Volcano Shoulder" },
  { x: -2100, y: 610, z: 9400, r: 86, label: "Widow's Window" },
  { x: -600, y: 520, z: 11300, r: 90, label: "Far Lantern" },
  { x: 1500, y: 400, z: 9600, r: 88, label: "Palm Cay Dive" },
  { x: 700, y: 320, z: 6200, r: 92, label: "Homeward" },
  { x: 0, y: 240, z: 2600, r: 100, label: "Final Approach" },
];

// Puffy cumulus billboards, seeded once.
export const CLOUDS = (() => {
  const out = [];
  let seed = 1234567;
  const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 90; i++) {
    out.push({
      x: (rnd() - 0.5) * 22000, y: 850 + rnd() * 750,
      z: rnd() * 18000 - 5000, s: 260 + rnd() * 520, puff: 0.75 + rnd() * 0.5,
    });
  }
  return out;
})();

// Lighthouse on Far Lantern + harbour lights near Home Field: landmarks a
// pilot can actually steer by, drawn by the renderer as lit beacons.
export const BEACONS = [
  { x: 600, z: 13800, h: 240, color: "#ffe08a", name: "Far Lantern light" },
  { x: -900, z: 8200, h: 330, color: "#ffb066", name: "Volcano beacon" },
  { x: 330, z: -520, h: 90, color: "#9fe8ff", name: "Harbour light" },
  { x: -330, z: 520, h: 90, color: "#9fe8ff", name: "North pier light" },
];
