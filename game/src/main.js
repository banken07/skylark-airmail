// main.js — Skylark Airmail game loop: input, sorties, banners, pause,
// restart, and the posed scenes (?shot=1..4) the screenshots are taken from.
// The title screen flies itself over the archipelago so the game is alive
// before the first key is pressed.

import { freshAircraft, stepAircraft, clamp } from "./aircraft.js";
import { freshSortie, stepSortie, debriefText, SORTIES } from "./missions.js";
import { drawScene } from "./render.js";
import { drawHud } from "./hud.js";
import { SkylarkAudio } from "./audio.js";
import { COURSE } from "./world.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const banner = document.getElementById("banner");
const titleCard = document.getElementById("title-card");
const debrief = document.getElementById("debrief");
const audio = new SkylarkAudio();

const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let plane = freshAircraft();
let sortie = freshSortie(0);
let view = "chase";           // chase | cockpit
let mode = "title";           // title | flying | paused | debrief
let keys = new Set();
let mouse = { x: 0, y: 0, active: false };
let startTime = performance.now() / 1000;
let lastFrame = performance.now() / 1000;
let bannerUntil = 0;

function now() { return performance.now() / 1000 - startTime; }

function showBanner(text, seconds = 2.6) {
  banner.textContent = text;
  banner.style.opacity = "1";
  bannerUntil = now() + seconds;
}

function resetSortie(index) {
  plane = freshAircraft();
  sortie = freshSortie(index);
  sortie.state = "flying";
  mode = "flying";
  titleCard.hidden = true;
  debrief.hidden = true;
  showBanner(sortie.def.name.toUpperCase(), 3);
}

function finishSortie() {
  mode = "debrief";
  const title = document.getElementById("debrief-title");
  const body = document.getElementById("debrief-body");
  title.textContent = sortie.state === "done" ? "✉  Mail delivered!" : "Sortie ended";
  body.textContent = debriefText(sortie, plane);
  debrief.hidden = false;
  if (sortie.state === "done") audio.fanfare(); else audio.thud();
}

function readInput() {
  const input = { throttleDelta: 0, bank: 0, pitch: 0 };
  if (keys.has("KeyW") || keys.has("ShiftLeft")) input.throttleDelta += 1;
  if (keys.has("KeyS") || keys.has("ControlLeft")) input.throttleDelta -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) input.bank -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) input.bank += 1;
  if (keys.has("ArrowUp")) input.pitch += 1;
  if (keys.has("ArrowDown")) input.pitch -= 1;
  if (mouse.active) {
    input.bank += clamp(mouse.x * 1.6, -1, 1);
    input.pitch += clamp(-mouse.y * 1.3, -1, 1);
  }
  input.bank = clamp(input.bank, -1, 1);
  input.pitch = clamp(input.pitch, -1, 1);
  plane.brakes = keys.has("Space");
  return input;
}

// Title-screen autopilot: a gentle circuit toward the first ring and back.
function autopilotInput(t) {
  const target = COURSE[0];
  const bearing = Math.atan2(target.x - plane.x, target.z - plane.z);
  let rel = bearing - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  return {
    throttleDelta: plane.throttle < 0.78 ? 1 : 0,
    bank: clamp(rel * 1.4 + Math.sin(t * 0.5) * 0.12, -0.7, 0.7),
    pitch: clamp((target.y + 40 - plane.y) / 260, -0.5, 0.6),
  };
}

function poseForShot(n) {
  // Real gameplay state, posed mid-sortie: the screenshots are renders of
  // this exact code, just with the plane placed where the action is.
  titleCard.hidden = true;
  debrief.hidden = true;
  mode = "flying";
  sortie = freshSortie(n === "4" ? 2 : n === "3" ? 1 : 0);
  sortie.state = "flying";
  plane = freshAircraft();
  if (n === "1") {          // Cover: chase view, ring dead ahead, runway below-left
    Object.assign(plane, { x: -40, y: 238, z: 1020, heading: 0.03, speed: 112, throttle: 0.82, bank: -0.10, pitch: 0.07, airborne: true, gear: false, fuel: 88 });
    sortie.ring = 0; sortie.score = 0;
  } else if (n === "2") {   // Cockpit: instruments lit, volcano ring ahead
    view = "cockpit";
    Object.assign(plane, { x: 120, y: 615, z: 7250, heading: -0.06, speed: 104, throttle: 0.74, bank: 0.14, pitch: -0.03, airborne: true, gear: false, fuel: 71 });
    sortie.ring = 4; sortie.ringsHit = 4; sortie.score = 1240;
  } else if (n === "3") {   // Banking turn over Turtleback, storm light
    Object.assign(plane, { x: -1150, y: 470, z: 2750, heading: -0.34, speed: 121, throttle: 0.88, bank: -0.52, pitch: 0.10, airborne: true, gear: false, fuel: 64 });
    sortie.ring = 1; sortie.ringsHit = 1; sortie.score = 560;
  } else {                  // Dusk final approach: lit runway + last ring
    Object.assign(plane, { x: 90, y: 315, z: 1180, heading: Math.PI - 0.07, speed: 86, throttle: 0.42, bank: 0.05, pitch: -0.08, airborne: true, gear: true, flaps: true, fuel: 38 });
    sortie.ring = 10; sortie.ringsHit = 10; sortie.score = 2680;
  }
  sortie.message = "";
}

