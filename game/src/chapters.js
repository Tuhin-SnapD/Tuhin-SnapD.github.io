import { C, TAU, clamp, lerp, rand, pick, rrect, label, glowDot, grid } from './core.js';

export const TOP = 66; // HUD reserve
export const BOTTOM = 46; // timeline reserve

class Ch {
  constructor(g) {
    this.g = g;
    this.t = 0;
    this.progress = 0;
    this.done = false;
    this.stumbles = 0;
  }
  get w() {
    return this.g.view.w;
  }
  get h() {
    return this.g.view.h;
  }
  get floor() {
    return this.h - BOTTOM;
  }
  get top() {
    return TOP;
  }
  stumble() {
    this.stumbles++;
    this.g.shake = 1;
    this.g.sfx.hit();
  }
  update(dt) {
    this.t += dt;
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    if (this.t >= this.cfg.duration) this.done = true;
  }
  // shared: steer with a floor/ceiling
  move(dt, opts = {}) {
    this.g.steer(dt, { minX: 12, maxX: this.w - 12, speed: 900, ...opts });
  }
}

/* 1 - Boisar, 2001. A single point in the dark; touch a light and it stays. */
export class FirstLight extends Ch {
  constructor(g) {
    super(g);
    this.cfg = { duration: 13 };
  }
  reset() {
    this.t = 0;
    this.done = false;
    this.stumbles = 0;
    this.lights = [];
    this.next = 0.4;
    this.lit = 0;
    this.g.player.x = this.w / 2;
    this.g.player.y = this.h * 0.55;
  }
  update(dt) {
    this.move(dt);
    this.next -= dt;
    if (this.next <= 0 && this.lights.length < 26) {
      this.lights.push({
        x: rand(this.w - 30, 30),
        y: rand(this.floor - 20, TOP + 20),
        on: 0,
        r: rand(2.6, 1.6)
      });
      this.next = rand(0.5, 0.22);
    }
    for (const l of this.lights) {
      if (l.on) {
        l.on = Math.min(1, l.on + dt * 2);
        continue;
      }
      if ((l.x - this.g.player.x) ** 2 + (l.y - this.g.player.y) ** 2 < 26 * 26) {
        l.on = 0.01;
        this.lit++;
        this.g.particles.burst(l.x, l.y, 5, C.blueLt, { speed: 60, life: 0.5, size: 1.4 });
        this.g.sfx.pass(1 + this.lit * 0.2);
      }
    }
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    this.t += dt;
    if (this.t >= this.cfg.duration) this.done = true;
  }
  draw(ctx) {
    const w = this.w,
      h = this.h;
    grid(ctx, w, h, this.t * 6, 0.03);
    for (const l of this.lights) {
      if (l.on) {
        glowDot(ctx, l.x, l.y, l.r * 1.4, '#9cc4ff', 0.55 * l.on);
        ctx.fillStyle = 'rgba(190,220,255,' + 0.75 * l.on + ')';
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.r, 0, TAU);
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(148,170,220,.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.r + 1.5, 0, TAU);
        ctx.stroke();
      }
    }
  }
}

