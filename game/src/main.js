// Dawnwing Courier — fly the island mail through numbered courier rings,
// manage throttle, fuel and hull, then land on the home strip. Keyboard and
// mouse, three sorties of rising difficulty, local best scores.

import { MISSIONS, PALETTES } from './missions.js';
import { buildWorld, terrainHeight } from './world.js';
import { drawSky, drawSea, drawIslands, drawRunway, drawRings, drawClouds, drawAircraft, makeCamera } from './art.js';
import { drawHUD } from './hud.js';
import { drawTitle, drawHelp, drawResult, missionCardRects, resultButtons } from './screens.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sound = new SoundBank();
const view = { w: 1280, h: 720 };
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function resize() {
  const dpr = Math.min(1.6, window.devicePixelRatio || 1);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const save = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem('dawnwing-save') || '{}');
    return { unlocked: raw.unlocked ?? 0, best: raw.best || {} };
  } catch { return { unlocked: 0, best: {} }; }
})();
function persist() {
  try { localStorage.setItem('dawnwing-save', JSON.stringify(save)); } catch { /* private mode */ }
}

const game = {
  phase: 'title', // title | flying | rollout | result
  missionIndex: 0,
  mission: MISSIONS[0],
  world: null,
  plane: { x: 0, y: 210, z: -1250, heading: 0.12 },
  bank: 0, pitch: 0, vy: 0,
  speedKt: 112, throttle: 0.68, fuel: 100, hull: 100,
  gear: 0, gearTarget: 0,
  nextIndex: 0, score: 0, combo: 0, time: 0,
  message: '', messageUntil: 0,
  paused: false, help: false, hover: -1,
  result: null, landing: null,
  trail: [], t: 0, stallBeep: 0,
};
const keys = new Set();
const mouse = { x: view.w / 2, y: view.h / 2, active: false, at: -9 };

function resetSortie(index) {
  game.missionIndex = index;
  game.mission = MISSIONS[index];
  game.world = buildWorld(game.mission);
  const s = game.world.start;
  game.plane = { x: s.x, y: s.y, z: s.z, heading: s.heading };
  game.bank = 0; game.pitch = 0; game.vy = 0;
  game.speedKt = 104; game.throttle = 0.66;
  game.fuel = game.mission.fuel; game.hull = 100;
  game.gear = 0; game.gearTarget = 0;
  game.nextIndex = 0; game.score = 0; game.combo = 0; game.time = 0;
  game.message = ''; game.paused = false; game.help = false;
  game.result = null; game.landing = null; game.trail = [];
}

function startSortie(index) {
  if (index > save.unlocked) return;
  resetSortie(index);
  game.phase = 'flying';
  say(`Ring 1 of ${game.mission.rings} — follow the gold beacon`, 3.2);
  statusEl.textContent = `${game.mission.name} started. Fly through ring 1.`;
}

function say(text, seconds = 2.2) {
  game.message = text;
  game.messageUntil = game.t + seconds;
}

function ringNormal(i) {
  const prev = i === 0 ? { x: 0, z: -1500 } : game.world.rings[i - 1];
  const next = i === game.world.rings.length - 1 ? game.world.runway : game.world.rings[i + 1];
  let nx = next.x - prev.x, nz = next.z - prev.z;
  const len = Math.hypot(nx, nz) || 1;
  return { x: nx / len, z: nz / len };
}

function targetInfo() {
  const world = game.world;
  const target = game.nextIndex < world.rings.length
    ? world.rings[game.nextIndex]
    : { x: world.runway.x, y: world.runway.elev + 30, z: world.runway.z - world.runway.length / 2 };
  const dx = target.x - game.plane.x, dz = target.z - game.plane.z;
  const dist = Math.hypot(dx, dz);
  let bearing = Math.atan2(dx, dz) - game.plane.heading;
  while (bearing > Math.PI) bearing -= Math.PI * 2;
  while (bearing < -Math.PI) bearing += Math.PI * 2;
  return { target, dist, bearing };
}

