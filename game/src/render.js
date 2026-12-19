// render.js — software 3D on a 2D canvas: heightfield archipelago, sea,
// lantern rings, lit runway, clouds and the Skylark herself, chase or cockpit.
// Bright golden-hour palette throughout so the game reads at thumbnail size.

import { terrainHeight, COURSE, CLOUDS, BEACONS, WORLD } from "./world.js";
import { clamp } from "./aircraft.js";

const heightCache = new Map();
function cachedHeight(x, z) {
  const key = x + "," + z;
  let h = heightCache.get(key);
  if (h === undefined) {
    h = terrainHeight(x, z);
    if (heightCache.size > 60000) heightCache.clear();
    heightCache.set(key, h);
  }
  return h;
}

export function makeCamera(plane, view, W, H) {
  const back = view === "cockpit" ? 0 : 118;
  const lift = view === "cockpit" ? 9 : 34;
  const sinH = Math.sin(plane.heading), cosH = Math.cos(plane.heading);
  const camPitch = plane.pitch * 0.55 - (view === "cockpit" ? 0 : 0.045);
  const cam = {
    x: plane.x - sinH * back,
    y: plane.y + lift,
    z: plane.z - cosH * back,
    heading: plane.heading, pitch: camPitch, roll: plane.bank * 0.55,
    focal: H * 0.98, W, H,
  };
  cam.fwd = { x: sinH * Math.cos(camPitch), y: Math.sin(camPitch), z: cosH * Math.cos(camPitch) };
  cam.right = { x: cosH, y: 0, z: -sinH };
  cam.up = {
    x: cam.fwd.y * cam.right.z - cam.fwd.z * cam.right.y,
    y: cam.fwd.z * cam.right.x - cam.fwd.x * cam.right.z,
    z: cam.fwd.x * cam.right.y - cam.fwd.y * cam.right.x,
  };
  return cam;
}

export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
  if (cz < 6) return null;
  let cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  let cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
  const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  const rx = cx * cr - cy * sr, ry = cx * sr + cy * cr;
  cx = rx; cy = ry;
  return {
    x: cam.W / 2 + (cx / cz) * cam.focal,
    y: cam.H * 0.52 - (cy / cz) * cam.focal,
    z: cz, scale: cam.focal / cz,
  };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function terrainColor(h, slope, dist, sky) {
  let r, g, b;
  if (h < 1.5) { r = 24; g = 122; b = 168; }                    // sea
  else if (h < 9) { r = 246; g = 214; b = 140; }                // sand
  else if (h < 90) { r = 96; g = 176; b = 84; }                 // meadow
  else if (h < 220) { r = 58; g = 140; b = 72; }                // forest
  else if (h < 380) { r = 122; g = 112; b = 92; }               // rock
  else { r = 238; g = 240; b = 244; }                           // snowcap
  const shade = clamp(1 - slope * 0.012, 0.62, 1.08);
  const fog = clamp((dist - 1800) / 4200, 0, 0.72);
  const fr = 255, fg = 216, fb = 160;
  r = r * shade * (1 - fog) + fr * fog;
  g = g * shade * (1 - fog) + fg * fog;
  b = b * shade * (1 - fog) + fb * fog;
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function drawSky(ctx, cam, sky, time) {
  const { W, H } = cam;
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(1, sky.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Sun low over the water, ahead-left of the course.
  const sun = project(cam, cam.x + Math.sin(0.5) * 9000, 1500, cam.z + Math.cos(0.5) * 9000);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 340);
    glow.addColorStop(0, "rgba(255,246,200,0.95)");
    glow.addColorStop(0.18, "rgba(255,220,140,0.55)");
    glow.addColorStop(1, "rgba(255,210,120,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - 340, sun.y - 340, 680, 680);
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 44, 0, 7);
    ctx.fillStyle = sky.sun; ctx.fill();
  }
  // Distant birds: tiny chevrons drifting.
  ctx.strokeStyle = "rgba(30,50,80,0.55)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const bx = ((i * 197 + time * 14) % (W + 120)) - 60;
    const by = 90 + (i % 3) * 36 + Math.sin(time * 2 + i) * 5;
    const flap = Math.sin(time * 7 + i * 2) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap); ctx.lineTo(bx, by); ctx.lineTo(bx + 9, by + flap);
    ctx.stroke();
  }
}

