// missions.js — three sorties over the same archipelago. Each one changes
// the light, the wind and what a good pilot must protect: time, fuel or hull.

import { COURSE } from "./world.js";

export const SORTIES = [
  {
    id: "lantern-run",
    name: "Sortie 1 · Lantern Run",
    brief: "Thread every lantern ring, then land back at Home Field.",
    sky: { top: "#3d8fd1", mid: "#8fd0f2", horizon: "#ffe3ae", sun: "#fff3c4", fog: "rgba(255,227,174," },
    wind: 0, fuelBurn: 1, ringBonus: 120, timeBonus: 6,
  },
  {
    id: "storm-post",
    name: "Sortie 2 · Storm Post",
    brief: "A crosswind is up and the post is urgent. Rings pay double; fuel burns fast.",
    sky: { top: "#4a6f9e", mid: "#93b4cc", horizon: "#f4d9b8", sun: "#ffeecf", fog: "rgba(220,228,232," },
    wind: 9, fuelBurn: 1.45, ringBonus: 240, timeBonus: 10,
  },
  {
    id: "dusk-delivery",
    name: "Sortie 3 · Dusk Delivery",
    brief: "Last light. Follow the lit rings and the runway lamps home.",
    sky: { top: "#3a4a8f", mid: "#c96f9e", horizon: "#ffb36b", sun: "#ffd9a0", fog: "rgba(255,179,107," },
    wind: -5, fuelBurn: 1.15, ringBonus: 180, timeBonus: 8,
  },
];

export function freshSortie(index) {
  return {
    index, def: SORTIES[index % SORTIES.length],
    ring: 0, ringsHit: 0, ringsMissed: 0,
    score: 0, elapsed: 0, state: "ready", // ready | flying | done | failed
    message: "", messageUntil: 0,
    bestCombo: 0, combo: 0,
  };
}

export function currentTarget(sortie) {
  return sortie.ring < COURSE.length ? COURSE[sortie.ring] : null;
}

// Called every frame while flying. Returns an event string for sound/banner.
export function stepSortie(sortie, plane, dt, now) {
  if (sortie.state !== "flying") return null;
  sortie.elapsed += dt;
  const target = currentTarget(sortie);
  if (target) {
    const dx = plane.x - target.x, dy = plane.y - target.y, dz = plane.z - target.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < target.r) {
      sortie.ring += 1;
      sortie.ringsHit += 1;
      sortie.combo += 1;
      sortie.bestCombo = Math.max(sortie.bestCombo, sortie.combo);
      const centreBonus = Math.round((1 - dist / target.r) * 80);
      sortie.score += sortie.def.ringBonus + centreBonus + sortie.combo * 15;
      sortie.message = sortie.ring >= COURSE.length
        ? "ALL RINGS — LAND AT HOME FIELD"
        : `${target.label.toUpperCase()} ✓  +${sortie.def.ringBonus + centreBonus}`;
      sortie.messageUntil = now + 2.4;
      return "ring";
    }
    // Flew well past the ring without threading it: count it missed, move on.
    if (dz > target.r * 3.2 && sortie.ring < COURSE.length - 1) {
      sortie.ring += 1;
      sortie.ringsMissed += 1;
      sortie.combo = 0;
      sortie.message = `${target.label.toUpperCase()} MISSED`;
      sortie.messageUntil = now + 2.0;
      return "missed";
    }
    return null;
  }
  // Course complete: a gentle full-stop landing at home ends the sortie.
  if (plane.landed && plane.speed < 4 && plane.airborne === false) {
    const timeLeft = Math.max(0, 420 - sortie.elapsed);
    const hullBonus = Math.round((100 - plane.damage) * 4);
    const fuelBonus = Math.round(plane.fuel * 3);
    sortie.score += Math.round(timeLeft * sortie.def.timeBonus) + hullBonus + fuelBonus;
    sortie.state = "done";
    sortie.message = "DELIVERED ✓";
    return "delivered";
  }
  if (plane.crashed) { sortie.state = "failed"; return "crashed"; }
  if (plane.fuel <= 0 && plane.speed < 4 && !plane.airborne) {
    sortie.state = "failed";
    return "stranded";
  }
  return null;
}

export function gradeFor(sortie, plane) {
  if (sortie.state === "failed") return "The mail waits for another dawn.";
  const clean = sortie.ringsMissed === 0 && plane.damage === 0;
  if (clean && sortie.ringsHit === COURSE.length) return "★★★  Postmaster's own hand — flawless.";
  if (sortie.ringsHit >= COURSE.length - 1) return "★★☆  A fine, brave delivery.";
  if (sortie.ringsHit >= 6) return "★☆☆  Delivered, with stories to tell.";
  return "☆☆☆  Home safe. The rings will wait.";
}

export function debriefText(sortie, plane) {
  const mins = Math.floor(sortie.elapsed / 60);
  const secs = Math.floor(sortie.elapsed % 60).toString().padStart(2, "0");
  return [
    gradeFor(sortie, plane),
    ``,
    `Rings threaded   ${sortie.ringsHit} / ${COURSE.length}` +
      (sortie.ringsMissed ? `   (missed ${sortie.ringsMissed})` : ""),
    `Best combo       ×${sortie.bestCombo}`,
    `Time aloft       ${mins}:${secs}`,
    `Fuel remaining   ${Math.round(plane.fuel)}%`,
    `Airframe         ${Math.round(100 - plane.damage)}%`,
    ``,
    `SCORE  ${sortie.score.toLocaleString("en-US")}`,
  ].join("\n");
}
