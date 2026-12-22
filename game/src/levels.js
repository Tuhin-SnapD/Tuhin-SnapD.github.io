import { C, TAU, clamp, lerp, rand, pick, rrect, label, glowDot, grid } from './core.js';

export const TOP = 66; // HUD reserve at the top of the playfield

class Level {
  constructor(g) {
    this.g = g;
    this.t = 0;
    this.done = false;
    this.progress = 0;
    this.count = 0;
    this.hits = 0;
    this.stats = [];
  }
  circleHitsRect(cx, cy, r, x, y, w, h) {
    const nx = clamp(cx, x, x + w),
      ny = clamp(cy, y, y + h);
    return (cx - nx) ** 2 + (cy - ny) ** 2 <= r * r;
  }
}

/* level 1 - ShardX: a request crossing the shard ring. */
export class RouteLevel extends Level {
  static project = 'shardx';
  constructor(g) {
    super(g);
    this.id = 1;
    this.name = 'ROUTE';
    this.project = 'shardx';
    this.duration = 28;
    this.stats = [
      ['queries routed', 'routed'],
      ['best streak', 'bestCombo']
    ];
  }
  reset() {
    const g = this.g;
    this.t = 0;
    this.done = false;
    this.progress = 0;
    this.count = 0;
    this.hits = 0;
    this.gates = [];
    this.spawnIn = 0.55;
    this.routed = 0;
    this.cleared = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.speed = 330;
    const w = g.view.w,
      h = g.view.h;
    this.amb = Array.from({ length: 16 }, () => ({
      x: rand(w - 24, 24),
      y: rand(h, 0),
      r: rand(3.2, 1.4),
      s: rand(1.15, 0.5)
    }));
    g.player.x = g.view.w / 2;
    g.player.y = g.view.h * 0.74;
  }
  spawn() {
    const w = this.g.view.w;
    const gw = lerp(w * 0.33, w * 0.225, this.progress) * (this.progress > 0.7 ? 0.92 : 1);
    const gate = {
      y: -30,
      h: 22,
      q: 'q' + (1000 + ((Math.random() * 9000) | 0)),
      gaps: [],
      solids: [],
      counted: false
    };
    const gapX = rand(w - gw / 2 - 16, gw / 2 + 16);
    gate.gaps.push({ x: gapX, w: gw });
    if (this.progress > 0.28 && Math.random() < 0.5) {
      const dw = gw * 0.85;
      let dx =
        gapX < w / 2
          ? rand(w - dw / 2 - 14, gapX + gw / 2 + dw / 2 + 26)
          : rand(dw / 2 + 14, gapX - gw / 2 - dw / 2 - 26);
      dx = clamp(dx, dw / 2 + 12, w - dw / 2 - 12);
      if (Math.abs(dx - gapX) > gw * 0.9) gate.dead = { x: dx, w: dw };
    }
    let cursor = 0;
    const s0 = gate.gaps[0];
    if (s0.x - s0.w / 2 > 0) gate.solids.push({ x: 0, w: s0.x - s0.w / 2 });
    cursor = s0.x + s0.w / 2;
    if (cursor < w) gate.solids.push({ x: cursor, w: w - cursor });
    if (gate.dead) gate.solids.push({ x: gate.dead.x - gate.dead.w / 2, w: gate.dead.w, dead: true });
    this.gates.push(gate);
  }
  update(dt) {
    const g = this.g,
      w = g.view.w,
      h = g.view.h;
    this.t += dt;
    this.progress = clamp(this.t / this.duration, 0, 1);
    const surge = this.progress > 0.7 ? 1 + (this.progress - 0.7) * 1.1 : 1;
    this.speed = (320 + this.progress * 230) * surge;
    g.steer(dt, { minX: 12, maxX: w - 12, speed: 900 * surge });

    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      this.spawn();
      this.spawnIn = lerp(1.02, 0.66, this.progress) / surge;
    }