function drawTerrain(ctx, cam, sky) {
  const step = 150, radius = 5100;
  const cx0 = Math.round(cam.x / step) * step;
  const cz0 = Math.round(cam.z / step) * step;
  const quads = [];
  for (let gx = cx0 - radius; gx < cx0 + radius; gx += step) {
    for (let gz = cz0 - radius; gz < cz0 + radius; gz += step) {
      const corners = [
        [gx, gz], [gx + step, gz], [gx + step, gz + step], [gx, gz + step],
      ].map(([x, z]) => {
        const h = Math.max(cachedHeight(x, z), 0);
        return { p: project(cam, x, h, z), h, x, z };
      });
      if (corners.some((c) => !c.p)) continue;
      const dist = Math.min(...corners.map((c) => c.p.z));
      if (dist > 5600) continue;
      if (corners.every((c) => c.p.x < -160 || c.p.x > cam.W + 160 || c.p.y < -160 || c.p.y > cam.H + 160)) continue;
      const hAvg = corners.reduce((s, c) => s + c.h, 0) / 4;
      const slope = Math.max(...corners.map((c) => c.h)) - Math.min(...corners.map((c) => c.h));
      quads.push({ pts: corners.map((c) => c.p), h: hAvg, slope, dist });
    }
  }
  quads.sort((a, b) => b.dist - a.dist);
  for (const q of quads) {
    const fill = terrainColor(q.h, q.slope, q.dist, sky);
    poly(ctx, q.pts, fill);
    ctx.strokeStyle = fill; ctx.lineWidth = 1.6; ctx.stroke();
  }
  return quads.length;
}

function drawRunway(ctx, cam, time) {
  const { x, z, length, width } = WORLD.runway;
  const y = 7;
  const corners = [
    [x - width / 2, z - length / 2], [x + width / 2, z - length / 2],
    [x + width / 2, z + length / 2], [x - width / 2, z + length / 2],
  ].map(([px, pz]) => project(cam, px, y, pz));
  if (corners.some((p) => !p)) return;
  poly(ctx, corners, "#3d4652");
  // Centreline dashes + threshold bars.
  ctx.fillStyle = "#f6f2df";
  for (let d = -length / 2 + 40; d < length / 2 - 30; d += 90) {
    const a = project(cam, x - 2.2, y + 0.4, z + d);
    const b = project(cam, x + 2.2, y + 0.4, z + d);
    const c = project(cam, x + 2.2, y + 0.4, z + d + 42);
    const e = project(cam, x - 2.2, y + 0.4, z + d + 42);
    if (a && b && c && e) poly(ctx, [a, b, c, e], "#f6f2df");
  }
  // Edge lamps, pulsing so home reads from miles out.
  for (let d = -length / 2; d <= length / 2; d += 75) {
    for (const side of [-1, 1]) {
      const p = project(cam, x + side * (width / 2 + 5), y + 3, z + d);
      if (!p) continue;
      const pulse = 0.65 + 0.35 * Math.sin(time * 4 + d * 0.05);
      const r = clamp(3.4 * p.scale, 1.2, 7);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
      glow.addColorStop(0, `rgba(255,214,110,${0.85 * pulse})`);
      glow.addColorStop(1, "rgba(255,214,110,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, 7);
      ctx.fillStyle = "#ffe9a8"; ctx.fill();
    }
  }
  // Hangar + windsock beside the strip.
  drawHangar(ctx, cam, x + 130, z - 260);
  drawHangar(ctx, cam, x - 150, z + 180);
}

function drawHangar(ctx, cam, hx, hz) {
  const base = Math.max(cachedHeight(hx, hz), 0);
  const a = project(cam, hx - 46, base, hz - 30);
  const b = project(cam, hx + 46, base, hz - 30);
  const c = project(cam, hx + 46, base + 34, hz - 30);
  const d = project(cam, hx - 46, base + 34, hz - 30);
  const peak = project(cam, hx, base + 52, hz - 30);
  if (!a || !b || !c || !d || !peak) return;
  poly(ctx, [a, b, c, peak, d], "#c8552e");
  poly(ctx, [d, peak, c], "#8f3a1e");
  const doorA = project(cam, hx - 26, base, hz - 31);
  const doorB = project(cam, hx + 26, base, hz - 31);
  const doorC = project(cam, hx + 26, base + 26, hz - 31);
  const doorD = project(cam, hx - 26, base + 26, hz - 31);
  if (doorA && doorB && doorC && doorD) poly(ctx, [doorA, doorB, doorC, doorD], "#5b2c18");
}

function drawRings(ctx, cam, sortie, time) {
  const rings = COURSE.map((ring, i) => ({ ring, i, p: project(cam, ring.x, ring.y, ring.z) }))
    .filter((r) => r.p)
    .sort((a, b) => b.p.z - a.p.z);
  for (const { ring, i, p } of rings) {
    const state = i < sortie.ring ? "done" : i === sortie.ring ? "next" : "later";
    const radius = ring.r * p.scale;
    if (radius < 3) continue;
    const pulse = state === "next" ? 1 + Math.sin(time * 5) * 0.045 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(cam.roll);
    ctx.scale(1, 0.96);
    if (state === "next") {
      const glow = ctx.createRadialGradient(0, 0, radius * 0.7, 0, 0, radius * 1.5);
      glow.addColorStop(0, "rgba(255,190,60,0)");
      glow.addColorStop(0.72, "rgba(255,190,60,0.35)");
      glow.addColorStop(1, "rgba(255,190,60,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, radius * 1.5, 0, 7); ctx.fill();
    }
    ctx.lineWidth = clamp(radius * 0.085, 2, 26);
    ctx.strokeStyle = state === "done" ? "rgba(120,230,160,0.75)"
      : state === "next" ? "#ffb020" : "rgba(255,214,140,0.55)";
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse, 0, 7); ctx.stroke();
    ctx.lineWidth = clamp(radius * 0.03, 1, 9);
    ctx.strokeStyle = state === "next" ? "#fff3cf" : "rgba(255,255,255,0.5)";
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse, 0, 7); ctx.stroke();
    // Lanterns strung around the hoop.
    const lanterns = 10;
    for (let k = 0; k < lanterns; k++) {
      const ang = (k / lanterns) * Math.PI * 2 + time * (state === "next" ? 0.35 : 0.05);
      const lx = Math.cos(ang) * radius * pulse, ly = Math.sin(ang) * radius * pulse;
      const lr = clamp(radius * 0.055, 1.4, 13);
      const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr * 3.2);
      lg.addColorStop(0, state === "done" ? "rgba(140,255,180,0.9)" : "rgba(255,205,90,0.95)");
      lg.addColorStop(1, "rgba(255,205,90,0)");
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(lx, ly, lr * 3.2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(lx, ly, lr * 0.6, 0, 7);
      ctx.fillStyle = "#fff6da"; ctx.fill();
    }
    ctx.restore();
  }
}

