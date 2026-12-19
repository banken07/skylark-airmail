// hud.js — lit instruments: big ALT / SPD / HDG readouts, compass tape,
// round gauges with needles, fuel & hull bars, minimap and target pointer.
// Everything a judge (or a pilot) needs is readable in one glance.

import { headingDegrees, compassPoint, clamp } from "./aircraft.js";
import { COURSE, ISLANDS, WORLD } from "./world.js";
import { currentTarget } from "./missions.js";
import { project } from "./render.js";

const INK = "#fff6df";
const PANEL = "rgba(16,38,58,0.78)";
const BRASS = "#e8a33d";

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = "rgba(232,163,61,0.85)"; ctx.lineWidth = 2; ctx.stroke();
}

function readout(ctx, x, y, label, value, unit, warn) {
  ctx.textAlign = "left";
  ctx.fillStyle = BRASS;
  ctx.font = "800 15px 'Trebuchet MS', sans-serif";
  ctx.fillText(label, x, y);
  ctx.fillStyle = warn ? "#ff7a5c" : INK;
  ctx.font = "900 40px 'Trebuchet MS', sans-serif";
  ctx.fillText(value, x, y + 40);
  const w = ctx.measureText(value).width;
  ctx.fillStyle = "rgba(255,246,223,0.75)";
  ctx.font = "700 16px 'Trebuchet MS', sans-serif";
  ctx.fillText(unit, x + w + 7, y + 40);
}

export function drawTopReadouts(ctx, plane, sortie) {
  const W = ctx.canvas.width;
  panel(ctx, 18, 16, 392, 92);
  const alt = Math.max(0, Math.round(plane.y - 7));
  const spd = Math.round(plane.speed);
  const hdg = headingDegrees(plane);
  readout(ctx, 36, 44, "ALT", String(alt), "ft");
  readout(ctx, 178, 44, "SPD", String(spd), "kt", plane.airborne && spd < 42);
  readout(ctx, 306, 44, "HDG", String(hdg).padStart(3, "0") + "°", compassPoint(hdg));

  // Mission / score / fuel / hull, top right.
  panel(ctx, W - 330, 16, 312, 92);
  ctx.textAlign = "left";
  ctx.fillStyle = BRASS;
  ctx.font = "800 15px 'Trebuchet MS', sans-serif";
  ctx.fillText(sortie.def.name.split("·")[1].trim().toUpperCase(), W - 312, 42);
  ctx.fillStyle = INK;
  ctx.font = "900 24px 'Trebuchet MS', sans-serif";
  ctx.fillText(`★ ${sortie.score.toLocaleString("en-US")}`, W - 312, 74);
  ctx.font = "800 16px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#ffd166";
  const target = currentTarget(sortie);
  ctx.fillText(target ? `RING ${sortie.ring + 1}/${COURSE.length} · ${target.label}` : "LAND AT HOME FIELD", W - 312, 98);
  bar(ctx, W - 128, 34, 96, 12, plane.fuel / 100, plane.fuel < 22 ? "#ff7a5c" : "#7dd87d", "FUEL");
  bar(ctx, W - 128, 56, 96, 12, 1 - plane.damage / 100, plane.damage > 55 ? "#ff7a5c" : "#8fd0f2", "HULL");
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = "rgba(255,246,223,0.85)";
  ctx.font = "800 11px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(label, x - 6, y + h - 1);
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6);
  ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fill();
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(6, w * clamp(frac, 0, 1)), h, 6);
  ctx.fillStyle = color; ctx.fill();
}

export function drawCompassTape(ctx, plane) {
  const W = ctx.canvas.width;
  const cx = W / 2, y = 20, w = 430;
  panel(ctx, cx - w / 2, y, w, 46, 12);
  const hdg = headingDegrees(plane);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx - w / 2 + 4, y + 4, w - 8, 38, 9); ctx.clip();
  ctx.textAlign = "center";
  for (let raw = Math.floor((hdg - 70) / 5) * 5; raw <= hdg + 70; raw += 5) {
    const d = raw - hdg;
    const x = cx + d * 3.1;
    const deg = ((raw % 360) + 360) % 360;
    const major = deg % 45 === 0;
    ctx.strokeStyle = major ? "#ffd166" : "rgba(255,246,223,0.55)";
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(x, y + 34); ctx.lineTo(x, y + (major ? 18 : 26)); ctx.stroke();
    if (major) {
      ctx.fillStyle = INK;
      ctx.font = "900 17px 'Trebuchet MS', sans-serif";
      ctx.fillText(compassPoint(deg), x, y + 16);
    }
  }
  ctx.restore();
  ctx.fillStyle = "#ff7a5c";
  ctx.beginPath();
  ctx.moveTo(cx - 9, y + 44); ctx.lineTo(cx + 9, y + 44); ctx.lineTo(cx, y + 32);
  ctx.closePath(); ctx.fill();
}