function finishSortie(good, headline, subline, landingBonus = 0) {
  const ringsDone = game.world.rings.filter((r) => r.passed).length;
  const timeBonus = good ? Math.max(0, Math.round((game.mission.par - game.time) * 2)) : 0;
  const fuelBonus = good ? Math.round(game.fuel * 2) : 0;
  const hullBonus = good ? Math.round(game.hull) : 0;
  const total = game.score + landingBonus + timeBonus + fuelBonus + hullBonus;
  const stars = !good ? 0 : total >= 1500 + game.mission.rings * 90 ? 3 : total >= 950 + game.mission.rings * 70 ? 2 : 1;
  game.result = {
    good, headline, subline, stars,
    rows: [
      [`Courier rings  ${ringsDone}/${game.mission.rings}`, `★ ${game.score}`],
      ['Landing', landingBonus ? `★ ${landingBonus}` : '—'],
      ['Time bonus', timeBonus ? `★ ${timeBonus}` : '—'],
      ['Fuel & hull kept', good ? `★ ${fuelBonus + hullBonus}` : '—'],
      ['TOTAL', `★ ${total}`],
    ],
  };
  game.phase = 'result';
  game.hover = -1;
  sound.fanfare(good);
  if (good) {
    const id = game.mission.id;
    if (!save.best[id] || total > save.best[id]) save.best[id] = total;
    save.unlocked = Math.max(save.unlocked, Math.min(MISSIONS.length - 1, game.missionIndex + 1));
    persist();
  }
  statusEl.textContent = `${headline}. ${subline} Score ${total}.`;
}

function touchdown(ground) {
  const rw = game.world.runway;
  const across = Math.abs(game.plane.x - rw.x);
  const along = Math.abs(game.plane.z - rw.z);
  const onStrip = across < rw.width / 2 + 8 && along < rw.length / 2 + 20;
  const descent = -game.vy;
  if (!onStrip) {
    const where = ground <= 1 ? 'You ditched in the sea. The mail is soggy.' : 'You clipped an island hillside.';
    finishSortie(false, '✕  DOWN IN THE DRINK', where);
    sound.thud(true);
    return;
  }
  if (game.gearTarget < 1) {
    finishSortie(false, '✕  BELLY LANDING', 'The gear was still up. She will need a new belly pan.');
    sound.thud(true);
    return;
  }
  if (descent > 11 || game.speedKt > 132) {
    finishSortie(false, '✕  HEAVY ARRIVAL', `Touchdown at ${Math.round(game.speedKt)} knots, sinking ${descent.toFixed(0)} m/s. Too much.`);
    sound.thud(true);
    return;
  }
  const centre = 1 - across / (rw.width / 2 + 8);
  const gentle = 1 - Math.min(1, descent / 9);
  const slow = 1 - Math.max(0, game.speedKt - 72) / 55;
  const quality = Math.max(0, centre * 0.35 + gentle * 0.4 + slow * 0.25);
  game.landing = { quality, descent, speed: game.speedKt };
  game.phase = 'rollout';
  game.plane.y = rw.elev + 1.2;
  game.vy = 0;
  sound.thud(descent > 6);
  say(descent < 2.5 && centre > 0.7 ? '✦ Greased it!' : 'Touchdown — roll her out', 2.6);
}

