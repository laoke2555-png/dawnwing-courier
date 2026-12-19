// Flight instruments: compass tape, altitude and speed tapes, fuel / hull /
// throttle bars, the route minimap and the objective card. Everything the
// pilot needs is lit, labelled and readable at a glance.

export function panel(ctx, x, y, w, h, pal, r = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = pal.panel;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function label(ctx, text, x, y, pal, size = 12, align = 'left', colour = null) {
  ctx.fillStyle = colour || 'rgba(230,240,255,0.72)';
  ctx.font = `600 ${size}px "Avenir Next", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, pal, size = 26, align = 'left', colour = null) {
  ctx.fillStyle = colour || pal.ink;
  ctx.font = `700 ${size}px "Avenir Next", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawCompass(ctx, view, pal, headingDeg) {
  const w = Math.min(520, view.w * 0.44), x = view.w / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 46, pal);
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, 38, 10);
  ctx.clip();
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const px = view.w / 2 - 34 + (d - (headingDeg - Math.round(headingDeg / 5) * 5)) * ((w - 96) / 150);
    if (deg % 45 === 0) {
      value(ctx, names[deg], px, y + 17, pal, 16, 'center', deg === 0 ? pal.accent : pal.ink);
      label(ctx, String(deg).padStart(3, '0'), px, y + 35, pal, 10, 'center');
    } else if (deg % 15 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(px - 1, y + 10, 2, 12);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(px - 0.75, y + 14, 1.5, 7);
    }
  }
  ctx.restore();
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.moveTo(view.w / 2 - 42, y + 2);
  ctx.lineTo(view.w / 2 - 26, y + 2);
  ctx.lineTo(view.w / 2 - 34, y + 13);
  ctx.closePath();
  ctx.fill();
  value(ctx, `${String(Math.round(headingDeg) % 360).padStart(3, '0')}°`, view.w / 2 + w / 2 - 44, y + 23, pal, 19, 'center', pal.accent);
}

function tape(ctx, x, y, h, pal, title, current, step, unit, colour) {
  panel(ctx, x, y, 92, h, pal);
  label(ctx, title, x + 46, y + 17, pal, 11, 'center');
  const midY = y + h / 2 + 8;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 28, 84, h - 62, 8);
  ctx.clip();
  const base = Math.round(current / step) * step;
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const py = midY - (v - current) / step * 34;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(x + 12, py - 1, 14, 2);
    label(ctx, String(v), x + 66, py, pal, 13, 'center');
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(x + 8, midY - 17, 76, 34, 8);
  ctx.fillStyle = colour;
  ctx.fill();
  value(ctx, String(Math.round(current)), x + 46, midY + 1, pal, 21, 'center', '#14263f');
  label(ctx, unit, x + 46, y + h - 15, pal, 11, 'center');
}

function bar(ctx, x, y, w, pal, title, frac, colour, text) {
  label(ctx, title, x, y, pal, 11);
  value(ctx, text, x + w, y, pal, 14, 'right', frac < 0.22 ? '#ff7a6b' : pal.ink);
  ctx.beginPath();
  ctx.roundRect(x, y + 11, w, 10, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x, y + 11, Math.max(10, w * Math.min(1, Math.max(0, frac))), 10, 5);
  ctx.fillStyle = frac < 0.22 ? '#ff7a6b' : colour;
  ctx.fill();
}