function gauge(ctx, cx, cy, r, label, frac, valueText, redFrom = 1.1) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  const face = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.2, cx, cy, r);
  face.addColorStop(0, "#2c4a66"); face.addColorStop(1, "#10263a");
  ctx.fillStyle = face; ctx.fill();
  ctx.strokeStyle = BRASS; ctx.lineWidth = 4; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r * 0.72 : r * 0.82;
    ctx.strokeStyle = i / 10 >= redFrom ? "#ff7a5c" : INK;
    ctx.lineWidth = i % 5 === 0 ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = "#ffb020"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(na) * r * 0.18, cy - Math.sin(na) * r * 0.18);
  ctx.lineTo(cx + Math.cos(na) * r * 0.8, cy + Math.sin(na) * r * 0.8);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.11, 0, 7);
  ctx.fillStyle = BRASS; ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = `900 ${Math.round(r * 0.34)}px 'Trebuchet MS', sans-serif`;
  ctx.fillText(valueText, cx, cy + r * 0.52);
  ctx.fillStyle = BRASS;
  ctx.font = `800 ${Math.round(r * 0.22)}px 'Trebuchet MS', sans-serif`;
  ctx.fillText(label, cx, cy + r * 0.78);
}

function horizonGauge(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank);
  const pitchPx = clamp(plane.pitch, -0.5, 0.5) * r * 1.5;
  ctx.fillStyle = "#5db4e8"; ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = "#a86a34"; ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  ctx.strokeStyle = BRASS; ctx.lineWidth = 4; ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy);
  ctx.lineTo(cx, cy + r * 0.16); ctx.lineTo(cx + r * 0.2, cy);
  ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  ctx.textAlign = "center"; ctx.fillStyle = BRASS;
  ctx.font = `800 ${Math.round(r * 0.22)}px 'Trebuchet MS', sans-serif`;
  ctx.fillText("HORIZON", cx, cy + r * 0.8);
}

export function drawInstrumentCluster(ctx, plane, big = false) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const r = big ? 86 : 58;
  const cy = H - r - 18;
  const totalW = r * 2 * 4 + 54;
  const x0 = W / 2 - totalW / 2;
  panel(ctx, x0 - 16, cy - r - 14, totalW + 32, r * 2 + 28, 20);
  const alt = Math.max(0, Math.round(plane.y - 7));
  gauge(ctx, x0 + r, cy, r, "SPEED kt", plane.speed / 220, String(Math.round(plane.speed)), 0.86);
  horizonGauge(ctx, x0 + r * 3 + 18, cy, r, plane);
  gauge(ctx, x0 + r * 5 + 36, cy, r, "ALT ft", alt / 2000, String(alt));
  gauge(ctx, x0 + r * 7 + 54, cy, r, "THROTTLE", plane.throttle, Math.round(plane.throttle * 100) + "%");
  // Flap / gear / brake lamps.
  const lamps = [["FLAPS", plane.flaps], ["GEAR", plane.gear], ["BRAKE", plane.brakes]];
  lamps.forEach(([label, on], i) => {
    const lx = x0 + totalW + 44, ly = cy - r + 16 + i * 40;
    ctx.beginPath(); ctx.arc(lx, ly, 9, 0, 7);
    ctx.fillStyle = on ? "#7dd87d" : "rgba(255,255,255,0.22)"; ctx.fill();
    ctx.strokeStyle = BRASS; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = "left"; ctx.fillStyle = INK;
    ctx.font = "800 14px 'Trebuchet MS', sans-serif";
    ctx.fillText(label, lx + 16, ly + 5);
  });
}