function frame() {
  requestAnimationFrame(frame);
  const t = now();
  const dt = clamp(t - (lastFrame - startTime), 0, 0.05) || 0.016;
  lastFrame = performance.now() / 1000;

  if (mode === "title") {
    if (plane.z < 200 && !plane.airborne) {
      Object.assign(plane, { x: -300, y: 340, z: 500, heading: 0.12, speed: 108, throttle: 0.8, airborne: true, gear: false });
    }
    stepAircraft(plane, autopilotInput(t), dt, sortie.def);
    if (plane.z > 2600 || plane.crashed) {
      plane = freshAircraft();
      Object.assign(plane, { x: -300, y: 340, z: 500, heading: 0.12, speed: 108, throttle: 0.8, airborne: true, gear: false });
    }
  } else if (mode === "flying" && !shot) {
    const before = plane.damage;
    stepAircraft(plane, readInput(), dt, sortie.def);
    if (plane.damage > before) { audio.thud(); showBanner("HARD ARRIVAL — AIRFRAME BENT", 2.4); }
    const event = stepSortie(sortie, plane, dt, t);
    if (event === "ring") { audio.chime(sortie.combo); showBanner(sortie.message, 2.4); }
    if (event === "missed") showBanner(sortie.message, 2.0);
    if (event === "delivered" || event === "crashed" || event === "stranded") finishSortie();
    if (plane.crashed && sortie.state === "flying") { sortie.state = "failed"; finishSortie(); }
  }

  const cam = drawScene(ctx, plane, sortie, view, t);
  drawHud(ctx, cam, plane, sortie, view, t);
  if (mode === "paused") {
    ctx.fillStyle = "rgba(16,38,58,0.55)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff6df";
    ctx.font = "900 54px 'Trebuchet MS', sans-serif";
    ctx.fillText("PAUSED", canvas.width / 2, canvas.height / 2);
    ctx.font = "700 22px 'Trebuchet MS', sans-serif";
    ctx.fillText("P to resume · R to restart the sortie", canvas.width / 2, canvas.height / 2 + 44);
  }
  if (bannerUntil && t > bannerUntil) { banner.style.opacity = "0"; bannerUntil = 0; }
  audio.update(plane);
}

addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === "KeyC") view = view === "chase" ? "cockpit" : "chase";
  if (e.code === "KeyF" && mode === "flying") { plane.flaps = !plane.flaps; showBanner(plane.flaps ? "FLAPS DOWN" : "FLAPS UP", 1.2); }
  if (e.code === "KeyG" && mode === "flying") { plane.gear = !plane.gear; showBanner(plane.gear ? "GEAR DOWN" : "GEAR UP", 1.2); }
  if (e.code === "KeyP" && (mode === "flying" || mode === "paused")) mode = mode === "paused" ? "flying" : "paused";
  if (e.code === "KeyR" && mode !== "title") resetSortie(sortie.index);
  if (e.code === "KeyM") audio.muted = !audio.muted;
  if (e.code === "Enter" && mode === "title") startGame();
  if (e.code === "Digit1") resetSortie(0);
  if (e.code === "Digit2") resetSortie(1);
  if (e.code === "Digit3") resetSortie(2);
});
addEventListener("keyup", (e) => keys.delete(e.code));
canvas.addEventListener("mousemove", (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
  mouse.active = mode === "flying" && Math.abs(mouse.x) > 0.08;
});
canvas.addEventListener("mouseleave", () => { mouse.active = false; });

function startGame() {
  audio.start();
  resetSortie(0);
  showBanner("W = THROTTLE · ROTATE AT 55 KT · RING 1 AHEAD", 4);
}
document.getElementById("takeoff").addEventListener("click", startGame);
document.getElementById("again").addEventListener("click", () => {
  audio.start();
  resetSortie((sortie.index + 1) % SORTIES.length);
});

if (shot) poseForShot(shot);
requestAnimationFrame(frame);
