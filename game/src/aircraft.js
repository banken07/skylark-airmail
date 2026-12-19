// aircraft.js — flight model for the Skylark, a forgiving little mail plane.
// Energy is honest: climbing bleeds speed, diving buys it back, flaps trade
// speed for lift, and a hard arrival bends the airframe.

import { terrainHeight, isOverRunway } from "./world.js";

export const LIMITS = {
  stallSpeed: 34,      // knots-ish units shown on the HUD
  cruiseSpeed: 118,
  maxSpeed: 205,
  ceiling: 2400,
  tank: 100,
};

export function freshAircraft() {
  return {
    x: 0, y: 14, z: -380,          // lined up on the Home Field runway
    heading: 0, pitch: 0, bank: 0, // radians; heading 0 = north (+z)
    speed: 0, throttle: 0, vy: 0,
    fuel: LIMITS.tank, damage: 0,
    flaps: false, gear: true, brakes: false,
    airborne: false, crashed: false, landed: false,
    propPhase: 0, gForce: 1,
  };
}

// input: {throttleDelta, bank, pitch, brake} each roughly -1..1
export function stepAircraft(a, input, dt, weather) {
  if (a.crashed) return "crashed";
  const wind = weather?.wind ?? 0;

  a.throttle = clamp(a.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (a.fuel <= 0) a.throttle = 0;
  a.fuel = Math.max(0, a.fuel - dt * (0.35 + a.throttle * 1.5) * (weather?.fuelBurn ?? 1));

  // Bank and pitch ease toward the pilot's ask; authority grows with speed.
  const authority = clamp(a.speed / 70, 0.25, 1.15);
  const wantBank = input.bank * 1.05 * authority;
  a.bank += (wantBank - a.bank) * Math.min(1, dt * 3.2);
  const wantPitch = input.pitch * 0.42 * authority;
  a.pitch += (wantPitch - a.pitch) * Math.min(1, dt * 2.6);

  // Turn rate comes from bank, like a real wing.
  if (a.airborne) a.heading += Math.tan(a.bank) * dt * 0.62 * clamp(90 / Math.max(40, a.speed), 0.55, 1.5);
  else a.heading += input.bank * dt * 0.35 * clamp(a.speed / 30, 0, 1);

  // Energy: thrust - drag - gravity along the flight path.
  const flapDrag = a.flaps ? 9 : 0;
  const gearDrag = a.gear ? 5 : 0;
  const thrust = a.throttle * 62;
  const drag = 0.0016 * a.speed * a.speed + flapDrag + gearDrag + Math.abs(a.bank) * 7;
  const gravityAlongPath = Math.sin(a.pitch) * 46;
  a.speed += (thrust - drag - gravityAlongPath) * dt;
  if (a.brakes && !a.airborne) a.speed -= 55 * dt;
  a.speed = clamp(a.speed, 0, LIMITS.maxSpeed);

  const liftSpeed = a.flaps ? LIMITS.stallSpeed - 9 : LIMITS.stallSpeed;
  const flying = a.speed > liftSpeed;
  const climb = Math.sin(a.pitch) * a.speed * 0.62;
  const sink = flying ? 0 : (liftSpeed - a.speed) * 0.55;
  a.vy = a.airborne || flying ? climb - sink - 2.2 : 0;

  const vx = Math.sin(a.heading) * a.speed + wind;
  const vz = Math.cos(a.heading) * a.speed;
  a.x += vx * dt;
  a.z += vz * dt;
  a.y += a.vy * dt;
  a.y = Math.min(a.y, LIMITS.ceiling);
  a.propPhase += dt * (6 + a.throttle * 46);
  a.gForce = 1 + Math.abs(Math.tan(a.bank)) * 0.85;

  const ground = Math.max(terrainHeight(a.x, a.z), 0) + 7;
  if (a.y <= ground) {
    const onRunway = isOverRunway(a.x, a.z);
    const hard = a.vy < -26 || Math.abs(a.bank) > 0.5;
    const rough = !onRunway && a.speed > 55;
    if (a.airborne && (hard || rough || (!a.gear && a.speed > 40))) {
      a.damage = Math.min(100, a.damage + (hard ? 55 : 30));
      if (a.damage >= 100 || a.vy < -44) { a.crashed = true; a.y = ground; return "crashed"; }
    }
    a.y = ground;
    a.vy = 0;
    if (a.airborne && onRunway && a.speed < 95) a.landed = true;
    a.airborne = false;
    if (!onRunway) a.speed = Math.max(0, a.speed - 26 * dt); // grass drag
    if (a.speed < 2) a.speed = 0;
  } else if (a.y > ground + 4 && flying) {
    a.airborne = true;
    a.landed = false;
  }
  if (a.damage >= 100) { a.crashed = true; return "crashed"; }
  return a.airborne ? "flying" : "ground";
}

export function headingDegrees(a) {
  const deg = ((a.heading * 180 / Math.PI) % 360 + 360) % 360;
  return Math.round(deg);
}

export function compassPoint(deg) {
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(deg / 45) % 8];
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