    const py = g.player.y,
      pr = g.player.r;
    for (const gate of this.gates) {
      gate.y += this.speed * dt;
      for (const s of gate.solids) {
        if (this.circleHitsRect(g.player.x, py, pr, s.x, gate.y, s.w, gate.h)) {
          if (g.damage(s.dead ? 'dead node' : 'shard miss', gate.y)) {
            this.combo = 0;
            if (!s.dead) {
              const left = g.player.x < s.x + s.w / 2;
              g.player.x = clamp(left ? s.x - pr - 2 : s.x + s.w + pr + 2, 12, w - 12);
            }
          }
        }
      }
      if (!gate.counted && gate.y > py + 4) {
        gate.counted = true;
        gate.cleared = true;
        this.routed++;
        this.count++;
        this.cleared++;
        this.combo++;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        g.score += 15 + Math.min(25, (this.combo - 1) * 5);
        const gap = gate.gaps[0];
        const margin = Math.min(
          Math.abs(g.player.x - (gap.x - gap.w / 2)),
          Math.abs(g.player.x - (gap.x + gap.w / 2))
        );
        if (margin < 13) {
          g.score += 8;
          g.particles.burst(g.player.x, py - 2, 6, C.mint, { speed: 120, life: 0.45, size: 1.7 });
        }
        g.sfx.pass(this.combo);
        g.particles.burst(gate.gaps[0].x, gate.y + 11, 5, C.blueLt, { speed: 90, life: 0.45, size: 1.8 });
      }
    }
    this.gates = this.gates.filter((gt) => gt.y < h + 60);
    for (const a of this.amb) {
      a.y += this.speed * 0.22 * a.s * dt;
      if (a.y > h + 24) {
        a.y = -24;
        a.x = rand(w - 24, 24);
      }
    }
    if (this.t >= this.duration) {
      this.done = true;
      this.progress = 1;
    }
  }
  draw(ctx) {
    const w = this.g.view.w,
      h = this.g.view.h;
    grid(ctx, w, h, this.t * this.speed * 0.55, 0.05);
    ctx.strokeStyle = 'rgba(127,176,255,.16)';
    ctx.lineWidth = 1;
    for (const a of this.amb) {
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, TAU);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(148,170,220,.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const x of [0.5, w / 2, w - 0.5]) {
      ctx.moveTo(x, TOP);
      ctx.lineTo(x, h);
    }
    ctx.stroke();

    for (const gate of this.gates) {
      const y = gate.y;
      for (const s of gate.solids) {
        if (s.w <= 0) continue;
        if (s.dead) {
          ctx.fillStyle = 'rgba(248,113,113,.13)';
          rrect(ctx, s.x, y, s.w, gate.h, 4);
          ctx.fill();
          ctx.save();
          rrect(ctx, s.x, y, s.w, gate.h, 4);
          ctx.clip();
          ctx.strokeStyle = 'rgba(248,113,113,.45)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          for (let x = s.x - gate.h; x < s.x + s.w; x += 7) {
            ctx.moveTo(x, y + gate.h);
            ctx.lineTo(x + gate.h, y);
          }
          ctx.stroke();
          ctx.restore();
          ctx.strokeStyle = 'rgba(248,113,113,.85)';
          ctx.lineWidth = 1;
          rrect(ctx, s.x + 0.5, y + 0.5, s.w - 1, gate.h - 1, 4);
          ctx.stroke();
          if (s.w > 52)
            label(ctx, 'dead node', s.x + s.w / 2, y + gate.h / 2, {
              size: 9,
              color: '#ffb3b3',
              align: 'center',
              spacing: 1.2
            });
        } else {
          const fg = ctx.createLinearGradient(0, y, 0, y + gate.h);
          fg.addColorStop(0, 'rgba(44,58,102,.98)');
          fg.addColorStop(0.5, 'rgba(28,38,74,.98)');
          fg.addColorStop(1, 'rgba(20,28,58,.98)');
          ctx.fillStyle = fg;
          rrect(ctx, s.x, y, s.w, gate.h, 4);
          ctx.fill();
          ctx.strokeStyle = 'rgba(148,170,220,.5)';
          ctx.lineWidth = 1;
          rrect(ctx, s.x + 0.5, y + 0.5, s.w - 1, gate.h - 1, 4);
          ctx.stroke();
          ctx.fillStyle = 'rgba(190,210,245,.35)';
          ctx.fillRect(s.x + 2, y + 1.5, Math.max(0, s.w - 4), 1);
          ctx.fillStyle = 'rgba(148,170,220,.13)';
          ctx.fillRect(s.x + 2, y + gate.h / 2 - 0.5, Math.max(0, s.w - 4), 1);
        }
      }
      for (const gap of gate.gaps) {
        const gx = gap.x - gap.w / 2;
        const grd = ctx.createLinearGradient(gx, 0, gx + gap.w, 0);
        grd.addColorStop(0, 'rgba(59,130,246,.85)');
        grd.addColorStop(0.5, 'rgba(127,176,255,.28)');
        grd.addColorStop(1, 'rgba(59,130,246,.85)');
        ctx.fillStyle = grd;
        ctx.fillRect(gx, y - 1, gap.w, 1.6);
        ctx.fillRect(gx, y + gate.h - 0.6, gap.w, 1.6);
        ctx.save();
        ctx.globalAlpha = 0.5;
        glowDot(ctx, gx, y + gate.h / 2, 2.2, C.blueLt);
        glowDot(ctx, gx + gap.w, y + gate.h / 2, 2.2, C.blueLt);
        ctx.restore();
        if (gap.w > 62)
          label(ctx, gate.q, gap.x, y + gate.h / 2, {
            size: 8.5,
            color: 'rgba(127,176,255,.5)',
            align: 'center',
            spacing: 0.8
          });
      }
    }
  }
}

