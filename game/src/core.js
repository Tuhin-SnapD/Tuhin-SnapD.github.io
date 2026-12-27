// Small shared runtime: canvas view, input, sound, particles, drawing helpers.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 1, b = 0) => b + Math.random() * (a - b);
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];

export const C = {
  ink: '#070a18',
  panel: '#0b1124',
  blue: '#3b82f6',
  blueLt: '#7fb0ff',
  amber: '#f5b544',
  mint: '#34d399',
  coral: '#f87171',
  text: '#e9edf9',
  muted: '#93a4bf',
  dim: '#5f6d8c'
};
export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.resize();
    addEventListener('resize', () => this.resize(), { passive: true });
    addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));
  }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const wPx = Math.max(1, r.width);
    const hPx = Math.max(1, r.height);
    // Everything in the game is drawn in units tuned for a phone: a 10px label
    // is a 10px label whatever the stage is. Full-bleed on a desktop that left
    // the HUD, the cards and the marker at phone size inside a window three
    // times as wide, so the coordinate space now grows with the stage and every
    // drawing call keeps working in the same units it always did.
    const k = clamp(wPx / 1100, 1, 1.5);
    this.k = k;
    this.dpr = dpr;
    this.w = wPx / k;
    this.h = hPx / k;
    this.canvas.width = Math.round(wPx * dpr);
    this.canvas.height = Math.round(hPx * dpr);
    this.ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
    this.ctx.textBaseline = 'middle';
    document.documentElement.style.setProperty('--k', String(k));
  }
}

export class Input {
  constructor(view) {
    this.view = view;
    this.down = false;
    this.x = 0;
    this.y = 0;
    this.grab = 0;
    this.hasPointer = false;
    this.targetX = null;
    this.keys = new Set();
    this.onTap = null;
    const el = view.canvas;
    // Pointer positions arrive in CSS px; the game thinks in design units.
    const pos = (e) => {
      const r = el.getBoundingClientRect();
      const k = this.view.k || 1;
      return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
    };
    el.addEventListener(
      'pointerdown',
      (e) => {
        const p = pos(e);
        this.down = true;
        this.hasPointer = true;
        this.x = p.x;
        this.y = p.y;
        this.targetX = p.x;
        this.grab = 0;
        el.setPointerCapture?.(e.pointerId);
        this.onTap?.(p);
      },
      { passive: true }
    );
    el.addEventListener(
      'pointermove',
      (e) => {
        // Hover steers as well as drag: on a desktop nobody holds the button
        // down to see whether a thing responds, so a canvas that ignores the
        // pointer reads as broken.
        const p = pos(e);
        this.x = p.x;
        this.y = p.y;
        this.targetX = p.x;
      },
      { passive: true }
    );
    const up = () => {
      this.down = false;
    };
    el.addEventListener('pointerup', up, { passive: true });
    el.addEventListener('pointercancel', up, { passive: true });
    el.addEventListener('pointerleave', up, { passive: true });
    if (!window.PointerEvent) {
      const tp = (t) => {
        const r = el.getBoundingClientRect();
        return { x: t.clientX - r.left, y: t.clientY - r.top };
      };
      el.addEventListener(
        'touchstart',
        (e) => {
          const p = tp(e.touches[0]);
          this.down = true;
          this.hasPointer = true;
          this.x = p.x;
          this.y = p.y;
          this.targetX = p.x;
          this.grab = 0;
          this.onTap?.(p);
          e.preventDefault();
        },
        { passive: false }
      );
      el.addEventListener(
        'touchmove',
        (e) => {
          if (!this.down) return;
          const p = tp(e.touches[0]);
          this.x = p.x;
          this.y = p.y;
          this.targetX = p.x;
          e.preventDefault();
        },
        { passive: false }
      );
      const tend = () => {
        this.down = false;
      };
      el.addEventListener('touchend', tend, { passive: true });
      el.addEventListener('touchcancel', tend, { passive: true });
    }
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
      this.onKey?.(k, e);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => {
      this.keys.clear();
      this.down = false;
    });
  }
  axis() {
    let d = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) d -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) d += 1;
    return d;
  }
}