export function drawMinimap(ctx, view, pal, world, plane, nextIndex) {
  const w = 196, h = 238, x = 16, y = view.h - h - 16;
  panel(ctx, x, y, w, h, pal);
  label(ctx, 'ROUTE MAP', x + 14, y + 18, pal, 11);
  value(ctx, 'N ↑', x + w - 14, y + 18, pal, 13, 'right', pal.accent);
  const xs = world.rings.map((r) => r.x).concat([0, world.runway.x]);
  const zs = world.rings.map((r) => r.z).concat([-1500, world.runway.z]);
  const minX = Math.min(...xs) - 500, maxX = Math.max(...xs) + 500;
  const minZ = Math.min(...zs) - 300, maxZ = Math.max(...zs) + 500;
  const mx = (wx) => x + 14 + (wx - minX) / (maxX - minX) * (w - 28);
  const mz = (wz) => y + h - 16 - (wz - minZ) / (maxZ - minZ) * (h - 56);
  // Islands as soft blobs, clipped to the card.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 30, w - 6, h - 36, 10);
  ctx.clip();
  for (const isl of world.islands) {
    const px = mx(isl.x), py = mz(isl.z);
    if (px < x + 4 || px > x + w - 4 || py < y + 30 || py > y + h - 6) continue;
    ctx.beginPath();
    ctx.ellipse(px, py, Math.max(3, isl.r / (maxX - minX) * (w - 28)), Math.max(2.4, isl.r / (maxZ - minZ) * (h - 56)), 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(93,156,89,0.5)';
    ctx.fill();
  }
  // Route line through the rings to the strip.
  ctx.strokeStyle = 'rgba(255,180,84,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(mx(0), mz(-1500));
  for (const ring of world.rings) ctx.lineTo(mx(ring.x), mz(ring.z));
  ctx.lineTo(mx(world.runway.x), mz(world.runway.z));
  ctx.stroke();
  ctx.setLineDash([]);
  world.rings.forEach((ring, i) => {
    ctx.beginPath();
    ctx.arc(mx(ring.x), mz(ring.z), i === nextIndex ? 8 : 6, 0, Math.PI * 2);
    ctx.fillStyle = ring.passed ? '#37e08b' : ring.missed ? '#8b93a5' : i === nextIndex ? '#ffb454' : '#7fd4ff';
    ctx.fill();
    ctx.fillStyle = '#14263f';
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ring.passed ? '✓' : String(i + 1), mx(ring.x), mz(ring.z) + 0.5);
  });
  // Runway marker.
  ctx.save();
  ctx.translate(mx(world.runway.x), mz(world.runway.z));
  ctx.fillStyle = '#f4f1e6';
  ctx.fillRect(-3, -13, 6, 26);
  ctx.fillStyle = '#37e08b';
  ctx.fillRect(-5, 11, 10, 3.4);
  ctx.restore();
  label(ctx, 'HOME', mx(world.runway.x) + 12, mz(world.runway.z), pal, 9);
  // The aeroplane, rotated to heading.
  ctx.save();
  ctx.translate(mx(plane.x), mz(plane.z));
  ctx.rotate(plane.heading);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(8, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#f2762e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

export function drawHUD(ctx, view, pal, s) {
  drawCompass(ctx, view, pal, s.headingDeg);
  tape(ctx, 16, 86, 252, pal, 'SPEED', s.speedKt, 20, 'knots', '#7fd4ff');
  tape(ctx, view.w - 108, 86, 252, pal, 'ALTITUDE', s.altFt, 200, 'feet', '#ffb454');
  // Right-hand systems card under the altitude tape.
  const sx = view.w - 208, sy = 352;
  panel(ctx, sx, sy, 192, 158, pal);
  bar(ctx, sx + 16, sy + 24, 160, pal, 'FUEL', s.fuel / 100, '#ffb454', `${Math.round(s.fuel)}%`);
  bar(ctx, sx + 16, sy + 66, 160, pal, 'HULL', s.hull / 100, '#37e08b', `${Math.round(s.hull)}%`);
  bar(ctx, sx + 16, sy + 108, 160, pal, 'THROTTLE', s.throttle, '#7fd4ff', `${Math.round(s.throttle * 100)}%`);
  label(ctx, s.gearDown ? '⚙ GEAR DOWN' : '⚙ GEAR UP', sx + 16, sy + 142, pal, 12, 'left', s.gearDown ? '#37e08b' : 'rgba(230,240,255,0.6)');
  if (s.windKt > 1) label(ctx, `WIND ${Math.round(s.windKt)} kt`, sx + 176, sy + 142, pal, 12, 'right', '#ffd166');
  drawMinimap(ctx, view, pal, s.world, s.plane, s.nextIndex);
  // Objective and score card, bottom right.
  const ox = view.w - 332, oy = view.h - 118;
  panel(ctx, ox, oy, 316, 102, pal);
  label(ctx, 'OBJECTIVE', ox + 16, oy + 20, pal, 11);
  value(ctx, s.objective, ox + 16, oy + 46, pal, 19);
  label(ctx, s.objectiveSub, ox + 16, oy + 72, pal, 13);
  value(ctx, `★ ${s.score}`, ox + 300, oy + 24, pal, 21, 'right', pal.accent);
  label(ctx, `⏱ ${s.timeText} · BEST ${s.best || '—'}`, ox + 300, oy + 50, pal, 13, 'right');
  // Rings progress pips, top left under the speed tape.
  const px = 16, py = 352;
  panel(ctx, px, py, 196, 58, pal);
  label(ctx, 'COURIER RINGS', px + 14, py + 17, pal, 11);
  s.world.rings.forEach((ring, i) => {
    const cx = px + 22 + i * ((196 - 36) / Math.max(1, s.world.rings.length - 1 || 1));
    ctx.beginPath();
    ctx.arc(s.world.rings.length === 1 ? px + 98 : cx, py + 40, 8, 0, Math.PI * 2);
    ctx.fillStyle = ring.passed ? '#37e08b' : ring.missed ? '#8b93a5' : i === s.nextIndex ? '#ffb454' : 'rgba(127,212,255,0.5)';
    ctx.fill();
  });
  // Centre flight-path marker and target direction arrow.
  const cx = view.w / 2, cy = view.h * 0.47;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 16, cy);
  ctx.moveTo(cx + 16, cy); ctx.lineTo(cx + 30, cy);
  ctx.moveTo(cx, cy - 26); ctx.lineTo(cx, cy - 16);
  ctx.stroke();
  if (s.targetBearing !== null && Math.abs(s.targetBearing) > 0.12) {
    const dir = Math.sign(s.targetBearing);
    ctx.save();
    ctx.translate(cx + dir * 86, cy);
    ctx.rotate(dir * Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(13, 12);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.restore();
    label(ctx, s.targetDist, cx + dir * 86, cy + 34, pal, 13, 'center', pal.accent);
  }
  if (s.stall) {
    panel(ctx, cx - 130, view.h * 0.24, 260, 48, pal);
    value(ctx, '⚠ STALL — NOSE DOWN', cx, view.h * 0.24 + 25, pal, 19, 'center', '#ff7a6b');
  }
  if (s.message) {
    ctx.font = '700 30px "Avenir Next", system-ui, sans-serif';
    const wdt = ctx.measureText(s.message).width + 56;
    panel(ctx, cx - wdt / 2, view.h * 0.17, wdt, 56, pal, 28);
    value(ctx, s.message, cx, view.h * 0.17 + 29, pal, 30, 'center', pal.accent);
  }
  if (s.paused) {
    panel(ctx, cx - 170, view.h * 0.36, 340, 92, pal);
    value(ctx, 'PAUSED', cx, view.h * 0.36 + 32, pal, 30, 'center');
    label(ctx, 'P to resume · H for help · M for sound', cx, view.h * 0.36 + 64, pal, 14, 'center');
  }
}