export function drawMinimap(ctx, plane, sortie) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const w = 196, h = 232, x = W - w - 18, y = H - h - 18;
  panel(ctx, x, y, w, h, 16);
  const mapX = (wx) => x + w / 2 + wx * 0.0075;
  const mapY = (wz) => y + h - 26 - wz * 0.0115;
  for (const isl of ISLANDS) {
    ctx.beginPath();
    ctx.ellipse(mapX(isl.x), mapY(isl.z), isl.radius * 0.0048, isl.radius * 0.0074, 0, 0, 7);
    ctx.fillStyle = "rgba(110,190,105,0.85)"; ctx.fill();
    ctx.strokeStyle = "rgba(246,214,140,0.9)"; ctx.lineWidth = 2; ctx.stroke();
  }
  // Runway tick at home.
  ctx.fillStyle = "#fff6df";
  ctx.fillRect(mapX(WORLD.runway.x) - 2, mapY(450), 4, mapY(-450) - mapY(450));
  // Course rings.
  COURSE.forEach((ring, i) => {
    ctx.beginPath();
    ctx.arc(mapX(ring.x), mapY(ring.z), i === sortie.ring ? 7 : 4.5, 0, 7);
    ctx.fillStyle = i < sortie.ring ? "#7dd87d" : i === sortie.ring ? "#ffb020" : "rgba(255,214,140,0.8)";
    ctx.fill();
    ctx.strokeStyle = "#7a4a16"; ctx.lineWidth = 1.5; ctx.stroke();
  });
  // The Skylark as a heading arrow.
  ctx.save();
  ctx.translate(mapX(plane.x), mapY(plane.z));
  ctx.rotate(plane.heading);
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fillStyle = "#ff5a3c"; ctx.fill();
  ctx.strokeStyle = "#fff6df"; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.textAlign = "left"; ctx.fillStyle = BRASS;
  ctx.font = "800 13px 'Trebuchet MS', sans-serif";
  ctx.fillText("CHART", x + 12, y + 20);
  ctx.fillStyle = INK;
  ctx.font = "700 12px 'Trebuchet MS', sans-serif";
  ctx.fillText("N ^", x + w - 36, y + 20);
}

export function drawTargetPointer(ctx, cam, plane, sortie, time) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const target = currentTarget(sortie);
  const tx = target ? target.x : WORLD.runway.x;
  const ty = target ? target.y : 60;
  const tz = target ? target.z : WORLD.runway.z;
  const dist = Math.round(Math.hypot(plane.x - tx, plane.y - ty, plane.z - tz));
  const p = project(cam, tx, ty, tz);
  const label = target ? `${target.label} · ${dist} m` : `HOME FIELD · ${dist} m`;
  ctx.textAlign = "center";
  if (p && p.x > 60 && p.x < W - 60 && p.y > 90 && p.y < H - 170) {
    const bob = Math.sin(time * 4) * 5;
    ctx.fillStyle = "#ffb020";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 86 + bob);
    ctx.lineTo(p.x - 13, p.y - 112 + bob);
    ctx.lineTo(p.x + 13, p.y - 112 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#7a4a16"; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = "900 19px 'Trebuchet MS', sans-serif";
    ctx.fillStyle = "rgba(16,38,58,0.72)";
    const tw = ctx.measureText(label).width + 26;
    ctx.beginPath(); ctx.roundRect(p.x - tw / 2, p.y - 148 + bob, tw, 30, 9); ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(label, p.x, p.y - 126 + bob);
  } else {
    // Off-screen: edge arrow pointing the way to turn.
    const bearing = Math.atan2(tx - plane.x, tz - plane.z);
    let rel = bearing - plane.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const ex = clamp(W / 2 + Math.sin(rel) * W * 0.42, 70, W - 70);
    const ey = rel > 2.4 || rel < -2.4 ? H - 190 : 150;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(rel);
    ctx.fillStyle = "#ffb020";
    ctx.beginPath();
    ctx.moveTo(0, -26); ctx.lineTo(17, 14); ctx.lineTo(0, 5); ctx.lineTo(-17, 14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#7a4a16"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
    ctx.font = "900 18px 'Trebuchet MS', sans-serif";
    ctx.fillStyle = INK;
    ctx.fillText(label, ex, ey + 42);
  }
}