function drawClouds(ctx, cam) {
  const clouds = CLOUDS.map((c) => ({ c, p: project(cam, c.x, c.y, c.z) }))
    .filter((o) => o.p && o.p.z > 220)
    .sort((a, b) => b.p.z - a.p.z);
  for (const { c, p } of clouds) {
    const w = c.s * p.scale;
    if (w < 8 || p.x < -w || p.x > cam.W + w) continue;
    ctx.fillStyle = "rgba(255,252,246,0.92)";
    for (const [ox, oy, s] of [[0, 0, 1], [-0.4, 0.1, 0.7], [0.42, 0.12, 0.76], [-0.14, -0.2, 0.78], [0.2, -0.16, 0.66]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.42, w * 0.3 * s, w * 0.19 * s * c.puff, 0, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,205,150,0.35)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + w * 0.1, w * 0.4, w * 0.09, 0, 0, 7);
    ctx.fill();
  }
}

function drawBeacons(ctx, cam, time) {
  for (const b of BEACONS) {
    const base = Math.max(cachedHeight(b.x, b.z), 0);
    const foot = project(cam, b.x, base, b.z);
    const top = project(cam, b.x, base + b.h, b.z);
    if (!foot || !top) continue;
    ctx.strokeStyle = "rgba(70,50,40,0.9)";
    ctx.lineWidth = clamp(4 * top.scale, 1, 7);
    ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.4 + b.x);
    const r = clamp(16 * top.scale, 3, 30) * pulse;
    const glow = ctx.createRadialGradient(top.x, top.y, 0, top.x, top.y, r * 3);
    glow.addColorStop(0, b.color);
    glow.addColorStop(1, "rgba(255,220,140,0)");
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(top.x, top.y, r * 3, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// The Skylark from behind-above: cream fuselage, coral wings, brass lanterns.
export function drawAircraft(ctx, plane, W, H, time) {
  const cx = W / 2, cy = H * 0.60;
  const s = H / 720;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(time * 2.1) * 3 * s);
  ctx.rotate(-plane.bank * 0.85);
  ctx.scale(s, s * 0.84 * (1 - Math.abs(plane.pitch) * 0.22));

  // Wing shadow side + main wing with coral tips and cream stripes.
  const wing = (side) => {
    ctx.beginPath();
    ctx.moveTo(side * 26, -6);
    ctx.lineTo(side * 238, 26);
    ctx.quadraticCurveTo(side * 262, 30, side * 254, 52);
    ctx.lineTo(side * 30, 44);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -10, 0, 56);
    g.addColorStop(0, "#ff8a4a"); g.addColorStop(1, "#d8541e");
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = "rgba(110,40,8,0.65)"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#fff1d6";
    ctx.beginPath();
    ctx.moveTo(side * 150, 12); ctx.lineTo(side * 196, 19);
    ctx.lineTo(side * 192, 42); ctx.lineTo(side * 148, 38);
    ctx.closePath(); ctx.fill();
    // Aileron line + rivets.
    ctx.strokeStyle = "rgba(110,40,8,0.5)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side * 60, 38); ctx.lineTo(side * 240, 46); ctx.stroke();
  };
  wing(-1); wing(1);

  // Tailplane + fin with the airmail stripe.
  ctx.fillStyle = "#e8641e";
  ctx.beginPath();
  ctx.moveTo(-92, 96); ctx.lineTo(92, 96); ctx.lineTo(78, 122); ctx.lineTo(-78, 122);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(110,40,8,0.6)"; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-8, 118); ctx.quadraticCurveTo(-4, 58, 6, 44);
  ctx.quadraticCurveTo(20, 66, 16, 118); ctx.closePath();
  ctx.fillStyle = "#14638f"; ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(4, 82, 9, 0, 7); ctx.fill();

  // Fuselage: tapered body, brass spine, mail satchel.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, "#e8d9b8"); body.addColorStop(0.5, "#fff6df"); body.addColorStop(1, "#d9c49a");
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(34, -84, 32, -10);
  ctx.quadraticCurveTo(28, 62, 12, 116);
  ctx.lineTo(-12, 116);
  ctx.quadraticCurveTo(-28, 62, -32, -10);
  ctx.quadraticCurveTo(-34, -84, 0, -118);
  ctx.closePath();
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = "rgba(110,80,40,0.55)"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#b96a1e";
  ctx.fillRect(-4, -112, 8, 210);

  // Canopy glass with a sky reflection and the pilot's scarf.
  const glass = ctx.createLinearGradient(-20, -70, 20, -6);
  glass.addColorStop(0, "#bfeaff"); glass.addColorStop(0.55, "#4aa3cf"); glass.addColorStop(1, "#1d5f86");
  ctx.beginPath();
  ctx.ellipse(0, -34, 21, 40, 0, 0, 7);
  ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = "#7a4a16"; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.ellipse(-8, -52, 6, 18, -0.35, 0, 7); ctx.fill();
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath(); ctx.arc(0, -30, 10, 0, 7); ctx.fill(); // helmet
  ctx.strokeStyle = "#d8541e"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(6, -22);
  ctx.quadraticCurveTo(30, -8 + Math.sin(time * 9) * 5, 44, 8 + Math.sin(time * 9 + 1) * 7);
  ctx.stroke();

  // Propeller blur + spinner at the nose.
  ctx.save();
  ctx.translate(0, -122);
  ctx.fillStyle = "rgba(60,45,30,0.20)";
  ctx.beginPath(); ctx.ellipse(0, 0, 74, 13, 0, 0, 7); ctx.fill();
  ctx.rotate(Math.sin(plane.propPhase) * 0.5);
  ctx.fillStyle = "rgba(70,50,30,0.75)";
  ctx.beginPath(); ctx.ellipse(0, 0, 72, 6, 0, 0, 7); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -120, 11, 0, 7);
  ctx.fillStyle = "#c0392b"; ctx.fill();
  ctx.strokeStyle = "#7a1f14"; ctx.lineWidth = 3; ctx.stroke();

  // Landing gear + wingtip lanterns.
  if (plane.gear) {
    ctx.strokeStyle = "#4a3a28"; ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 30, 34); ctx.lineTo(side * 52, 74); ctx.stroke();
      ctx.beginPath(); ctx.arc(side * 56, 82, 15, 0, 7);
      ctx.fillStyle = "#2c2c30"; ctx.fill();
      ctx.beginPath(); ctx.arc(side * 56, 82, 6, 0, 7);
      ctx.fillStyle = "#cfd6da"; ctx.fill();
    }
  }
  for (const side of [-1, 1]) {
    const lx = side * 252, ly = 40;
    const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 34);
    glow.addColorStop(0, side < 0 ? "rgba(255,90,80,0.95)" : "rgba(90,255,170,0.95)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, 34, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawShadow(ctx, cam, plane) {
  const ground = Math.max(cachedHeight(plane.x, plane.z), 0);
  const p = project(cam, plane.x + 26, ground + 1, plane.z + 10);
  if (!p) return;
  const heightAbove = clamp(1 - (plane.y - ground) / 900, 0.08, 0.5);
  ctx.fillStyle = `rgba(20,40,60,${heightAbove})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 120 * p.scale * 2.2, 26 * p.scale * 2.2, -plane.bank * 0.4, 0, 7);
  ctx.fill();
}

export function drawScene(ctx, plane, sortie, view, time) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const cam = makeCamera(plane, view, W, H);
  const sky = sortie.def.sky;
  drawSky(ctx, cam, sky, time);
  drawClouds(ctx, cam);
  drawTerrain(ctx, cam, sky);
  drawRunway(ctx, cam, time);
  drawBeacons(ctx, cam, time);
  drawRings(ctx, cam, sortie, time);
  if (view !== "cockpit") {
    drawShadow(ctx, cam, plane);
    drawAircraft(ctx, plane, W, H, time);
  }
  return cam;
}