/* level 2 - ReconAI: the write reaches the ledger. Catch the unmatched
   entries, let the already-matched ones flow through. */
export class ReconcileLevel extends Level {
  static project = 'reconai';
  constructor(g) {
    super(g);
    this.id = 2;
    this.name = 'RECONCILE';
    this.project = 'reconai';
    this.duration = 28;
    this.stats = [
      ['entries reconciled', 'count'],
      ['left open', 'slipped']
    ];
  }
  reset() {
    const g = this.g;
    this.t = 0;
    this.done = false;
    this.progress = 0;
    this.count = 0;
    this.hits = 0;
    this.entries = [];
    this.spawnIn = 0.5;
    this.slipped = 0;
    this.toasts = [];
    this.trayW = 102;
    this.combo = 0;
    g.player.x = g.view.w / 2;
    g.player.y = g.view.h * 0.845;
  }
  spawn() {
    const w = this.g.view.w;
    const orphan = Math.random() < lerp(0.62, 0.5, this.progress);
    const amt = [1200, 2400, 4800, 9600, 15000, 320][(Math.random() * 6) | 0];
    this.entries.push({
      x: rand(w - 34, 34),
      y: -22,
      vy: lerp(132, 205, this.progress) * rand(1.1, 0.9),
      orphan,
      amt,
      dr: Math.random() < 0.5,
      wob: rand(TAU),
      dead: false,
      hit: false
    });
  }
  toast(x, y, text, color) {
    this.toasts.push({ x: clamp(x, 58, this.g.view.w - 58), y, text, color, t: 0 });
  }
  update(dt) {
    const g = this.g,
      w = g.view.w,
      h = g.view.h;
    this.t += dt;
    this.progress = clamp(this.t / this.duration, 0, 1);
    g.steer(dt, { minX: 56, maxX: w - 56, speed: 1050 });
    this.trayW = lerp(102, 86, this.progress);

    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      this.spawn();
      this.spawnIn = lerp(0.74, 0.5, this.progress) * (this.progress > 0.72 ? 0.78 : 1);
    }

