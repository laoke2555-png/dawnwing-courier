// Painters: a small perspective projector plus everything drawn through it —
// sky, sea, islands, courier rings, the runway, clouds and the aeroplane
// herself. One painted style throughout: flat colour, warm light, soft shade.

export function makeCamera(view) {
  return {
    x: 0, y: 200, z: -1550, heading: 0, roll: 0, pitchPx: 0,
    focal: view.h * 1.12, w: view.w, h: view.h,
    project(px, py, pz) {
      const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
      const rx = Math.cos(this.heading), rz = -Math.sin(this.heading);
      const dx = px - this.x, dy = py - this.y, dz = pz - this.z;
      const cz = dx * fx + dz * fz;
      if (cz < 6) return null;
      const cx = dx * rx + dz * rz;
      let sx = this.w / 2 + (cx / cz) * this.focal;
      let sy = this.h * 0.47 - (dy / cz) * this.focal + this.pitchPx;
      if (this.roll) {
        const ox = sx - this.w / 2, oy = sy - this.h / 2;
        const c = Math.cos(this.roll), s = Math.sin(this.roll);
        sx = this.w / 2 + ox * c - oy * s;
        sy = this.h / 2 + ox * s + oy * c;
      }
      return { x: sx, y: sy, depth: cz, scale: this.focal / cz };
    },
  };
}

function poly(ctx, pts, fill) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function circlePts(cam, cx, cy, cz, r, n = 30) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p = cam.project(cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r);
    if (p) pts.push(p);
  }
  return pts;
}

