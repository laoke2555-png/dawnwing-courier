// Title, help and results screens, drawn over the living scene so the
// aeroplane and the archipelago are always in frame.

import { panel } from './hud.js';
import { MISSIONS } from './missions.js';

function text(ctx, str, x, y, size, colour, align = 'left', weight = 600) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px "Avenir Next", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function missionCardRects(view) {
  const w = Math.min(430, view.w * 0.42);
  return MISSIONS.map((_, i) => ({ x: 44, y: view.h * 0.4 + i * 92, w, h: 80 }));
}

export function drawTitle(ctx, view, pal, save, hover) {
  const grad = ctx.createLinearGradient(0, 0, view.w * 0.62, 0);
  grad.addColorStop(0, 'rgba(10,22,42,0.72)');
  grad.addColorStop(1, 'rgba(10,22,42,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, view.h);
  text(ctx, '✉  ISLAND MAIL · EST. 1937', 48, view.h * 0.1, 15, pal.accent, 'left', 700);
  text(ctx, 'DAWNWING', 44, view.h * 0.17, 76, '#fff6e6', 'left', 800);
  text(ctx, 'COURIER', 44, view.h * 0.255, 76, pal.accent, 'left', 800);
  text(ctx, 'Thread the courier rings over a painted archipelago,', 48, view.h * 0.325, 19, 'rgba(255,246,230,0.92)');
  text(ctx, 'mind the fuel gauge, and grease the landing at home.', 48, view.h * 0.36, 19, 'rgba(255,246,230,0.92)');
  const rects = missionCardRects(view);
  MISSIONS.forEach((mission, i) => {
    const r = rects[i];
    const locked = i > save.unlocked;
    ctx.save();
    if (hover === i && !locked) {
      ctx.shadowColor = 'rgba(255,180,84,0.65)';
      ctx.shadowBlur = 22;
    }
    panel(ctx, r.x, r.y, r.w, r.h, pal, 16);
    ctx.restore();
    if (hover === i && !locked) {
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 16);
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    text(ctx, locked ? `🔒 ${mission.name}` : mission.name, r.x + 20, r.y + 24, 21, locked ? 'rgba(220,230,245,0.55)' : '#fff6e6', 'left', 700);
    const best = save.best[mission.id];
    text(ctx, best ? `BEST ★ ${best}` : `${mission.rings} rings · par ${mission.par}s`, r.x + r.w - 18, r.y + 24, 14, pal.accent, 'right', 700);
    // Wrap the blurb by hand into two short lines.
    const words = mission.blurb.split(' ');
    let line = '', lines = [];
    for (const word of words) {
      if ((line + ' ' + word).length > 52) { lines.push(line); line = word; } else line = line ? line + ' ' + word : word;
    }
    lines.push(line);
    lines.slice(0, 2).forEach((ln, k) =>
      text(ctx, ln, r.x + 20, r.y + 50 + k * 18, 14.5, 'rgba(230,240,255,0.78)'));
  });
  const cy = view.h - 64;
  panel(ctx, 44, cy - 26, Math.min(790, view.w - 88), 52, pal, 26);
  text(ctx, '🕹  WASD / arrows fly · mouse steers · R/F throttle · wheel trims · G gear · Space boost · P pause',
    68, cy + 1, 14.5, 'rgba(255,246,230,0.95)');
  text(ctx, 'Click a sortie, or press 1–3', view.w - 44, view.h * 0.1, 15, 'rgba(255,246,230,0.85)', 'right', 700);
}

export function drawHelp(ctx, view, pal) {
  const w = Math.min(620, view.w - 80), h = 430;
  const x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, pal, 20);
  text(ctx, 'HOW TO FLY THE MAIL', x + 34, y + 42, 26, '#fff6e6', 'left', 800);
  const rows = [
    ['← →  or  A D', 'Bank left / right — the aeroplane turns as she banks'],
    ['↑ ↓  or  W S', 'Climb / descend (mind the stall below 58 knots)'],
    ['Mouse', 'Move to steer toward the pointer; wheel trims throttle'],
    ['R / F  or  Shift / Ctrl', 'Throttle up / down — watch the fuel gauge'],
    ['Space', 'Boost: extra power, extra thirst'],
    ['G', 'Landing gear — down before touchdown, or it hurts'],
    ['P · M · H', 'Pause · mute · this help'],
    ['Goal', 'Fly through every numbered ring in order, then land'],
    ['', 'on the home strip: slow, level, centred, gear down.'],
    ['Scoring', 'Rings, speed, fuel left and a greased landing all pay.'],
  ];
  rows.forEach(([key, desc], i) => {
    text(ctx, key, x + 34, y + 92 + i * 33, 16, pal.accent, 'left', 700);
    text(ctx, desc, x + 238, y + 92 + i * 33, 16, 'rgba(240,246,255,0.92)');
  });
  text(ctx, 'Press H or click to close', x + w / 2, y + h - 28, 14, 'rgba(230,240,255,0.7)', 'center');
}

export function drawResult(ctx, view, pal, result, hover) {
  const w = Math.min(560, view.w - 80), h = 452;
  const x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, pal, 22);
  text(ctx, result.headline, x + w / 2, y + 52, 36, result.good ? '#37e08b' : '#ff7a6b', 'center', 800);
  text(ctx, result.subline, x + w / 2, y + 92, 17, 'rgba(240,246,255,0.9)', 'center');
  // Stars.
  for (let i = 0; i < 3; i++) {
    text(ctx, i < result.stars ? '★' : '☆', x + w / 2 + (i - 1) * 58, y + 140, 46,
      i < result.stars ? pal.accent : 'rgba(255,255,255,0.3)', 'center', 800);
  }
  result.rows.forEach(([k, v], i) => {
    const ry = y + 192 + i * 34;
    text(ctx, k, x + 56, ry, 16.5, 'rgba(230,240,255,0.78)');
    text(ctx, v, x + w - 56, ry, 16.5, '#fff6e6', 'right', 700);
    if (i < result.rows.length - 1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.moveTo(x + 56, ry + 17);
      ctx.lineTo(x + w - 56, ry + 17);
      ctx.stroke();
    }
  });
  const buttons = resultButtons(view);
  buttons.forEach((b, i) => {
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 14);
    ctx.fillStyle = hover === i ? pal.accent : 'rgba(255,255,255,0.14)';
    ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 17, hover === i ? '#14263f' : '#fff6e6', 'center', 700);
  });
}

export function resultButtons(view) {
  const w = Math.min(560, view.w - 80), h = 452;
  const x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  return [
    { x: x + 44, y: y + h - 76, w: (w - 104) / 2, h: 52, label: '↻  Fly again' },
    { x: x + w / 2 + 8, y: y + h - 76, w: (w - 104) / 2, h: 52, label: '✉  Sorties' },
  ];
}