function step(dt) {
  game.t += dt;
  if (game.phase === 'title') {
    // A gentle holding pattern behind the title cards.
    game.plane.heading = 0.12 + Math.sin(game.t * 0.07) * 0.1;
    game.bank = Math.sin(game.t * 0.07 + 0.6) * 0.14;
    game.plane.x = Math.sin(game.t * 0.05) * 60;
    game.plane.y = 215 + Math.sin(game.t * 0.4) * 6;
    game.plane.z = -1180 + Math.sin(game.t * 0.03) * 40;
    return;
  }
  if (game.phase !== 'flying' && game.phase !== 'rollout') return;
  if (game.paused || game.help) return;
  game.time += dt;
  const p = game.plane;
  const boost = keys.has(' ') && game.fuel > 0;
  // Throttle.
  if (keys.has('r') || keys.has('shift')) game.throttle += dt * 0.55;
  if (keys.has('f') || keys.has('control')) game.throttle -= dt * 0.55;
  game.throttle = Math.min(1, Math.max(0, game.throttle));
  // Steering: keys first, mouse position otherwise.
  let bankTarget = 0, pitchTarget = 0;
  if (keys.has('arrowleft') || keys.has('a')) bankTarget -= 0.85;
  if (keys.has('arrowright') || keys.has('d')) bankTarget += 0.85;
  if (keys.has('arrowup') || keys.has('w')) pitchTarget += 0.8;
  if (keys.has('arrowdown') || keys.has('s')) pitchTarget -= 0.8;
  if (!bankTarget && !pitchTarget && mouse.active && game.t - mouse.at < 6) {
    bankTarget = Math.max(-0.9, Math.min(0.9, (mouse.x / view.w - 0.5) * 2.4));
    pitchTarget = Math.max(-0.85, Math.min(0.85, (0.46 - mouse.y / view.h) * 2.4));
  }
  game.bank += (bankTarget - game.bank) * Math.min(1, dt * 3.4);
  game.pitch += (pitchTarget - game.pitch) * Math.min(1, dt * 2.8);
  // Speed, stall and vertical motion.
  const targetSpeed = 34 + game.throttle * 128 + (boost ? 26 : 0) - Math.max(0, game.pitch) * 22;
  game.speedKt += (targetSpeed - game.speedKt) * Math.min(1, dt * (targetSpeed > game.speedKt ? 0.32 : 0.55));
  const stall = game.speedKt < 58 && game.phase === 'flying';
  const targetVy = game.pitch * 17 * Math.min(1.25, game.speedKt / 105) - (stall ? (58 - game.speedKt) * 0.42 : 0);
  game.vy += (targetVy - game.vy) * Math.min(1, dt * 2.2);
  if (stall && game.t - game.stallBeep > 0.85) { sound.stall(); game.stallBeep = game.t; }
  // Turn, wind and travel.
  if (game.phase === 'flying') {
    p.heading += Math.sin(game.bank) * 0.62 * (95 / Math.max(55, game.speedKt)) * dt;
  } else {
    p.heading += (0 - p.heading) * Math.min(1, dt * 1.4);
    game.bank *= 1 - Math.min(1, dt * 3);
    game.speedKt = Math.max(0, game.speedKt - dt * (7 + game.speedKt * 0.14));
    game.throttle = Math.max(0, game.throttle - dt * 0.8);
    if (game.speedKt < 7) {
      const q = game.landing ? game.landing.quality : 0.5;
      const bonus = Math.round(150 + q * 450);
      const ringsDone = game.world.rings.filter((r) => r.passed).length;
      const all = ringsDone === game.world.rings.length;
      finishSortie(true,
        q > 0.78 ? '✦  A GREASER!' : q > 0.5 ? '✓  MAIL DELIVERED' : '✓  DOWN IN ONE PIECE',
        all ? `Every ring threaded, home in ${formatTime(game.time)}.` : `${ringsDone} of ${game.world.rings.length} rings — the rest can wait for tomorrow.`,
        bonus);
      return;
    }
  }
  const speedMs = game.speedKt * 0.514;
  const gust = game.mission.wind * Math.sin(game.t * 0.55) + game.mission.wind * 0.4 * Math.sin(game.t * 1.7);
  p.x += (Math.sin(p.heading) * speedMs + gust * 0.514) * dt;
  p.z += Math.cos(p.heading) * speedMs * dt;
  if (game.phase === 'flying') p.y += game.vy * dt;
  p.y = Math.min(p.y, 720);
  // Fuel and gear.
  if (game.phase === 'flying') {
    game.fuel = Math.max(0, game.fuel - dt * (0.1 + game.throttle * 0.42 + (boost ? 0.85 : 0)));
    if (game.fuel <= 0) game.throttle = Math.min(game.throttle, 0.12);
  }
  game.gear += Math.sign(game.gearTarget - game.gear) * Math.min(Math.abs(game.gearTarget - game.gear), dt * 0.8);
  // Contrail puffs from the wingtips.
  if (game.phase === 'flying' && game.speedKt > 78) {
    const rx = Math.cos(p.heading), rz = -Math.sin(p.heading);
    for (const dir of [-1, 1]) {
      game.trail.push({ x: p.x + rx * dir * 5.4, y: p.y, z: p.z + rz * dir * 5.4, age: 0 });
    }
  }
  for (const puff of game.trail) puff.age += dt;
  game.trail = game.trail.filter((puff) => puff.age < 1.5).slice(-140);
  // Rings.
  if (game.nextIndex < game.world.rings.length && game.phase === 'flying') {
    const ring = game.world.rings[game.nextIndex];
    const n = ringNormal(game.nextIndex);
    const along = (p.x - ring.x) * n.x + (p.z - ring.z) * n.z;
    const radial = Math.hypot(p.x - ring.x - n.x * along, p.y - ring.y, p.z - ring.z - n.z * along);
    if (Math.abs(along) < speedMs * dt + 2 && radial < ring.r) {
      ring.passed = true;
      game.combo += 1;
      const points = 150 + (game.combo - 1) * 25 + Math.round(Math.max(0, 1 - radial / ring.r) * 50);
      game.score += points;
      game.nextIndex += 1;
      sound.ring(game.combo);
      say(game.nextIndex >= game.world.rings.length
        ? '✉ All rings! Gear down (G) and land at HOME'
        : `✦ Ring ${game.nextIndex} clean through · +${points}`, 2.4);
      statusEl.textContent = `Ring ${game.nextIndex} of ${game.world.rings.length} done.`;
    } else if (along > 520) {
      ring.missed = true;
      game.combo = 0;
      game.nextIndex += 1;
      say(`Ring ${game.nextIndex} missed — press on, pilot`, 2.4);
    }
  }
  // Ground contact.
  if (game.phase === 'flying') {
    const ground = terrainHeight(game.world, p.x, p.z);
    if (p.y <= ground + 1.4) touchdown(ground);
  }
  sound.engine(game.throttle, game.speedKt, game.phase === 'flying' || game.phase === 'rollout');
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function render() {
  const pal = PALETTES[game.mission.time];
  const night = game.mission.time === 'night';
  const p = game.plane;
  const cam = makeCamera(view);
  const back = game.phase === 'title' ? 58 : 47;
  cam.x = p.x - Math.sin(p.heading) * back;
  cam.z = p.z - Math.cos(p.heading) * back;
  cam.y = p.y + 8;
  cam.heading = p.heading;
  cam.roll = -game.bank * 0.36;
  cam.pitchPx = -game.vy * 3.2;
  drawSky(ctx, view, pal, game.mission, game.t);
  drawSea(ctx, view, cam, pal, game.t);
  drawIslands(ctx, cam, pal, game.world, game.t, night);
  drawRunway(ctx, cam, pal, game.world, game.t, night);
  drawRings(ctx, cam, pal, game.world, game.nextIndex, game.t, night);
  drawClouds(ctx, cam, pal, game.world);
  // Ground shadow.
  const ground = terrainHeight(game.world, p.x, p.z);
  const shadow = cam.project(p.x, ground + 0.6, p.z);
  if (shadow && p.y - ground < 420) {
    const r = Math.max(8, 300 * shadow.scale);
    ctx.beginPath();
    ctx.ellipse(shadow.x, shadow.y, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(8,20,38,${Math.max(0.05, 0.34 - (p.y - ground) / 1300)})`;
    ctx.fill();
  }
  // Contrails.
  for (const puff of game.trail) {
    const q = cam.project(puff.x, puff.y, puff.z);
    if (!q) continue;
    ctx.beginPath();
    ctx.arc(q.x, q.y, Math.max(1.5, (3 + puff.age * 9) * q.scale * 2), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,250,240,${0.34 * (1 - puff.age / 1.5)})`;
    ctx.fill();
  }
  const planeScreen = cam.project(p.x, p.y, p.z);
  const px = game.phase === 'title' ? view.w * 0.67 : planeScreen.x;
  const py = game.phase === 'title' ? view.h * 0.56 : planeScreen.y;
  drawAircraft(ctx, px, py, Math.min(360, view.w * 0.27), game.bank * 0.92, game.pitch * 0.5, game.gear, game.t, night);
  if (game.phase === 'title') {
    drawTitle(ctx, view, pal, save, game.hover);
  } else {
    const info = targetInfo();
    const landing = game.nextIndex >= game.world.rings.length;
    drawHUD(ctx, view, pal, {
      headingDeg: ((p.heading * 180 / Math.PI) % 360 + 360) % 360,
      speedKt: game.speedKt,
      altFt: Math.max(0, p.y * 3.281),
      fuel: game.fuel, hull: game.hull, throttle: game.throttle,
      gearDown: game.gearTarget === 1,
      windKt: game.mission.wind,
      world: game.world, plane: p, nextIndex: game.nextIndex,
      objective: game.phase === 'rollout' ? 'Roll out & stop' : landing ? 'Land at HOME' : `Ring ${game.nextIndex + 1} of ${game.world.rings.length}`,
      objectiveSub: landing
        ? `${(info.dist / 1000).toFixed(1)} km · gear ${game.gearTarget ? 'down ✓' : 'UP — press G'}`
        : `${(info.dist / 1000).toFixed(1)} km ahead · follow the gold beacon`,
      score: game.score,
      timeText: formatTime(game.time),
      best: save.best[game.mission.id] || null,
      targetBearing: info.bearing,
      targetDist: `${(info.dist / 1000).toFixed(1)} km`,
      stall: game.speedKt < 58 && game.phase === 'flying',
      message: game.t < game.messageUntil ? game.message : '',
      paused: game.paused,
    });
    if (game.phase === 'result' && game.result) drawResult(ctx, view, pal, game.result, game.hover);
  }
  if (game.help) drawHelp(ctx, view, pal);
}

// Deterministic screenshot states (?shot=flight|title|night|landing): the
// same game, posed mid-sortie so the cover shots show real gameplay.
function poseShot(name) {
  if (name === 'title') { resetSortie(0); game.phase = 'title'; game.t = 12; return; }
  if (name === 'night') {
    resetSortie(2);
    game.phase = 'flying';
    game.world.rings.slice(0, 4).forEach((r) => { r.passed = true; });
    game.nextIndex = 4;
    const ring = game.world.rings[4];
    game.plane = { x: ring.x - 215, y: ring.y + 22, z: ring.z - 590, heading: Math.atan2(215, 590) - 0.27 };
    game.bank = -0.22; game.speedKt = 121; game.throttle = 0.74;
    game.fuel = 57; game.score = 825; game.time = 96; game.t = 30;
    say('✦ Ring 4 clean through · +200', 99);
    return;
  }
  if (name === 'landing') {
    resetSortie(0);
    game.phase = 'flying';
    game.world.rings.forEach((r) => { r.passed = true; });
    game.nextIndex = game.world.rings.length;
    const rw = game.world.runway;
    game.plane = { x: rw.x + 245, y: rw.elev + 98, z: rw.z - rw.length / 2 - 640, heading: -0.04 };
    game.bank = 0.1; game.pitch = -0.32; game.vy = -3.4;
    game.speedKt = 84; game.throttle = 0.34; game.fuel = 41;
    game.gear = 1; game.gearTarget = 1;
    game.score = 1075; game.time = 141; game.t = 44;
    say('Gear down · runway 36 ahead', 99);
    return;
  }
  // flight (the cover): banking toward ring 3 at dawn.
  resetSortie(0);
  game.phase = 'flying';
  game.world.rings.slice(0, 2).forEach((r) => { r.passed = true; });
  game.nextIndex = 2;
  const ring = game.world.rings[2];
  game.plane = { x: ring.x + 265, y: ring.y + 58, z: ring.z - 640, heading: Math.atan2(-265, 640) + 0.27 };
  game.bank = -0.24; game.pitch = 0.12; game.vy = 2.1;
  game.speedKt = 118; game.throttle = 0.72; game.fuel = 76;
  game.score = 450; game.time = 64; game.t = 21;
  say('✦ Ring 2 clean through · +175', 99);
}

resetSortie(0);
game.phase = 'title';
if (shot) poseShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) step(dt);
  else game.t += dt * 0.25; // posed shots still breathe (prop, lights, sea)
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  sound.unlock();
  keys.add(key);
  if (key === 'm') { sound.muted = !sound.muted; say(sound.muted ? 'Sound off' : 'Sound on', 1.4); }
  if (key === 'h') game.help = !game.help;
  if (key === 'p' && (game.phase === 'flying' || game.phase === 'rollout')) game.paused = !game.paused;
  if (key === 'g' && game.phase === 'flying') {
    game.gearTarget = game.gearTarget ? 0 : 1;
    sound.gear();
    say(game.gearTarget ? '⚙ Gear down' : '⚙ Gear up', 1.6);
  }
  if (game.phase === 'title' && ['1', '2', '3'].includes(key)) startSortie(Number(key) - 1);
  if (game.phase === 'result' && key === 'enter') startSortie(game.missionIndex);
  if (key === 'escape') { game.help = false; if (game.phase !== 'title') { resetSortie(0); game.phase = 'title'; } }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  mouse.active = true; mouse.at = game.t;
  game.hover = -1;
  if (game.phase === 'title') {
    missionCardRects(view).forEach((r, i) => {
      if (e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h) game.hover = i;
    });
  } else if (game.phase === 'result') {
    resultButtons(view).forEach((b, i) => {
      if (e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h) game.hover = i;
    });
  }
});
canvas.addEventListener('click', (e) => {
  sound.unlock();
  if (game.help) { game.help = false; return; }
  if (game.phase === 'title') {
    missionCardRects(view).forEach((r, i) => {
      if (e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h) startSortie(i);
    });
  } else if (game.phase === 'result') {
    resultButtons(view).forEach((b, i) => {
      if (e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h) {
        if (i === 0) startSortie(game.missionIndex);
        else { resetSortie(0); game.phase = 'title'; }
      }
    });
  }
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  sound.unlock();
  game.throttle = Math.min(1, Math.max(0, game.throttle - Math.sign(e.deltaY) * 0.06));
}, { passive: false });