export function drawSky(ctx, view, pal, mission, t) {
  const g = ctx.createLinearGradient(0, 0, 0, view.h * 0.72);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.55, pal.skyMid);
  g.addColorStop(1, pal.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
  if (mission.time === 'night') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 170; i++) {
      const x = ((i * 733) % 1280) / 1280 * view.w;
      const y = ((i * 389) % 430) / 720 * view.h;
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
      ctx.globalAlpha = 0.35 + tw * 0.6;
      ctx.fillRect(x, y, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
  }
  // Sun (or moon) low over the route, with a warm halo.
  const sx = view.w * 0.68, sy = view.h * (mission.time === 'night' ? 0.16 : 0.34);
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, view.h * 0.42);
  halo.addColorStop(0, mission.time === 'night' ? 'rgba(220,232,255,0.5)' : 'rgba(255,205,130,0.75)');
  halo.addColorStop(1, 'rgba(255,205,130,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.beginPath();
  ctx.arc(sx, sy, mission.time === 'night' ? 26 : 34, 0, Math.PI * 2);
  ctx.fillStyle = pal.sun;
  ctx.fill();
  if (mission.time === 'night') {
    ctx.beginPath();
    ctx.arc(sx - 12, sy - 6, 22, 0, Math.PI * 2);
    ctx.fillStyle = pal.skyTop;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export function drawSea(ctx, view, cam, pal, t) {
  const fx = Math.sin(cam.heading), fz = Math.cos(cam.heading);
  const rx = Math.cos(cam.heading), rz = -Math.sin(cam.heading);
  const far = 9500, side = 9500;
  const left = cam.project(cam.x + fx * far - rx * side, 0, cam.z + fz * far - rz * side);
  const right = cam.project(cam.x + fx * far + rx * side, 0, cam.z + fz * far + rz * side);
  if (!left || !right) return;
  const g = ctx.createLinearGradient(0, Math.min(left.y, right.y), 0, view.h);
  g.addColorStop(0, pal.sea);
  g.addColorStop(1, pal.seaDeep);
  poly(ctx, [left, right, { x: view.w + 80, y: view.h + 80 }, { x: -80, y: view.h + 80 }], g);
  // Sun glitter: short foam strokes on a world grid, drifting with time.
  ctx.strokeStyle = pal.foam;
  ctx.lineCap = 'round';
  const step = 260;
  const gx = Math.round(cam.x / step), gz = Math.round(cam.z / step);
  for (let i = -9; i <= 9; i++) {
    for (let j = 1; j <= 16; j++) {
      const wx = (gx + i) * step + Math.sin((gx + i) * 12.9 + (gz + j) * 7.7) * 70;
      const wz = (gz + j) * step + Math.cos((gx + i) * 5.3 + (gz + j) * 9.1) * 70;
      const p = cam.project(wx, 0, wz);
      if (!p || p.x < -40 || p.x > view.w + 40 || p.y > view.h + 20) continue;
      const len = Math.min(30, 900 * p.scale) * (0.7 + 0.3 * Math.sin(t * 1.6 + wx * 0.01));
      ctx.globalAlpha = Math.max(0.05, 0.34 - p.depth / 14000);
      ctx.lineWidth = Math.min(3.2, Math.max(1, 2.6 * p.scale * 8));
      ctx.beginPath();
      ctx.moveTo(p.x - len / 2, p.y);
      ctx.lineTo(p.x + len / 2, p.y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawIsland(ctx, cam, pal, isl, t, night) {
  const layers = [
    { r: 1.0, y: 1.5, c: pal.sand },
    { r: 0.86, y: isl.h * 0.22, c: pal.grass },
    { r: 0.6, y: isl.h * 0.52, c: pal.grassDark },
    { r: 0.34, y: isl.h * 0.8, c: pal.grass },
    { r: 0.13, y: isl.h, c: isl.h > 95 ? pal.rock : pal.grassDark },
  ];
  for (const layer of layers) {
    poly(ctx, circlePts(cam, isl.x, layer.y, isl.z, isl.r * layer.r), layer.c);
  }
  // Foam collar where the island meets the sea.
  const collar = circlePts(cam, isl.x, 1, isl.z, isl.r * 1.03, 36);
  if (collar.length > 4) {
    ctx.beginPath();
    ctx.moveTo(collar[0].x, collar[0].y);
    for (const p of collar) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.strokeStyle = pal.foam;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const groundY = (d) => isl.h * Math.pow(Math.max(0, 1 - d), 1.35);
  for (const tree of isl.trees) {
    const wx = isl.x + Math.cos(tree.a) * tree.d * isl.r;
    const wz = isl.z + Math.sin(tree.a) * tree.d * isl.r;
    const base = cam.project(wx, groundY(tree.d), wz);
    if (!base || base.depth > 5200) continue;
    const s = Math.min(30, 15 * tree.s * base.scale * 4);
    if (s < 1.6) continue;
    ctx.fillStyle = pal.grassDark;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - s * 1.7);
    ctx.lineTo(base.x - s * 0.55, base.y);
    ctx.lineTo(base.x + s * 0.55, base.y);
    ctx.closePath();
    ctx.fill();
  }
  for (const house of isl.houses) {
    const wx = isl.x + Math.cos(house.a) * house.d * isl.r;
    const wz = isl.z + Math.sin(house.a) * house.d * isl.r;
    const base = cam.project(wx, groundY(house.d), wz);
    if (!base || base.depth > 4200) continue;
    const s = Math.min(26, 13 * base.scale * 4);
    if (s < 2.5) continue;
    ctx.fillStyle = night ? '#3d4a63' : '#fdf3e0';
    ctx.fillRect(base.x - s / 2, base.y - s * 0.62, s, s * 0.62);
    ctx.fillStyle = ['#c4532e', '#a83e4c', '#2e7d8c'][Math.floor(house.hue * 3) % 3];
    ctx.beginPath();
    ctx.moveTo(base.x - s * 0.62, base.y - s * 0.62);
    ctx.lineTo(base.x, base.y - s * 1.05);
    ctx.lineTo(base.x + s * 0.62, base.y - s * 0.62);
    ctx.closePath();
    ctx.fill();
    if (night) {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(base.x - s * 0.16, base.y - s * 0.45, s * 0.3, s * 0.3);
    }
  }
  if (isl.lighthouse) {
    const base = cam.project(isl.x + isl.r * 0.55, isl.h * 0.18, isl.z + isl.r * 0.3);
    if (base && base.depth < 6000) {
      const s = Math.min(42, 34 * base.scale * 4);
      if (s > 5) {
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i % 2 ? '#c4532e' : '#fdf3e0';
          const wdt = s * (0.34 - i * 0.035);
          ctx.fillRect(base.x - wdt / 2, base.y - s * (i + 1) / 4, wdt, s / 4);
        }
        const lampY = base.y - s - 3;
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(base.x, lampY, Math.max(2, s * 0.09), 0, Math.PI * 2);
        ctx.fill();
        if (night || true) {
          const sweep = Math.sin(t * 0.7 + isl.x) * s * 2.6;
          const beam = ctx.createLinearGradient(base.x, lampY, base.x + sweep, lampY + s * 0.25);
          beam.addColorStop(0, 'rgba(255,220,140,0.4)');
          beam.addColorStop(1, 'rgba(255,220,140,0)');
          poly(ctx, [
            { x: base.x, y: lampY },
            { x: base.x + sweep, y: lampY + s * 0.1 },
            { x: base.x + sweep, y: lampY + s * 0.42 },
          ], beam);
        }
      }
    }
  }
}

export function drawIslands(ctx, cam, pal, world, t, night) {
  const sorted = [...world.islands].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const isl of sorted) {
    if (Math.hypot(isl.x - cam.x, isl.z - cam.z) > 9800) continue;
    drawIsland(ctx, cam, pal, isl, t, night);
  }
  for (const boat of world.boats) {
    const p = cam.project(boat.x, 0, boat.z);
    if (!p || p.depth > 5200 || p.depth < 40) continue;
    const s = Math.min(34, 17 * p.scale * 4);
    if (s < 3) continue;
    ctx.fillStyle = '#7a4a2e';
    ctx.beginPath();
    ctx.moveTo(p.x - s * 0.8, p.y);
    ctx.lineTo(p.x + s * 0.8, p.y);
    ctx.lineTo(p.x + s * 0.5, p.y + s * 0.3);
    ctx.lineTo(p.x - s * 0.5, p.y + s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = night ? '#c9d6e8' : '#fff8ea';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 1.5);
    ctx.lineTo(p.x, p.y - s * 0.1);
    ctx.lineTo(p.x + s * 0.85, p.y - s * 0.1);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawRunway(ctx, cam, pal, world, t, night) {
  const rw = world.runway;
  const hw = rw.width / 2, hl = rw.length / 2;
  const corners = [
    cam.project(rw.x - hw, rw.elev, rw.z - hl),
    cam.project(rw.x + hw, rw.elev, rw.z - hl),
    cam.project(rw.x + hw, rw.elev, rw.z + hl),
    cam.project(rw.x - hw, rw.elev, rw.z + hl),
  ];
  if (corners.some((c) => !c)) return;
  poly(ctx, corners, night ? '#232c3d' : '#3c4657');
  // Painted edge lines so the strip reads from the circuit.
  ctx.strokeStyle = 'rgba(244,241,230,0.9)';
  ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    const a = cam.project(rw.x + side * (hw - 2), rw.elev + 0.2, rw.z - hl);
    const b = cam.project(rw.x + side * (hw - 2), rw.elev + 0.2, rw.z + hl);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  const num = cam.project(rw.x, rw.elev + 0.3, rw.z - hl + 74);
  if (num && num.depth < 2600) {
    ctx.fillStyle = 'rgba(244,241,230,0.95)';
    ctx.font = `800 ${Math.max(11, Math.min(34, 900 * num.scale))}px "Avenir Next", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('36', num.x, num.y);
  }
  // Threshold piano keys and centreline dashes.
  ctx.fillStyle = '#f4f1e6';
  for (let i = -2; i <= 2; i++) {
    const a = cam.project(rw.x + i * 8 - 2.4, rw.elev + 0.2, rw.z - hl + 6);
    const b = cam.project(rw.x + i * 8 + 2.4, rw.elev + 0.2, rw.z - hl + 6);
    const c = cam.project(rw.x + i * 8 + 2.4, rw.elev + 0.2, rw.z - hl + 34);
    const d = cam.project(rw.x + i * 8 - 2.4, rw.elev + 0.2, rw.z - hl + 34);
    if (a && b && c && d) poly(ctx, [a, b, c, d], '#f4f1e6');
  }
  for (let z = -hl + 70; z < hl - 40; z += 64) {
    const a = cam.project(rw.x - 1.6, rw.elev + 0.2, rw.z + z);
    const b = cam.project(rw.x + 1.6, rw.elev + 0.2, rw.z + z);
    const c = cam.project(rw.x + 1.6, rw.elev + 0.2, rw.z + z + 34);
    const d = cam.project(rw.x - 1.6, rw.elev + 0.2, rw.z + z + 34);
    if (a && b && c && d) poly(ctx, [a, b, c, d], 'rgba(244,241,230,0.92)');
  }
  // Edge and approach lights, always lit so the strip reads at a glance.
  const light = (x, y, z, colour, r) => {
    const p = cam.project(x, y, z);
    if (!p) return;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.min(5, Math.max(1.4, r * p.scale * 4)), 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  for (let z = -hl; z <= hl; z += 56) {
    light(rw.x - hw - 3, rw.elev + 1, rw.z + z, '#ffe9b0', 1.5);
    light(rw.x + hw + 3, rw.elev + 1, rw.z + z, '#ffe9b0', 1.5);
  }
  for (let i = 1; i <= 6; i++) {
    const flash = Math.sin(t * 5 - i * 1.1) > 0.2;
    light(rw.x, rw.elev + 1, rw.z - hl - i * 42, flash ? '#ffffff' : '#7fd4ff', 1.8);
  }
  light(rw.x - hw, rw.elev + 1, rw.z - hl, '#37e08b', 2);
  light(rw.x + hw, rw.elev + 1, rw.z - hl, '#37e08b', 2);
  // Hangar and windsock beside the strip.
  const hangar = cam.project(rw.x + 130, rw.elev, rw.z + 60);
  if (hangar && hangar.depth < 5000) {
    const s = Math.min(120, 62 * hangar.scale * 4);
    if (s > 8) {
      ctx.fillStyle = night ? '#2c3a52' : '#8c5a3c';
      ctx.beginPath();
      ctx.moveTo(hangar.x - s / 2, hangar.y);
      ctx.quadraticCurveTo(hangar.x, hangar.y - s * 0.72, hangar.x + s / 2, hangar.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = night ? '#ffd166' : '#5d3b26';
      ctx.fillRect(hangar.x - s * 0.3, hangar.y - s * 0.42, s * 0.6, s * 0.42);
    }
  }
  const sock = cam.project(rw.x - 95, rw.elev, rw.z - hl + 90);
  if (sock && sock.depth < 5000) {
    const s = Math.min(46, 24 * sock.scale * 4);
    if (s > 5) {
      ctx.strokeStyle = '#e8e2d2';
      ctx.lineWidth = Math.max(1.4, s * 0.05);
      ctx.beginPath();
      ctx.moveTo(sock.x, sock.y);
      ctx.lineTo(sock.x, sock.y - s);
      ctx.stroke();
      ctx.fillStyle = '#f2762e';
      ctx.beginPath();
      ctx.moveTo(sock.x, sock.y - s);
      ctx.lineTo(sock.x + s * 0.95, sock.y - s * 0.86 + Math.sin(t * 3) * 2);
      ctx.lineTo(sock.x, sock.y - s * 0.72);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export function drawRings(ctx, cam, pal, world, nextIndex, t, night) {
  const order = world.rings
    .map((ring, i) => ({ ring, i, d: Math.hypot(ring.x - cam.x, ring.z - cam.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { ring, i } of order) {
    const centre = cam.project(ring.x, ring.y, ring.z);
    if (!centre || centre.depth > 7500) continue;
    // Ring plane faces along the route (previous point to next point).
    const prev = i === 0 ? { x: 0, z: -1500 } : world.rings[i - 1];
    const next = i === world.rings.length - 1 ? world.runway : world.rings[i + 1];
    let nx = next.x - prev.x, nz = next.z - prev.z;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl; nz /= nl;
    const ux = nz, uz = -nx; // horizontal axis of the ring
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const p = cam.project(
        ring.x + ux * Math.cos(a) * ring.r,
        ring.y + Math.sin(a) * ring.r,
        ring.z + uz * Math.cos(a) * ring.r,
      );
      if (p) pts.push(p);
    }
    if (pts.length < 12) continue;
    const isNext = i === nextIndex;
    const colour = ring.passed ? '#37e08b' : ring.missed ? '#8b93a5' : isNext ? '#ffb454' : '#7fd4ff';
    // Beacon column so the next gate is findable from far away.
    if (isNext) {
      const top = cam.project(ring.x, ring.y + 260, ring.z);
      const bottom = cam.project(ring.x, 0, ring.z);
      if (top && bottom) {
        const beam = ctx.createLinearGradient(0, top.y, 0, bottom.y);
        beam.addColorStop(0, 'rgba(255,180,84,0)');
        beam.addColorStop(0.5, 'rgba(255,180,84,0.16)');
        beam.addColorStop(1, 'rgba(255,180,84,0.05)');
        ctx.strokeStyle = beam;
        ctx.lineWidth = Math.max(2, ring.r * centre.scale * 0.26);
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(bottom.x, bottom.y);
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fillStyle = ring.passed ? 'rgba(55,224,139,0.10)' : isNext ? 'rgba(255,180,84,0.13)' : 'rgba(127,212,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = colour;
    ctx.globalAlpha = ring.passed || ring.missed ? 0.55 : 1;
    ctx.lineWidth = Math.max(2, ring.r * centre.scale * (isNext ? 0.16 + 0.03 * Math.sin(t * 4) : 0.11));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, ring.r * centre.scale * 0.045);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Number badge at the top of the ring.
    const badgeR = Math.max(9, Math.min(22, ring.r * centre.scale * 0.34));
    if (centre.depth < 4200) {
      const topPt = pts.reduce((m, p) => (p.y < m.y ? p : m), pts[0]);
      ctx.beginPath();
      ctx.arc(topPt.x, topPt.y, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = colour;
      ctx.fill();
      ctx.fillStyle = '#14263f';
      ctx.font = `700 ${badgeR * 1.05}px "Avenir Next", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ring.passed ? '✓' : String(i + 1), topPt.x, topPt.y + 1);
    }
    if (night && isNext) {
      ctx.beginPath();
      ctx.arc(centre.x, centre.y, Math.max(3, ring.r * centre.scale * 0.12), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,209,102,0.9)';
      ctx.fill();
    }
  }
}

export function drawClouds(ctx, cam, pal, world) {
  const sorted = [...world.clouds].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const cloud of sorted) {
    const p = cam.project(cloud.x, cloud.y, cloud.z);
    if (!p || p.depth > 8500 || p.depth < 430) continue;
    const s = cloud.s * p.scale * 0.4;
    if (s < 8) continue;
    for (let i = 0; i < cloud.puffs; i++) {
      const ox = Math.sin(cloud.seed + i * 2.4) * s * 0.85;
      const oy = Math.cos(cloud.seed * 2 + i * 1.7) * s * 0.16;
      const r = s * (0.34 + 0.16 * Math.sin(cloud.seed + i * 3.1));
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy + r * 0.32, r, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fillStyle = pal.cloudShade;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, r, r * 0.58, 0, 0, Math.PI * 2);
      ctx.fillStyle = pal.cloud;
      ctx.fill();
    }
  }
}

// The Dawnwing herself, seen from behind and slightly above: cream wings with
// teal tips and an orange cheatline, glass canopy, tail feathers, spinning
// prop disc, nav lights and (when lowered) fixed gear with spats.
export function drawAircraft(ctx, cx, cy, span, bank, pitch, gear, t, night) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  const s = span / 2; // half-span in pixels
  const squash = 1 - Math.abs(pitch) * 0.25;
  ctx.scale(1, squash * 0.88);
  // Soft shadow of the wings on the air below, for depth.
  ctx.fillStyle = 'rgba(10,25,45,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.34, s * 0.92, s * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  const wing = (dir) => {
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.1, -s * 0.24);
    ctx.lineTo(dir * s * 0.97, s * 0.0);
    ctx.quadraticCurveTo(dir * s * 1.02, s * 0.06, dir * s * 0.94, s * 0.12);
    ctx.lineTo(dir * s * 0.12, s * 0.02);
    ctx.closePath();
    const g = ctx.createLinearGradient(dir * s * 0.1, 0, dir * s, 0);
    g.addColorStop(0, '#fff3dd');
    g.addColorStop(0.72, '#ffe3ba');
    g.addColorStop(0.73, '#14707e');
    g.addColorStop(1, '#0e5563');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,55,25,0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Orange cheatline and aileron hinge.
    ctx.strokeStyle = '#f2762e';
    ctx.lineWidth = s * 0.045;
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.16, -s * 0.07);
    ctx.lineTo(dir * s * 0.7, s * 0.06);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90,55,25,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.55, s * 0.03);
    ctx.lineTo(dir * s * 0.92, s * 0.1);
    ctx.stroke();
    // Roundel.
    ctx.beginPath();
    ctx.arc(dir * s * 0.52, -s * 0.01, s * 0.075, 0, Math.PI * 2);
    ctx.fillStyle = '#f2762e';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dir * s * 0.52, -s * 0.01, s * 0.038, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3dd';
    ctx.fill();
  };
  wing(-1);
  wing(1);
  // Tailplane.
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.05, s * 0.52);
    ctx.lineTo(dir * s * 0.42, s * 0.66);
    ctx.lineTo(dir * s * 0.4, s * 0.74);
    ctx.lineTo(dir * s * 0.05, s * 0.64);
    ctx.closePath();
    ctx.fillStyle = '#ffe3ba';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,55,25,0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  // Fuselage, nose away from us.
  const body = ctx.createLinearGradient(0, -s * 0.62, 0, s * 0.78);
  body.addColorStop(0, '#f7c489');
  body.addColorStop(0.35, '#fff3dd');
  body.addColorStop(1, '#e8c491');
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.64);
  ctx.quadraticCurveTo(s * 0.13, -s * 0.4, s * 0.14, -s * 0.05);
  ctx.quadraticCurveTo(s * 0.13, s * 0.4, s * 0.055, s * 0.72);
  ctx.lineTo(-s * 0.055, s * 0.72);
  ctx.quadraticCurveTo(-s * 0.13, s * 0.4, -s * 0.14, -s * 0.05);
  ctx.quadraticCurveTo(-s * 0.13, -s * 0.4, 0, -s * 0.64);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,55,25,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Cheatlines down the fuselage.
  ctx.strokeStyle = '#14707e';
  ctx.lineWidth = s * 0.035;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.1, -s * 0.34);
    ctx.quadraticCurveTo(dir * s * 0.125, s * 0.1, dir * s * 0.045, s * 0.66);
    ctx.stroke();
  }
  // Canopy glass with a sky reflection.
  const glass = ctx.createLinearGradient(0, -s * 0.42, 0, s * 0.05);
  glass.addColorStop(0, night ? '#9fc4e8' : '#bfe6f2');
  glass.addColorStop(1, '#2e5f7d');
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.18, s * 0.085, s * 0.24, 0, 0, Math.PI * 2);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-s * 0.03, -s * 0.28, s * 0.03, s * 0.11, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill();
  // Fin and rudder with the courier mark.
  ctx.beginPath();
  ctx.moveTo(0, s * 0.34);
  ctx.quadraticCurveTo(s * 0.02, s * 0.62, s * 0.1, s * 0.74);
  ctx.lineTo(-s * 0.02, s * 0.76);
  ctx.quadraticCurveTo(-s * 0.03, s * 0.55, 0, s * 0.34);
  ctx.fillStyle = '#14707e';
  ctx.fill();
  ctx.fillStyle = '#ffb454';
  ctx.font = `700 ${s * 0.11}px "Avenir Next", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✉', s * 0.015, s * 0.6);
  // Wing struts.
  ctx.strokeStyle = 'rgba(70,45,25,0.65)';
  ctx.lineWidth = Math.max(1.4, s * 0.016);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.09, s * 0.16);
    ctx.lineTo(dir * s * 0.46, s * 0.1);
    ctx.stroke();
  }
  // Propeller disc at the nose, blurred with a bright tip arc.
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.66, s * 0.34, s * 0.075, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,35,30,0.28)';
  ctx.fill();
  const bladeA = t * 40;
  ctx.strokeStyle = 'rgba(40,35,30,0.55)';
  ctx.lineWidth = s * 0.03;
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeA) * s * 0.33, -s * 0.66 + Math.sin(bladeA) * s * 0.07);
  ctx.lineTo(-Math.cos(bladeA) * s * 0.33, -s * 0.66 - Math.sin(bladeA) * s * 0.07);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -s * 0.66, s * 0.045, 0, Math.PI * 2);
  ctx.fillStyle = '#f2762e';
  ctx.fill();
  // Landing gear with wheel spats.
  if (gear > 0.02) {
    for (const dir of [-1, 1]) {
      const gx = dir * s * 0.2, gy = s * (0.14 + 0.3 * gear);
      ctx.strokeStyle = '#4a4238';
      ctx.lineWidth = Math.max(2, s * 0.028);
      ctx.beginPath();
      ctx.moveTo(dir * s * 0.08, s * 0.14);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(gx, gy + s * 0.05, s * 0.055, s * 0.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#14707e';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx, gy + s * 0.11, s * 0.045, 0, Math.PI * 2);
      ctx.fillStyle = '#22252b';
      ctx.fill();
    }
  }
  // Nav lights: red left, green right, white tail strobe.
  const blink = Math.sin(t * 6) > 0.55;
  const nav = (x, y, colour, on) => {
    if (!on) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 0.14);
    g.addColorStop(0, colour);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.14, 0, Math.PI * 2);
    ctx.fill();
  };
  nav(-s * 0.98, s * 0.06, 'rgba(255,70,60,0.95)', true);
  nav(s * 0.98, s * 0.06, 'rgba(60,255,140,0.95)', true);
  nav(0, s * 0.76, 'rgba(255,255,255,0.95)', blink);
  ctx.restore();
}
