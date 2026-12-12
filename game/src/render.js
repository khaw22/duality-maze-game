// render.js — canvas drawing for DUALITY: the two labyrinth halves,
// explored-map lighting, soul trails and particles, exits, gates and glow.
// The map fills as you go: corridors a soul has seen burn bright, unseen
// floor stays dim, and wall architecture always reads faintly so the maze
// is legible from the first frame. Exits glow at all times — the way out
// is always marked.

import { ONE_WAY, PALETTE, TILES, TIMING } from './config.js';
import { cellAt, phaseSolid } from './engine.js';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class MazeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.trailA = [];
    this.trailB = [];
    this.bumpAt = -Infinity;
    this.rippleAt = -Infinity;
    this.lastDrawAt = null;
  }

  layout(parsed) {
    const W = this.canvas.width;
    const H = this.canvas.height;
    const pad = 26;
    const gap = 34;
    const labelH = 26;
    const cell = Math.floor(
      Math.min((W - pad * 2 - gap) / (parsed.width * 2), (H - pad * 2 - labelH) / parsed.height),
    );
    const panelW = cell * parsed.width;
    const panelH = cell * parsed.height;
    const totalW = panelW * 2 + gap;
    const originX = Math.floor((W - totalW) / 2);
    const originY = Math.floor((H - panelH - labelH) / 2) + labelH;
    return {
      cell,
      gap,
      a: { x: originX, y: originY, w: panelW, h: panelH },
      b: { x: originX + panelW + gap, y: originY, w: panelW, h: panelH },
    };
  }

  cellCenter(panel, cell, x, y) {
    return { x: panel.x + (x + 0.5) * cell, y: panel.y + (y + 0.5) * cell };
  }

  noteBump(now) {
    this.bumpAt = now;
  }

  noteWin(now) {
    this.rippleAt = now;
  }

  burst(panel, cell, gx, gy, color, count = 18) {
    const c = this.cellCenter(panel, cell, gx, gy);
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 40 + Math.random() * 130;
      this.particles.push({
        x: c.x,
        y: c.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life: 0,
        ttl: 450 + Math.random() * 450,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  pushTrail(trail, point) {
    trail.push(point);
    if (trail.length > 26) trail.shift();
  }

  draw(game, view) {
    const ctx = this.ctx;
    const now = view.now;
    const dt = this.lastDrawAt === null ? 16 : Math.min(50, now - this.lastDrawAt);
    this.lastDrawAt = now;
    const lay = this.layout(game.parsed);

    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawBackdrop(lay, now);

    const shake = this.shakeOffset(now);
    this.drawHalf(game, 'a', lay.a, lay.cell, PALETTE.soulCyan, 'CYAN SOUL', view.displayA, shake, now);
    this.drawHalf(game, 'b', lay.b, lay.cell, PALETTE.soulMagenta, 'MAGENTA SOUL', view.displayB, shake, now);
    this.drawCenterMark(lay, now);
    this.updateParticles(dt);
    this.drawParticles();
    this.drawRipple(game, lay, now);
  }

  shakeOffset(now) {
    const age = now - this.bumpAt;
    if (age < 0 || age > TIMING.bumpShakeMs) return { x: 0, y: 0 };
    const decay = 1 - age / TIMING.bumpShakeMs;
    return { x: Math.sin(age * 0.9) * 3 * decay, y: Math.cos(age * 1.1) * 2 * decay };
  }

  drawBackdrop(lay, now) {
    const ctx = this.ctx;
    const pulse = 0.5 + 0.5 * Math.sin(now / 1600);
    const grad = ctx.createRadialGradient(
      this.canvas.width / 2,
      this.canvas.height / 2,
      60,
      this.canvas.width / 2,
      this.canvas.height / 2,
      this.canvas.width * 0.62,
    );
    grad.addColorStop(0, `rgba(56, 84, 160, ${0.1 + pulse * 0.04})`);
    grad.addColorStop(1, 'rgba(10, 14, 26, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.save();
    ctx.strokeStyle = 'rgba(120, 150, 220, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.canvas.width; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.canvas.height);
      ctx.stroke();
    }
    ctx.restore();
    void lay;
  }

  drawCenterMark(lay, now) {
    const ctx = this.ctx;
    const cx = lay.a.x + lay.a.w + lay.gap / 2;
    const cy = lay.a.y + lay.a.h / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(229, 236, 249, 0.75)';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bob = Math.sin(now / 500) * 2;
    ctx.fillText('⇄', cx, cy + bob);
    ctx.font = '600 8px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(143, 163, 200, 0.9)';
    ctx.fillText('ONE', cx, cy + 20 + bob);
    ctx.fillText('INPUT', cx, cy + 30 + bob);
    ctx.restore();
  }

  drawHalf(game, halfName, panel, cell, soulColor, label, display, shake, now) {
    const ctx = this.ctx;
    const half = game.parsed[halfName];
    const explored = halfName === 'a' ? game.exploredA : game.exploredB;
    const done = halfName === 'a' ? game.core.aDone : game.core.bDone;

    ctx.save();
    ctx.translate(shake.x, shake.y);

    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = soulColor;
    ctx.fillText(label, panel.x + 2, panel.y - 9);
    ctx.textAlign = 'right';
    ctx.fillStyle = done ? PALETTE.exitGreen : PALETTE.inkDim;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(done ? 'PARKED ✓' : 'SEEKING EXIT', panel.x + panel.w - 2, panel.y - 9);

    roundedRect(ctx, panel.x - 5, panel.y - 5, panel.w + 10, panel.h + 10, 12);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 150, 220, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let y = 0; y < half.height; y += 1) {
      for (let x = 0; x < half.width; x += 1) {
        this.drawCell(game, halfName, half, explored, panel, cell, x, y, now);
      }
    }

    this.drawTrail(halfName === 'a' ? this.trailA : this.trailB, soulColor);
    this.drawSoul(panel, cell, display, soulColor, done, now);
    ctx.restore();
  }

  drawCell(game, halfName, half, explored, panel, cell, x, y, now) {
    const ctx = this.ctx;
    const tile = cellAt(half, x, y);
    const seen = explored.has(`${x},${y}`);
    const px = panel.x + x * cell;
    const py = panel.y + y * cell;
    const inset = Math.max(1, cell * 0.045);

    if (tile === TILES.WALL) {
      ctx.fillStyle = seen ? PALETTE.wallExplored : PALETTE.wallHidden;
      roundedRect(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.16);
      ctx.fill();
      if (seen) {
        ctx.fillStyle = PALETTE.wallExploredTop;
        roundedRect(ctx, px + inset, py + inset, cell - inset * 2, cell * 0.22, cell * 0.12);
        ctx.fill();
      }
      return;
    }

    ctx.fillStyle = seen ? PALETTE.floorExplored : PALETTE.floorHidden;
    roundedRect(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.14);
    ctx.fill();
    if (seen) {
      ctx.strokeStyle = PALETTE.floorExploredEdge;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    const c = this.cellCenter(panel, cell, x, y);
    const dim = seen ? 1 : 0.32;
    ctx.save();
    ctx.globalAlpha = dim;
    if (tile === TILES.EXIT) this.drawExit(c, cell, now, halfName === 'a' ? game.core.aDone : game.core.bDone);
    else if (tile === TILES.KEY && !game.core.hasKey) this.drawKey(c, cell, now);
    else if (tile === TILES.DOOR) this.drawDoor(c, cell, game.core.hasKey);
    else if (tile === TILES.PORTAL) this.drawPortal(c, cell, now);
    else if (tile === TILES.PHASE) this.drawPhase(c, cell, phaseSolid(game.moves), now);
    else if (tile === TILES.SHARD && !game.shardsTaken.has(game.shardKey(halfName, x, y))) {
      this.drawShard(c, cell, now);
    } else if (ONE_WAY[tile]) this.drawOneWay(c, cell, ONE_WAY[tile]);
    else if (tile === TILES.START) this.drawStartMark(c, cell);
    ctx.restore();

    if (tile === TILES.EXIT && !seen) {
      // The way out stays marked even before the corridor is explored.
      ctx.save();
      ctx.globalAlpha = 0.85;
      this.drawExit(c, cell, now, false);
      ctx.restore();
    }
  }

  drawExit(c, cell, now, parked) {
    const ctx = this.ctx;
    const pulse = 0.5 + 0.5 * Math.sin(now / 420);
    const r = cell * (0.3 + pulse * 0.045);
    ctx.save();
    ctx.shadowColor = parked ? PALETTE.exitGreen : PALETTE.exitGold;
    ctx.shadowBlur = 14 + pulse * 8;
    ctx.strokeStyle = parked ? PALETTE.exitGreen : PALETTE.exitGold;
    ctx.lineWidth = Math.max(2, cell * 0.07);
    ctx.beginPath();
    ctx.arc(c.x, c.y - cell * 0.05, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = parked ? PALETTE.exitGreen : PALETTE.exitGold;
    ctx.beginPath();
    ctx.arc(c.x, c.y - cell * 0.05, cell * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `800 ${Math.max(8, cell * 0.2)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', c.x, c.y + cell * 0.34);
    ctx.restore();
  }

  drawKey(c, cell, now) {
    const ctx = this.ctx;
    const bob = Math.sin(now / 380) * cell * 0.05;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.rotate(Math.PI / 4);
    ctx.shadowColor = PALETTE.keyGold;
    ctx.shadowBlur = 10;
    ctx.fillStyle = PALETTE.keyGold;
    const s = cell * 0.2;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = PALETTE.keyGold;
    ctx.font = `800 ${Math.max(7, cell * 0.17)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('KEY', c.x, c.y + cell * 0.38);
    ctx.restore();
  }

  drawDoor(c, cell, unlocked) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = unlocked ? PALETTE.exitGreen : PALETTE.exitGold;
    ctx.lineWidth = Math.max(2, cell * 0.06);
    const w = cell * 0.62;
    const h = cell * 0.72;
    ctx.strokeRect(c.x - w / 2, c.y - h / 2, w, h);
    if (!unlocked) {
      ctx.beginPath();
      for (let i = -1; i <= 1; i += 1) {
        ctx.moveTo(c.x + i * w * 0.28, c.y - h / 2);
        ctx.lineTo(c.x + i * w * 0.28, c.y + h / 2);
      }
      ctx.stroke();
      ctx.fillStyle = PALETTE.exitGold;
      ctx.beginPath();
      ctx.arc(c.x, c.y, cell * 0.09, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
      ctx.fillRect(c.x - w / 2, c.y - h / 2, w, h);
    }
    ctx.restore();
  }

  drawPortal(c, cell, now) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.shadowColor = PALETTE.portalViolet;
    ctx.shadowBlur = 12;
    for (let i = 0; i < 3; i += 1) {
      const r = cell * (0.32 - i * 0.08);
      const start = now / 300 + i * 1.1;
      ctx.strokeStyle = PALETTE.portalViolet;
      ctx.globalAlpha = 0.95 - i * 0.22;
      ctx.lineWidth = Math.max(2, cell * 0.055);
      ctx.beginPath();
      ctx.arc(0, 0, r, start, start + Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPhase(c, cell, solid, now) {
    const ctx = this.ctx;
    const s = cell * 0.78;
    ctx.save();
    if (solid) {
      ctx.fillStyle = 'rgba(251, 113, 133, 0.85)';
      roundedRect(ctx, c.x - s / 2, c.y - s / 2, s, s, cell * 0.12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(10, 14, 26, 0.55)';
      ctx.lineWidth = Math.max(2, cell * 0.05);
      ctx.beginPath();
      ctx.moveTo(c.x - s / 2, c.y + s / 2);
      ctx.lineTo(c.x + s / 2, c.y - s / 2);
      ctx.moveTo(c.x - s / 2, c.y);
      ctx.lineTo(c.x, c.y - s / 2);
      ctx.moveTo(c.x, c.y + s / 2);
      ctx.lineTo(c.x + s / 2, c.y);
      ctx.stroke();
    } else {
      const shimmer = 0.5 + 0.5 * Math.sin(now / 240);
      ctx.strokeStyle = PALETTE.phaseRose;
      ctx.globalAlpha = 0.55 + shimmer * 0.35;
      ctx.setLineDash([cell * 0.12, cell * 0.09]);
      ctx.lineWidth = Math.max(2, cell * 0.05);
      roundedRect(ctx, c.x - s / 2, c.y - s / 2, s, s, cell * 0.12);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(251, 113, 133, 0.1)';
      ctx.fill();
    }
    ctx.restore();
  }

  drawOneWay(c, cell, gate) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(Math.atan2(gate.dy, gate.dx));
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = Math.max(2, cell * 0.07);
    ctx.lineCap = 'round';
    for (const offset of [-cell * 0.14, cell * 0.08]) {
      ctx.beginPath();
      ctx.moveTo(offset - cell * 0.1, -cell * 0.16);
      ctx.lineTo(offset + cell * 0.08, 0);
      ctx.lineTo(offset - cell * 0.1, cell * 0.16);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawShard(c, cell, now) {
    const ctx = this.ctx;
    const spin = 0.75 + 0.25 * Math.sin(now / 300 + c.x);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(spin, 1);
    ctx.rotate(Math.PI / 4);
    ctx.shadowColor = PALETTE.shardIce;
    ctx.shadowBlur = 8;
    ctx.fillStyle = PALETTE.shardIce;
    const s = cell * 0.17;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }

  drawStartMark(c, cell) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 236, 249, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(c.x, c.y, cell * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawTrail(trail, color) {
    if (trail.length < 2) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < trail.length; i += 1) {
      const t = i / trail.length;
      ctx.strokeStyle = color;
      ctx.globalAlpha = t * 0.4;
      ctx.lineWidth = 2 + t * 5;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawSoul(panel, cell, display, color, done, now) {
    const ctx = this.ctx;
    const c = this.cellCenter(panel, cell, display.x, display.y);
    const pulse = 0.5 + 0.5 * Math.sin(now / 360 + (color === PALETTE.soulCyan ? 0 : 1.7));
    const r = cell * (0.27 + pulse * 0.02);
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18 + pulse * 8;
    const grad = ctx.createRadialGradient(c.x - r * 0.3, c.y - r * 0.3, r * 0.1, c.x, c.y, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, color);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c.x - r * 0.25, c.y - r * 0.3, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    if (done) {
      ctx.strokeStyle = PALETTE.exitGreen;
      ctx.lineWidth = Math.max(2, cell * 0.06);
      ctx.beginPath();
      ctx.arc(c.x, c.y, r + cell * 0.1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.exitGreen;
      ctx.font = `800 ${Math.max(9, cell * 0.24)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓', c.x, c.y + cell * 0.02);
    }
    ctx.restore();
  }

  updateParticles(dt) {
    const step = dt / 1000;
    this.particles = this.particles.filter((p) => {
      p.life += dt;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.vy += 160 * step;
      p.vx *= 0.985;
      return p.life < p.ttl;
    });
  }

  drawParticles() {
    const ctx = this.ctx;
    ctx.save();
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.ttl);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawRipple(game, lay, now) {
    const age = now - this.rippleAt;
    if (age < 0 || age > TIMING.rippleMs) return;
    const ctx = this.ctx;
    const t = age / TIMING.rippleMs;
    ctx.save();
    for (const [halfName, panel] of [['a', lay.a], ['b', lay.b]]) {
      const exit = game.parsed[halfName].exit;
      const c = this.cellCenter(panel, lay.cell, exit.x, exit.y);
      ctx.strokeStyle = PALETTE.exitGold;
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 10 + t * lay.cell * 2.6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