/* 2 - Pune. One year somewhere new: stay near the light that knows the way. */
export class Follow extends Ch {
  constructor(g) {
    super(g);
    this.cfg = { duration: 14 };
  }
  reset() {
    this.t = 0;
    this.done = false;
    this.stumbles = 0;
    this.settle = 0.25;
    this.guide = { x: this.w / 2, y: this.h * 0.45, t: 0 };
    this.g.player.x = this.w / 2;
    this.g.player.y = this.h * 0.45;
  }
  update(dt) {
    this.move(dt);
    const gd = this.guide;
    gd.t += dt;
    gd.x = this.w / 2 + Math.sin(gd.t * 0.9) * this.w * 0.3;
    gd.y = this.h * 0.45 + Math.sin(gd.t * 1.37 + 1) * this.h * 0.16;
    const d = Math.hypot(gd.x - this.g.player.x, gd.y - this.g.player.y);
    const near = d < 62;
    this.settle = clamp(this.settle + (near ? dt * 0.28 : -dt * 0.2), 0, 1);
    if (near && Math.random() < dt * 8)
      this.g.particles.burst(gd.x, gd.y, 1, C.blueLt, { speed: 30, life: 0.6, size: 1.2 });
    this.t += dt;
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    if (this.t >= this.cfg.duration) this.done = true;
  }
  draw(ctx) {
    const w = this.w,
      h = this.h;
    grid(ctx, w, h, this.t * 20, 0.035);
    // two skylines, left and right, drifting
    // A silhouette skyline rather than nine flat bars: uneven widths, a lit
    // roofline, and a body dark enough to stay behind the playfield.
    for (let i = 0; i < 9; i++) {
      const bw = w / 9,
        bx = i * bw + ((i * 13) % 9),
        bh = 34 + ((i * 37) % 74),
        wd = bw - 6 - ((i * 7) % 14);
      const g = ctx.createLinearGradient(0, this.floor - bh, 0, this.floor);
      g.addColorStop(0, 'rgba(26,36,68,.55)');
      g.addColorStop(1, 'rgba(12,17,34,.35)');
      ctx.fillStyle = g;
      ctx.fillRect(bx, this.floor - bh, wd, bh);
      ctx.fillStyle = 'rgba(127,176,255,.16)';
      ctx.fillRect(bx, this.floor - bh, wd, 1);
    }
    const gd = this.guide;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(this.t * 3);
    glowDot(ctx, gd.x, gd.y, 3, '#9cc4ff', 0.9);
    ctx.restore();
    ctx.strokeStyle = 'rgba(127,176,255,.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.arc(gd.x, gd.y, 62, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/* 3 - Kamala Niketan. Six years of school: spell the name on the board. */
export class SpellName extends Ch {
  constructor(g) {
    super(g);
    this.cfg = { duration: 15 };
    this.word = 'KAMALA';
  }
  reset() {
    this.t = 0;
    this.done = false;
    this.stumbles = 0;
    this.i = 0;
    this.letters = [];
    this.next = 0.5;
    this.g.player.x = this.w / 2;
    this.g.player.y = this.floor - 54;
  }
  update(dt) {
    this.move(dt, { minX: 26, maxX: this.w - 26 });
    this.next -= dt;
    if (this.next <= 0) {
      const need = this.word[this.i] || 'X';
      const wrong = pick('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.replace(need, '').split(''));
      const ch = Math.random() < 0.45 ? need : wrong;
      this.letters.push({ ch, x: rand(this.w - 30, 30), y: TOP + 10, vy: rand(95, 70), hit: false });
      this.next = rand(0.62, 0.34);
    }
    const p = this.g.player;
    for (const l of this.letters) {
      l.y += l.vy * dt;
      if (l.hit) continue;
      if (Math.abs(l.x - p.x) < 22 && Math.abs(l.y - p.y) < 20) {
        l.hit = true;
        if (l.ch === this.word[this.i]) {
          this.i++;
          this.g.score += 20;
          this.g.particles.burst(l.x, l.y, 7, this.cfg.accent, { speed: 110, life: 0.5, size: 1.8 });
          this.g.sfx.pass(1 + this.i);
        } else {
          this.stumble();
        }
      }
    }
    this.letters = this.letters.filter((l) => l.y < this.floor + 30 && !l.hit);
    this.t += dt;
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    if (this.t >= this.cfg.duration) this.done = true;
  }
  draw(ctx) {
    const w = this.w;
    // blackboard
    ctx.fillStyle = 'rgba(16,28,26,.72)';
    rrect(ctx, 18, TOP + 8, w - 36, 74, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,170,220,.18)';
    ctx.lineWidth = 1;
    rrect(ctx, 18.5, TOP + 8.5, w - 37, 73, 8);
    ctx.stroke();
    let x = 34;
    for (let i = 0; i < this.word.length; i++) {
      const got = i < this.i;
      ctx.font = '600 30px ui-monospace, monospace';
      ctx.fillStyle = got ? '#dbeafe' : 'rgba(148,170,220,.22)';
      ctx.fillText(this.word[i], x, TOP + 56);
      if (got) {
        ctx.fillStyle = 'rgba(219,234,254,.18)';
        ctx.fillRect(x - 3, TOP + 68, 24, 2);
      }
      x += 30;
    }
    // One line saying what the falling letters are for. Without it the board
    // reads as rendering noise.
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(147,164,191,.9)';
    ctx.fillText('COLLECT THE LETTERS IN ORDER · STEER INTO THEM', 20, TOP + 100);
    for (const l of this.letters) {
      ctx.font = '600 20px ui-monospace, monospace';
      ctx.fillStyle = l.ch === this.word[this.i] ? '#e9edf9' : 'rgba(148,170,220,.5)';
      ctx.textAlign = 'center';
      ctx.fillText(l.ch, l.x, l.y);
      ctx.textAlign = 'left';
    }
  }
}

/* 4 - Bharuch. Stepping stones across the Narmada: hop when the next one comes. */
export class Hop extends Ch {
  constructor(g) {
    super(g);
    this.cfg = { duration: 15 };
  }
  reset() {
    this.t = 0;
    this.done = false;
    this.stumbles = 0;
    this.stones = [];
    this.next = 0;
    this.g.player.x = this.w / 2;
    this.g.player.y = this.floor - 40;
    for (let i = 0; i < 4; i++) this.stones.push({ x: this.w / 2, y: this.floor - 40 - i * 90, r: 26 });
  }
  update(dt) {
    this.move(dt, { minX: 40, maxX: this.w - 40 });
    const p = this.g.player;
    for (const s of this.stones) s.y += 58 * dt;
    this.stones = this.stones.filter((s) => s.y < this.floor + 60);
    if (!this.stones.length || this.stones[this.stones.length - 1].y < this.floor - 150) {
      this.stones.push({ x: rand(this.w - 50, 50), y: this.floor - 260, r: 26 });
    }
    // stand on the nearest stone under the player
    let on = null;
    for (const s of this.stones) if (Math.abs(s.y - p.y) < 26 && Math.abs(s.x - p.x) < s.r + 6) on = s;
    if (on) {
      p.y = on.y;
      this.safe = true;
    } else {
      p.y = lerp(p.y, this.floor - 40, Math.min(1, dt * 6));
      if (this.safe) {
        this.safe = false;
        this.stumble();
      }
    }
    this.t += dt;
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    if (this.t >= this.cfg.duration) this.done = true;
  }
  draw(ctx) {
    const w = this.w;
    ctx.fillStyle = 'rgba(10,24,40,.55)';
    ctx.fillRect(0, TOP, w, this.floor - TOP);
    ctx.strokeStyle = 'rgba(127,176,255,.10)';
    ctx.lineWidth = 1;
    for (let y = TOP + ((this.t * 58) % 22); y < this.floor; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (const s of this.stones) {
      ctx.fillStyle = 'rgba(28,38,74,.95)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r, s.r * 0.42, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148,170,220,.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

/* 5 - Vadodara at fifteen. Keep up with the pack. */
export class Corridor extends Ch {
  constructor(g) {
    super(g);
    this.cfg = { duration: 16 };
  }
  reset() {
    this.t = 0;
    this.done = false;
    this.stumbles = 0;
    this.scroll = 0;
    this.outside = 0;
    this.seed = rand(50);
    this.g.player.x = this.w / 2;
    this.g.player.y = this.h * 0.62;
  }
  center(s) {
    const w = this.w,
      p = this.progress;
    return (
      w / 2 +
      Math.sin((s + this.seed) * 0.0052) * w * (0.13 + p * 0.06) +
      Math.sin((s + this.seed) * 0.011 + 1.3) * w * 0.06
    );
  }
  half(s) {
    const w = this.w,
      p = this.progress;
    return lerp(w * 0.3, w * 0.14, p);
  }
  update(dt) {
    this.move(dt);
    this.scroll += (300 + this.progress * 120) * dt;
    const p = this.g.player,
      s = this.scroll + (this.h - p.y),
      cx = this.center(s),
      hw = this.half(s);
    if (Math.abs(p.x - cx) > hw - p.r * 0.4) {
      this.outside += dt;
      if (this.outside > 0.3) {
        this.outside = 0;
        this.stumble();
      }
      p.x = lerp(p.x, cx + Math.sign(p.x - cx) * (hw - p.r - 2), Math.min(1, dt * 6));
    } else this.outside = Math.max(0, this.outside - dt * 2);
    this.t += dt;
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    if (this.t >= this.cfg.duration) this.done = true;
  }
  draw(ctx) {
    const w = this.w,
      h = this.h,
      step = 8;
    const L = [],
      R = [];
    for (let y = TOP - step; y <= this.floor + step; y += step) {
      const s = this.scroll + (this.h - y),
        cx = this.center(s),
        hw = this.half(s);
      L.push([cx - hw, y]);
      R.push([cx + hw, y]);
    }
    ctx.beginPath();
    ctx.moveTo(L[0][0], L[0][1]);
    for (const q of L) ctx.lineTo(q[0], q[1]);
    for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
    ctx.closePath();
    const grd = ctx.createLinearGradient(0, TOP, 0, this.floor);
    grd.addColorStop(0, 'rgba(167,139,250,.16)');
    grd.addColorStop(1, 'rgba(167,139,250,.05)');
    ctx.fillStyle = grd;
    ctx.fill();
    for (const side of [L, R]) {
      ctx.beginPath();
      ctx.moveTo(side[0][0], side[0][1]);
      for (const q of side) ctx.lineTo(q[0], q[1]);
      ctx.strokeStyle = 'rgba(167,139,250,.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

/* 6 - FIITJEE. The attempt: catch what you can, and the door still closes. */
export class CatchExam extends Ch {
  constructor(g) {
    super(g);
    this.cfg = { duration: 16 };
  }
  reset() {
    this.t = 0;
    this.done = false;
    this.stumbles = 0;
    this.pages = [];
    this.next = 0.3;
    this.caught = 0;
    this.g.player.x = this.w / 2;
    this.g.player.y = this.floor - 22;
    this.trayW = 74;
  }
  update(dt) {
    this.move(dt, { minX: 40, maxX: this.w - 40 });
    this.next -= dt;
    if (this.next <= 0) {
      this.pages.push({ x: rand(this.w - 30, 30), y: TOP + 6, vy: rand(150, 110), hit: false });
      this.next = rand(0.42, 0.24);
    }
    const p = this.g.player;
    for (const s of this.pages) {
      s.y += s.vy * dt;
      if (!s.hit && s.y > p.y - 12 && s.y < p.y + 14 && Math.abs(s.x - p.x) < this.trayW / 2) {
        s.hit = true;
        this.caught++;
        this.g.score += 12;
        this.g.particles.burst(s.x, s.y, 4, '#f87171', { speed: 80, life: 0.4, size: 1.4 });
        this.g.sfx.pass(1);
      }
      if (!s.hit && s.y > this.floor) {
        s.hit = true;
      }
    }
    this.pages = this.pages.filter((s) => !s.hit);
    this.t += dt;
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    if (this.t >= this.cfg.duration) this.done = true;
  }
  draw(ctx) {
    const p = this.g.player,
      half = this.trayW / 2;
    for (const s of this.pages) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(0.2);
      ctx.fillStyle = 'rgba(226,232,244,.85)';
      ctx.fillRect(-7, -9, 14, 18);
      ctx.strokeStyle = 'rgba(120,140,170,.6)';
      ctx.lineWidth = 0.8;
      for (let i = -6; i < 7; i += 4) {
        ctx.beginPath();
        ctx.moveTo(-5, i);
        ctx.lineTo(5, i);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(248,113,113,.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - half, p.y);
    ctx.lineTo(p.x + half, p.y);
    ctx.stroke();
  }
}

/* 7 - VIT Vellore. ECE to CSE to the whole stack: catch the next token. */
export class TrackSwitch extends Ch {
  constructor(g) {
    super(g);
    this.cfg = { duration: 17 };
    this.seq = ['ECE', 'BIO', 'CSE', 'UI', 'FE', 'API', 'DB', 'SHIP'];
  }
  reset() {
    this.t = 0;
    this.done = false;
    this.stumbles = 0;
    this.i = 0;
    this.tokens = [];
    this.next = 0.3;
    this.g.player.x = this.w / 2;
    this.g.player.y = this.floor - 26;
  }
  update(dt) {
    this.move(dt, { minX: 44, maxX: this.w - 44 });
    this.next -= dt;
    if (this.next <= 0) {
      const need = this.seq[this.i] || 'SHIP';
      const others = this.seq.filter((s) => s !== need);
      const lab = Math.random() < 0.5 ? need : pick(others);
      this.tokens.push({ lab, x: rand(this.w - 34, 34), y: TOP + 8, vy: rand(120, 88), hit: false });
      this.next = rand(0.5, 0.3);
    }
    const p = this.g.player;
    for (const k of this.tokens) {
      k.y += k.vy * dt;
      if (!k.hit && Math.abs(k.x - p.x) < 30 && Math.abs(k.y - p.y) < 18) {
        k.hit = true;
        if (k.lab === this.seq[this.i]) {
          this.i++;
          this.g.score += 25;
          this.g.particles.burst(k.x, k.y, 8, '#22d3ee', { speed: 120, life: 0.5, size: 1.8 });
          this.g.sfx.pass(1 + this.i);
        } else this.stumble();
      }
    }
    this.tokens = this.tokens.filter((k) => k.y < this.floor + 24 && !k.hit);
    this.t += dt;
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    if (this.t >= this.cfg.duration) this.done = true;
  }
  draw(ctx) {
    const p = this.g.player;
    for (const k of this.tokens) {
      const need = k.lab === this.seq[this.i];
      ctx.fillStyle = need ? 'rgba(34,211,238,.16)' : 'rgba(148,170,220,.07)';
      rrect(ctx, k.x - 24, k.y - 11, 48, 22, 6);
      ctx.fill();
      ctx.strokeStyle = need ? 'rgba(34,211,238,.85)' : 'rgba(148,170,220,.3)';
      ctx.lineWidth = 1;
      rrect(ctx, k.x - 23.5, k.y - 10.5, 47, 21, 6);
      ctx.stroke();
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.fillStyle = need ? '#d7f8ff' : 'rgba(190,205,230,.6)';
      ctx.textAlign = 'center';
      ctx.fillText(k.lab, k.x, k.y + 0.5);
      ctx.textAlign = 'left';
    }
    // the tray with the next label
    ctx.strokeStyle = 'rgba(34,211,238,.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 34, p.y);
    ctx.lineTo(p.x + 34, p.y);
    ctx.stroke();
    label(ctx, 'need ' + (this.seq[this.i] || 'SHIP'), p.x, p.y + 20, {
      size: 9,
      color: 'rgba(215,248,255,.7)',
      align: 'center',
      spacing: 1.4
    });
  }
}

/* 8 - GIFT City. The tick: press when the price is inside the fill band. */
export class Tick extends Ch {
  constructor(g) {
    super(g);
    this.cfg = { duration: 16 };
  }
  reset() {
    this.t = 0;
    this.done = false;
    this.stumbles = 0;
    this.px = 0.5;
    this.hist = [];
    this.band = 0.18;
    this.fills = 0;
    this.cool = 0;
    this.phase = rand(10);
    this.g.player.x = this.w / 2;
    this.g.player.y = this.floor - 30;
  }
  press() {
    if (this.cool > 0 || this.done) return;
    this.cool = 0.35;
    if (Math.abs(this.px - 0.5) < this.band) {
      this.fills++;
      this.g.score += 30;
      this.g.particles.burst(this.w * 0.72, this.h * 0.42, 10, '#60a5fa', {
        speed: 150,
        life: 0.5,
        size: 1.9
      });
      this.g.sfx.pass(1 + this.fills * 2);
    } else {
      this.stumble();
    }
  }
  update(dt) {
    this.move(dt, { minX: 20, maxX: this.w - 20 });
    this.phase += dt * (1.6 + this.progress * 1.4);
    const target = 0.5 + Math.sin(this.phase) * 0.3 + Math.sin(this.phase * 2.7) * 0.1;
    this.px = lerp(this.px, target, Math.min(1, dt * 6));
    this.hist.push(this.px);
    if (this.hist.length > 90) this.hist.shift();
    this.cool = Math.max(0, this.cool - dt);
    this.t += dt;
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    if (this.t >= this.cfg.duration) this.done = true;
  }
  draw(ctx) {
    const w = this.w,
      y0 = TOP + 20,
      y1 = this.floor - 20;
    const mapY = (v) => lerp(y1, y0, v);
    const bh = (y1 - y0) * this.band * 2;
    ctx.fillStyle = 'rgba(96,165,250,.10)';
    ctx.fillRect(0, mapY(0.5 + this.band), w, bh);
    ctx.strokeStyle = 'rgba(96,165,250,.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(0, mapY(0.5 + this.band));
    ctx.lineTo(w, mapY(0.5 + this.band));
    ctx.moveTo(0, mapY(0.5 - this.band));
    ctx.lineTo(w, mapY(0.5 - this.band));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    for (let i = 0; i < this.hist.length; i++) {
      const x = (i / 90) * w * 1.05,
        y = mapY(this.hist[i]);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = 'rgba(190,220,255,.9)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const px = (this.hist.length / 90) * w * 1.05,
      py = mapY(this.px);
    glowDot(ctx, px, py, 2.4, '#dbeafe', 0.9);
    ctx.fillStyle = '#dbeafe';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, TAU);
    ctx.fill();
    label(ctx, 'tap to fill', this.w / 2, this.floor - 8, {
      size: 9,
      color: 'rgba(190,220,255,.45)',
      align: 'center',
      spacing: 2
    });
  }
}

/* 9 - The low. Falling, then getting up: land, push off, climb. */
export class Climb extends Ch {
  constructor(g) {
    super(g);
    this.cfg = { duration: 18 };
  }
  reset() {
    this.t = 0;
    this.done = false;
    this.stumbles = 0;
    this.vy = 0;
    this.ledges = [];
    this.land = 0;
    this.g.player.x = this.w / 2;
    this.g.player.y = this.h * 0.4;
    const top = this.h * 0.44,
      bot = this.floor - 26,
      step = (bot - top) / 4;
    for (let i = 0; i < 5; i++) this.ledges.push({ x: this.sideX(i), y: top + i * step, w: rand(104, 70) });
  }
  sideX(i) {
    const base = i % 2 ? this.w * 0.68 : this.w * 0.32;
    return clamp(base + rand(-26, 26), 56, this.w - 56);
  }
  update(dt) {
    const p = this.g.player;
    this.move(dt, { minX: 30, maxX: this.w - 30 });
    this.vy += 980 * dt;
    p.y += this.vy * dt;
    for (const l of this.ledges) {
      if (this.vy > 0 && p.y > l.y && p.y < l.y + 26 && Math.abs(p.x - l.x) < l.w / 2) {
        p.y = l.y;
        this.vy = -560;
        this.land++;
        this.g.particles.burst(p.x, l.y, 10, '#9cc4ff', {
          speed: 130,
          life: 0.5,
          size: 1.8,
          dir: Math.PI / 2,
          spread: 2
        });
        this.g.sfx.pass(1 + this.land);
        l.y = -1000;
      }
      l.y -= 26 * dt;
    }
    if (this.ledges.every((l) => l.y < -60)) {
      this.ledges = Array.from({ length: 4 }, (_, i) => ({
        x: this.sideX(i),
        y: this.floor + rand(90, 20),
        w: rand(104, 70)
      }));
    }
    if (p.y > this.floor + 30) {
      p.y = this.floor + 30;
      this.vy = -560;
    }
    this.t += dt;
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    if (this.t >= this.cfg.duration) this.done = true;
  }
  draw(ctx) {
    const w = this.w,
      h = this.h;
    const light = clamp(this.progress * 1.4, 0, 1);
    const g2 = ctx.createLinearGradient(0, 0, 0, h);
    g2.addColorStop(0, 'rgba(120,160,220,' + (0.16 + light * 0.3) + ')');
    g2.addColorStop(0.55, 'rgba(6,8,15,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
    for (const l of this.ledges) {
      if (l.y < -40) continue;
      const lg = ctx.createLinearGradient(0, l.y, 0, l.y + 10);
      lg.addColorStop(0, 'rgba(150,180,230,.95)');
      lg.addColorStop(1, 'rgba(40,58,104,.95)');
      ctx.fillStyle = lg;
      rrect(ctx, l.x - l.w / 2, l.y, l.w, 10, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(230,240,255,.75)';
      rrect(ctx, l.x - l.w / 2 + 3, l.y, l.w - 6, 2, 1);
      ctx.fill();
    }
  }
}

/* 10 - PayU. The ledger: catch what does not match, leave what does. */
export class Ledger extends Ch {
  constructor(g) {
    super(g);
    this.cfg = { duration: 16 };
  }
  reset() {
    this.t = 0;
    this.done = false;
    this.stumbles = 0;
    this.entries = [];
    this.next = 0.4;
    this.caught = 0;
    this.g.player.x = this.w / 2;
    this.g.player.y = this.floor - 24;
    this.trayW = 92;
  }
  update(dt) {
    this.move(dt, { minX: 50, maxX: this.w - 50 });
    this.next -= dt;
    if (this.next <= 0) {
      const orphan = Math.random() < 0.55;
      this.entries.push({
        x: rand(this.w - 34, 34),
        y: TOP + 4,
        vy: rand(150, 110),
        orphan,
        amt: [320, 1200, 2400, 4800, 9600][(Math.random() * 5) | 0],
        hit: false
      });
      this.next = rand(0.6, 0.36);
    }
    const p = this.g.player;
    for (const e of this.entries) {
      e.y += e.vy * dt;
      if (!e.hit && e.y > p.y - 12 && e.y < p.y + 14 && Math.abs(e.x - p.x) < this.trayW / 2) {
        e.hit = true;
        if (e.orphan) {
          this.caught++;
          this.g.score += 26;
          this.g.particles.burst(e.x, p.y - 6, 8, '#34d399', {
            speed: 120,
            life: 0.5,
            size: 1.8,
            dir: -Math.PI / 2,
            spread: 2
          });
          this.g.sfx.pass(1 + this.caught);
        } else {
          this.stumble();
        }
      }
      if (!e.hit && e.y > this.floor) {
        e.hit = true;
        if (e.orphan) this.stumble();
      }
    }
    this.entries = this.entries.filter((e) => !e.hit);
    this.t += dt;
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    if (this.t >= this.cfg.duration) this.done = true;
  }
  draw(ctx) {
    const p = this.g.player,
      half = this.trayW / 2;
    for (const e of this.entries) {
      const col = e.orphan ? '#f5b544' : 'rgba(52,211,153,.45)';
      ctx.fillStyle = e.orphan ? 'rgba(245,181,68,.14)' : 'rgba(52,211,153,.05)';
      rrect(ctx, e.x - 25, e.y - 10, 50, 20, 5);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      rrect(ctx, e.x - 24.5, e.y - 9.5, 49, 19, 5);
      ctx.stroke();
      ctx.font = '500 9px ui-monospace, monospace';
      ctx.fillStyle = e.orphan ? '#ffd79a' : 'rgba(160,215,195,.5)';
      ctx.textAlign = 'center';
      ctx.fillText(e.amt >= 1000 ? Math.round(e.amt / 1000) + 'k' : e.amt, e.x, e.y + 0.5);
      ctx.textAlign = 'left';
    }
    const grd = ctx.createLinearGradient(p.x - half, 0, p.x + half, 0);
    grd.addColorStop(0, 'rgba(52,211,153,.3)');
    grd.addColorStop(0.5, '#d7ffe9');
    grd.addColorStop(1, 'rgba(52,211,153,.3)');
    ctx.fillStyle = grd;
    rrect(ctx, p.x - half, p.y, this.trayW, 5, 2.5);
    ctx.fill();
  }
}

/* 11 - Bengaluru, now. An ascent: gates, and a skyline that keeps rising. */
export class Ascent extends Ch {
  constructor(g) {
    super(g);
    this.cfg = { duration: 17 };
  }
  reset() {
    this.t = 0;
    this.done = false;
    this.stumbles = 0;
    this.gates = [];
    this.spawnIn = 0.4;
    this.speed = 300;
    this.g.player.x = this.w / 2;
    this.g.player.y = this.h * 0.7;
  }
  spawn() {
    const w = this.w,
      gw = lerp(w * 0.32, w * 0.22, this.progress);
    const gx = rand(w - gw / 2 - 16, gw / 2 + 16);
    const gate = { y: TOP - 26, h: 20, gaps: [{ x: gx, w: gw }], solids: [], counted: false };
    if (gx - gw / 2 > 0) gate.solids.push({ x: 0, w: gx - gw / 2 });
    if (gx + gw / 2 < w) gate.solids.push({ x: gx + gw / 2, w: w - (gx + gw / 2) });
    this.gates.push(gate);
  }
  update(dt) {
    const w = this.w;
    this.move(dt);
    this.speed = 300 + this.progress * 200;
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      this.spawn();
      this.spawnIn = lerp(0.95, 0.62, this.progress);
    }
    const p = this.g.player;
    for (const g of this.gates) {
      g.y += this.speed * dt;
      for (const s of g.solids) {
        if (s.w <= 0) continue;
        const nx = clamp(p.x, s.x, s.x + s.w),
          ny = clamp(p.y, g.y, g.y + g.h);
        if ((p.x - nx) ** 2 + (p.y - ny) ** 2 < p.r * p.r) {
          this.stumble();
          p.x = clamp(p.x < s.x + s.w / 2 ? s.x - p.r - 2 : s.x + s.w + p.r + 2, 12, w - 12);
        }
      }
      if (!g.counted && g.y > p.y + 4) {
        g.counted = true;
        this.g.score += 18;
        this.g.particles.burst(g.gaps[0].x, g.y, 4, '#f5b544', { speed: 70, life: 0.4, size: 1.6 });
        this.g.sfx.pass(1);
      }
    }
    this.gates = this.gates.filter((g) => g.y < this.floor + 40);
    this.t += dt;
    this.progress = clamp(this.t / this.cfg.duration, 0, 1);
    if (this.t >= this.cfg.duration) this.done = true;
  }
  draw(ctx) {
    for (const g of this.gates) {
      for (const s of g.solids) {
        if (s.w <= 0) continue;
        const fg = ctx.createLinearGradient(0, g.y, 0, g.y + g.h);
        fg.addColorStop(0, 'rgba(44,58,102,.95)');
        fg.addColorStop(1, 'rgba(20,28,58,.95)');
        ctx.fillStyle = fg;
        rrect(ctx, s.x, g.y, s.w, g.h, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(148,170,220,.45)';
        ctx.lineWidth = 1;
        rrect(ctx, s.x + 0.5, g.y + 0.5, s.w - 1, g.h - 1, 4);
        ctx.stroke();
      }
      const gap = g.gaps[0],
        gx = gap.x - gap.w / 2;
      ctx.fillStyle = 'rgba(245,181,68,.75)';
      ctx.fillRect(gx, g.y - 1, gap.w, 1.6);
      ctx.fillRect(gx, g.y + g.h - 0.6, gap.w, 1.6);
    }
  }
}

export const IMPL = {
  boisar: FirstLight,
  pune: Follow,
  kamala: SpellName,
  bharuch: Hop,
  vadodara: Corridor,
  fiitjee: CatchExam,
  vit: TrackSwitch,
  giftcity: Tick,
  low: Climb,
  payu: Ledger,
  now: Ascent
};