// Tiny synth: every sound is generated, so the page makes no network requests.
export class Sfx {
  constructor() {
    this.on = localStorage.getItem('pr-sound') !== 'off';
    this.ac = null;
  }
  ensure() {
    try {
      if (!this.ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ac = new AC();
      }
      if (this.ac.state === 'suspended') this.ac.resume();
      return this.ac;
    } catch (e) {
      this.ac = null;
      return null;
    }
  }
  set on_(v) {
    this.on = v;
  }
  toggle() {
    this.on = !this.on;
    localStorage.setItem('pr-sound', this.on ? 'on' : 'off');
    if (this.on) {
      this.ensure();
      this.ui();
    }
    return this.on;
  }
  tone({ f = 440, f2 = null, dur = 0.12, type = 'sine', gain = 0.1, at = 0 }) {
    if (!this.on) return;
    const ac = this.ensure();
    if (!ac) return;
    const t0 = ac.currentTime + at;
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
  noise({ dur = 0.16, gain = 0.09, lp = 900 } = {}) {
    if (!this.on) return;
    const ac = this.ensure();
    if (!ac) return;
    const n = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = ac.createBufferSource();
    s.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lp;
    const g = ac.createGain();
    g.gain.value = gain;
    s.connect(f).connect(g).connect(ac.destination);
    s.start();
  }
  ui() {
    this.tone({ f: 520, f2: 720, dur: 0.07, type: 'triangle', gain: 0.05 });
  }
  pass(combo = 1) {
    const f = 600 + Math.min(12, combo) * 38;
    this.tone({ f, f2: f * 1.5, dur: 0.09, type: 'sine', gain: 0.07 });
  }
  hop() {
    this.tone({ f: 880, f2: 1320, dur: 0.1, type: 'triangle', gain: 0.07 });
  }
  hit() {
    this.noise({ dur: 0.2, gain: 0.1, lp: 700 });
    this.tone({ f: 150, f2: 60, dur: 0.18, type: 'sine', gain: 0.09 });
  }
  miss() {
    this.tone({ f: 240, f2: 150, dur: 0.1, type: 'sine', gain: 0.05 });
  }
  win() {
    [523, 659, 784, 1046].forEach((f, i) =>
      this.tone({ f, dur: 0.16, type: 'triangle', gain: 0.06, at: i * 0.085 })
    );
  }
  over() {
    [440, 349, 261].forEach((f, i) => this.tone({ f, dur: 0.22, type: 'sine', gain: 0.07, at: i * 0.12 }));
  }
}

export class Particles {
  constructor(max = 220) {
    this.list = [];
    this.max = max;
  }
  burst(x, y, n, color, opts = {}) {
    const { speed = 170, life = 0.6, size = 2.2, spread = TAU, dir = 0, gravity = 0 } = opts;
    for (let i = 0; i < n; i++) {
      if (this.list.length >= this.max) break;
      const a = dir + rand(spread / 2, -spread / 2);
      const v = rand(speed, speed * 0.25);
      this.list.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        t: 0,
        life: rand(life, life * 0.5),
        color,
        size: rand(size, size * 0.5),
        gravity
      });
    }
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 1 - 1.6 * dt;
      p.vy *= 1 - 1.6 * dt;
      if (p.t >= p.life) this.list.splice(i, 1);
    }
  }
  draw(ctx) {
    for (const p of this.list) {
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// ---- drawing helpers -------------------------------------------------------
export function rrect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
export function label(
  ctx,
  text,
  x,
  y,
  { size = 10, color = C.dim, align = 'left', weight = 500, spacing = 0 } = {}
) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${MONO}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  ctx.fillText(text, x, y);
  ctx.restore();
}
export function glowDot(ctx, x, y, r, color, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color + '55');
  g.addColorStop(1, color + '00');
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}
export function grid(ctx, w, h, off, alpha = 0.055, step = 44) {
  ctx.save();
  ctx.strokeStyle = `rgba(148,170,220,${alpha})`;
  ctx.lineWidth = 1;
  const y0 = -((off % step) + step) % step;
  ctx.beginPath();
  for (let y = y0; y < h + step; y += step) {
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(w, Math.round(y) + 0.5);
  }
  for (let x = 0; x < w + step; x += step) {
    ctx.moveTo(Math.round(x) + 0.5, 0);
    ctx.lineTo(Math.round(x) + 0.5, h);
  }
  ctx.stroke();
  ctx.restore();
}