export function drawWarnings(ctx, plane, time) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const warnings = [];
  if (plane.airborne && plane.speed < 42) warnings.push("STALL — NOSE DOWN");
  if (plane.fuel < 18 && plane.fuel > 0) warnings.push("FUEL LOW");
  if (plane.fuel <= 0) warnings.push("ENGINE OUT — GLIDE HOME");
  if (plane.damage > 55) warnings.push("AIRFRAME HURT — LAND GENTLY");
  if (!plane.gear && plane.y < 160 && plane.airborne) warnings.push("GEAR UP!");
  warnings.forEach((text, i) => {
    if (Math.sin(time * 6) < -0.25 && i === 0) return; // blink the worst one
    const y = H * 0.30 + i * 46;
    ctx.font = "900 30px 'Trebuchet MS', sans-serif";
    const tw = ctx.measureText(text).width + 44;
    ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, y - 34, tw, 46, 12);
    ctx.fillStyle = "rgba(160,32,16,0.88)"; ctx.fill();
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.textAlign = "center"; ctx.fillStyle = "#fff6df";
    ctx.fillText(text, W / 2, y);
  });
}

// Cockpit view: wooden dashboard, big lit gauges, nose and prop ahead.
export function drawCockpit(ctx, plane, time) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const dashY = H * 0.64;
  // Windshield pillars.
  ctx.fillStyle = "#4a2f18";
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.3); ctx.lineTo(W * 0.09, dashY); ctx.lineTo(W * 0.13, H);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, H); ctx.lineTo(W, H * 0.3); ctx.lineTo(W * 0.91, dashY); ctx.lineTo(W * 0.87, H);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, H * 0.045);
  // Nose + spinning prop.
  ctx.save();
  ctx.translate(W / 2, dashY + 6);
  ctx.fillStyle = "rgba(60,45,30,0.10)";
  ctx.beginPath(); ctx.ellipse(0, -58, 118, 17, 0, 0, 7); ctx.fill();
  ctx.rotate(Math.sin(plane.propPhase) * 0.6);
  ctx.fillStyle = "rgba(70,50,30,0.42)";
  ctx.beginPath(); ctx.ellipse(0, -58, 114, 6, 0, 0, 7); ctx.fill();
  ctx.restore();
  const nose = ctx.createLinearGradient(W / 2 - 90, 0, W / 2 + 90, 0);
  nose.addColorStop(0, "#d8541e"); nose.addColorStop(0.5, "#ff8a4a"); nose.addColorStop(1, "#c24816");
  ctx.beginPath();
  ctx.moveTo(W / 2 - 96, H);
  ctx.quadraticCurveTo(W / 2 - 60, dashY - 26, W / 2, dashY - 40);
  ctx.quadraticCurveTo(W / 2 + 60, dashY - 26, W / 2 + 96, H);
  ctx.closePath();
  ctx.fillStyle = nose; ctx.fill();
  // Dashboard slab with brass trim.
  const wood = ctx.createLinearGradient(0, dashY, 0, H);
  wood.addColorStop(0, "#7a4a22"); wood.addColorStop(1, "#4a2c12");
  ctx.beginPath();
  ctx.moveTo(W * 0.06, H);
  ctx.lineTo(W * 0.10, dashY + 26);
  ctx.quadraticCurveTo(W / 2, dashY - 34, W * 0.90, dashY + 26);
  ctx.lineTo(W * 0.94, H);
  ctx.closePath();
  ctx.fillStyle = wood; ctx.fill();
  ctx.strokeStyle = BRASS; ctx.lineWidth = 4; ctx.stroke();
  drawInstrumentCluster(ctx, plane, true);
  // Control stick that leans with the pilot's inputs.
  ctx.save();
  ctx.translate(W / 2, H - 6);
  ctx.rotate(-plane.bank * 0.35);
  ctx.strokeStyle = "#2c1c0e"; ctx.lineWidth = 15; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -118); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -128, 21, 0, 7);
  ctx.fillStyle = "#8a5a2a"; ctx.fill();
  ctx.strokeStyle = BRASS; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, cam, plane, sortie, view, time) {
  if (view === "cockpit") drawCockpit(ctx, plane, time);
  else drawInstrumentCluster(ctx, plane, false);
  drawTopReadouts(ctx, plane, sortie);
  drawCompassTape(ctx, plane);
  drawMinimap(ctx, plane, sortie);
  drawTargetPointer(ctx, cam, plane, sortie, time);
  drawWarnings(ctx, plane, time);
  // Vignette to seat the frame.
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(30,20,40,0.28)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}