    const trayY = g.player.y,
      half = this.trayW / 2;
    for (const e of this.entries) {
      e.y += e.vy * dt;
      e.wob += dt * 2.2;
      const ex = e.x + Math.sin(e.wob) * 5;
      if (!e.hit && e.y + 9 >= trayY && e.y - 9 <= trayY + 12 && Math.abs(ex - g.player.x) < half + 10) {
        e.hit = true;
        if (e.orphan) {
          this.count++;
          this.combo++;
          g.score += 25 + Math.min(30, this.combo * 3);
          this.toast(ex, trayY - 18, 'matched ' + e.amt.toLocaleString('en-IN'), C.mint);
          g.particles.burst(ex, trayY - 6, 10, C.mint, {
            speed: 130,
            life: 0.5,
            size: 1.9,
            dir: -Math.PI / 2,
            spread: 2
          });
          g.sfx.hop();
        } else {
          this.toast(ex, trayY - 18, 'already matched', C.coral);
          g.score = Math.max(0, g.score - 15);
          g.particles.burst(ex, trayY - 6, 6, C.coral, {
            speed: 110,
            life: 0.4,
            size: 1.6,
            dir: -Math.PI / 2,
            spread: 2
          });
          g.sfx.miss();
        }
        e.dead = true;
      }
      if (!e.hit && e.y > h + 14) {
        e.dead = true;
        if (e.orphan) {
          this.slipped++;
          this.hits++;
          this.combo = 0;
          g.damage('posted unchecked', h - 40);
        } else g.score += 4;
      }
    }
    this.entries = this.entries.filter((e) => !e.dead);
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter((t) => t.t < 1.1);
    if (this.t >= this.duration) {
      this.done = true;
      this.progress = 1;
    }
  }
  draw(ctx) {
    const w = this.g.view.w,
      h = this.g.view.h;
    grid(ctx, w, h, this.t * 90, 0.04);
    const rowH = 34,
      off = (this.t * 118) % rowH;
    ctx.strokeStyle = 'rgba(148,170,220,.075)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = TOP - rowH + off; y < h; y += rowH) {
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(w, Math.round(y) + 0.5);
    }
    ctx.stroke();
    label(ctx, 'journal / live', 14, TOP + 12, { size: 8.5, color: 'rgba(148,170,220,.35)', spacing: 1.4 });

    for (const e of this.entries) {
      const x = e.x + Math.sin(e.wob) * 5,
        bw = 50,
        bh = 21;
      if (e.orphan) {
        ctx.save();
        ctx.globalAlpha = 0.28 + 0.22 * Math.sin(e.wob * 2.4);
        ctx.strokeStyle = C.amber;
        ctx.lineWidth = 1;
        rrect(ctx, x - bw / 2 - 4, e.y - bh / 2 - 4, bw + 8, bh + 8, 8);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = e.orphan ? 'rgba(245,181,68,.14)' : 'rgba(52,211,153,.04)';
      rrect(ctx, x - bw / 2, e.y - bh / 2, bw, bh, 5);
      ctx.fill();
      ctx.strokeStyle = e.orphan ? C.amber : 'rgba(52,211,153,.28)';
      ctx.lineWidth = 1;
      rrect(ctx, x - bw / 2 + 0.5, e.y - bh / 2 + 0.5, bw - 1, bh - 1, 5);
      ctx.stroke();
      label(
        ctx,
        (e.dr ? 'DR ' : 'CR ') + (e.amt >= 1000 ? Math.round(e.amt / 1000) + 'k' : e.amt),
        x,
        e.y + 0.5,
        { size: 9, color: e.orphan ? '#ffd79a' : 'rgba(160,215,195,.55)', align: 'center', spacing: 0.3 }
      );
    }

    const y = this.g.player.y,
      half = this.trayW / 2,
      x = this.g.player.x;
    ctx.save();
    const gl = ctx.createRadialGradient(x, y + 4, 0, x, y + 4, half + 26);
    gl.addColorStop(0, 'rgba(59,130,246,.22)');
    gl.addColorStop(1, 'rgba(59,130,246,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(x - half - 30, y - 24, (half + 30) * 2, 64);
    ctx.strokeStyle = 'rgba(127,176,255,.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - half, y + 6);
    ctx.lineTo(x + half, y + 6);
    ctx.lineTo(x + half * 0.6, y + 30);
    ctx.lineTo(x - half * 0.6, y + 30);
    ctx.closePath();
    ctx.stroke();
    const grd = ctx.createLinearGradient(x - half, 0, x + half, 0);
    grd.addColorStop(0, 'rgba(59,130,246,.4)');
    grd.addColorStop(0.5, '#dbeafe');
    grd.addColorStop(1, 'rgba(59,130,246,.4)');
    ctx.fillStyle = grd;
    rrect(ctx, x - half, y, this.trayW, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#eaf2ff';
    rrect(ctx, x - half - 3, y - 3, 3, 12, 1.5);
    ctx.fill();
    rrect(ctx, x + half, y - 3, 3, 12, 1.5);
    ctx.fill();
    ctx.restore();
    label(ctx, 'reconciler', x, y + 34, {
      size: 8.5,
      color: 'rgba(127,176,255,.45)',
      align: 'center',
      spacing: 1.6
    });

    for (const t of this.toasts) {
      ctx.globalAlpha = Math.max(0, 1 - t.t / 1.1);
      label(ctx, t.text, t.x, t.y - t.t * 26, { size: 10, color: t.color, align: 'center', spacing: 0.4 });
      ctx.globalAlpha = 1;
    }
  }
}

/* level 3 - CodeMind: the query walks a call chain across files. */
export class TraceLevel extends Level {
  static project = 'codemind';
  constructor(g) {
    super(g);
    this.id = 3;
    this.name = 'TRACE';
    this.project = 'codemind';
    this.duration = 30;
    this.stats = [
      ['symbols traced', 'count'],
      ['files crossed', 'files']
    ];
  }
  reset() {
    const g = this.g;
    this.t = 0;
    this.done = false;
    this.progress = 0;
    this.count = 0;
    this.hits = 0;
    this.scroll = 0;
    this.hops = [];
    this.nextHop = 260;
    this.outside = 0;
    this.files = 0;
    this.filesSeen = new Set();
    this.combo = 0;
    this.seed = rand(100);
    g.player.x = g.view.w / 2;
    g.player.y = g.view.h * 0.66;
  }
  center(s) {
    const w = this.g.view.w,
      p = this.progress;
    return (
      w / 2 +
      Math.sin((s + this.seed) * 0.0041) * w * (0.14 + p * 0.07) +
      Math.sin((s + this.seed) * 0.0094 + 1.7) * w * 0.07
    );
  }
  half(s) {
    const w = this.g.view.w,
      p = this.progress;
    return lerp(w * 0.29, w * 0.135, p) * (p > 0.7 ? 0.93 : 1) * (1 + 0.09 * Math.sin(s * 0.017));
  }
  update(dt) {
    const g = this.g,
      w = g.view.w,
      h = g.view.h;
    this.t += dt;
    this.progress = clamp(this.t / this.duration, 0, 1);
    const speed = 300 + this.progress * 190;
    this.scroll += speed * dt;
    g.steer(dt, { minX: 12, maxX: w - 12, speed: 900 });

    const py = g.player.y;
    const sP = this.scroll + (h - py);
    const cx = this.center(sP),
      hw = this.half(sP),
      dx = g.player.x - cx;

    if (Math.abs(dx) > hw - g.player.r * 0.4) {
      this.outside += dt;
      if (this.outside > 0.32 && g.damage('trace lost', py)) {
        this.outside = 0;
        this.combo = 0;
      }
      g.player.x = lerp(g.player.x, cx + Math.sign(dx) * (hw - g.player.r - 2), Math.min(1, dt * 6));
    } else {
      this.outside = Math.max(0, this.outside - dt * 2);
    }

    while (this.nextHop < this.scroll + h + 240) {
      this.hops.push({
        s: this.nextHop,
        got: false,
        name: pick([
          'Reconcile()',
          'journal.post',
          'trace_call',
          'shard.route',
          'ledger.balance',
          'symbols.index',
          'bm25.merge',
          'outbox.flush',
          'webhook.verify'
        ]),
        file: pick([
          'ledger.py',
          'journal.py',
          'routes.py',
          'shard.go',
          'bm25.go',
          'symbols.py',
          'trace.ts',
          'outbox.py'
        ])
      });
      this.nextHop += rand(200, 150);
    }
    for (const hop of this.hops) {
      if (hop.got) continue;
      const y = h - (hop.s - this.scroll),
        hx = this.center(hop.s);
      if (Math.abs(y - py) < 20 && Math.abs(g.player.x - hx) < 22) {
        hop.got = true;
        this.count++;
        this.combo++;
        g.score += 20 + Math.min(20, this.combo * 2);
        this.filesSeen.add(hop.file);
        this.files = this.filesSeen.size;
        g.particles.burst(hx, y, 9, C.amber, { speed: 140, life: 0.5, size: 1.9 });
        g.sfx.hop();
      }
    }
    this.hops = this.hops.filter((hp) => h - (hp.s - this.scroll) < h + 40);
    if (this.t >= this.duration) {
      this.done = true;
      this.progress = 1;
    }
  }
  draw(ctx) {
    const w = this.g.view.w,
      h = this.g.view.h,
      step = 7;
    const L = [],
      R = [],
      MID = [];
    for (let y = -step; y <= h + step; y += step) {
      const s = this.scroll + (h - y),
        cx = this.center(s),
        hw = this.half(s);
      L.push([cx - hw, y]);
      R.push([cx + hw, y]);
      MID.push([cx, y]);
    }
    ctx.fillStyle = '#06080f';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.strokeStyle = 'rgba(148,170,220,.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -h; x < w + h; x += 16) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x - h, h);
    }
    ctx.stroke();
    ctx.restore();

    // the traced corridor
    ctx.beginPath();
    ctx.moveTo(L[0][0], L[0][1]);
    for (const p of L) ctx.lineTo(p[0], p[1]);
    for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
    ctx.closePath();
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, 'rgba(59,130,246,.20)');
    grd.addColorStop(0.55, 'rgba(59,130,246,.10)');
    grd.addColorStop(1, 'rgba(59,130,246,.04)');
    ctx.fillStyle = grd;
    ctx.fill();
    ctx.save();
    for (const band of [
      [58, 0.035],
      [34, 0.045],
      [16, 0.055]
    ]) {
      ctx.strokeStyle = 'rgba(59,130,246,' + band[1] + ')';
      ctx.lineWidth = band[0];
      ctx.beginPath();
      ctx.moveTo(MID[0][0], MID[0][1]);
      for (const p of MID) ctx.lineTo(p[0], p[1]);
      ctx.stroke();
    }
    ctx.restore();

    // edges
    for (const side of [L, R]) {
      ctx.beginPath();
      ctx.moveTo(side[0][0], side[0][1]);
      for (const p of side) ctx.lineTo(p[0], p[1]);
      ctx.strokeStyle = 'rgba(59,130,246,.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(127,176,255,.85)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    // centerline dashes + tick marks
    ctx.save();
    ctx.setLineDash([2, 9]);
    ctx.strokeStyle = 'rgba(127,176,255,.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MID[0][0], MID[0][1]);
    for (const p of MID) ctx.lineTo(p[0], p[1]);
    ctx.stroke();
    ctx.restore();

    // node rings along the chain
    const spacing = 74;
    const start = Math.ceil(this.scroll / spacing) * spacing;
    for (let s = start; s < this.scroll + h + 40; s += spacing) {
      const y = h - (s - this.scroll),
        cx = this.center(s);
      ctx.strokeStyle = 'rgba(127,176,255,.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, y, 6, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(127,176,255,.35)';
      ctx.beginPath();
      ctx.arc(cx, y, 1.6, 0, TAU);
      ctx.fill();
    }

    for (const hop of this.hops) {
      const y = h - (hop.s - this.scroll);
      if (y < TOP - 20 || y > h + 20) continue;
      const x = this.center(hop.s);
      if (hop.got) {
        ctx.strokeStyle = 'rgba(52,211,153,.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, TAU);
        ctx.stroke();
        continue;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(245,181,68,.16)';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeStyle = C.amber;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
      glowDot(ctx, x, y, 1.6, C.amber, 0.7);
      label(ctx, hop.name, x + 13, y, { size: 8.5, color: 'rgba(245,181,68,.6)', spacing: 0.3 });
    }
  }
}

export const LEVELS = [RouteLevel, ReconcileLevel, TraceLevel];
