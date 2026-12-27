import {
  View,
  Input,
  Sfx,
  Particles,
  clamp,
  lerp,
  rand,
  C,
  TAU,
  glowDot,
  label,
  MONO,
  grid
} from './core.js';
import { CHAPTERS, CLOSING, TITLE, TAGLINE } from './story.js';
import { IMPL, TOP, BOTTOM } from './chapters.js';
import { Art } from './art.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#game'),
  overlayEl = $('#overlay'),
  hud = $('#hud');
const barEl = $('#bar i'),
  lvlEl = $('#lvl'),
  lvlNameEl = $('#lvlname'),
  yearEl = $('#year'),
  stumblesEl = $('#stumbles');

const view = new View(canvas);
const input = new Input(view);
const sfx = new Sfx();
const particles = new Particles();
const art = new Art();

const G = {
  view,
  input,
  sfx,
  particles,
  art,
  state: 'title',
  index: 0,
  chapter: null,
  stumbles: 0,
  time: 0,
  shake: 0,
  fade: 0,
  autopilot: false,
  steered: false,
  playT: 0,
  steerT: -1,
  stamp: 0,
  lineT: 0,
  results: [],
  player: { x: 0, y: 0, r: 10, grab: 0, trail: [] }
};

// ---- movement --------------------------------------------------------------
G.autopilotTarget = () => {
  const ch = G.chapter,
    p = G.player;
  if (ch && ch.gates && ch.gates.length) {
    const ahead = ch.gates.filter((g) => g.y < p.y - 26).sort((a, b) => b.y - a.y)[0];
    if (ahead) return ahead.gaps[0].x;
  }
  return view.w / 2 + Math.sin(G.time * 0.8) * view.w * 0.14;
};
G.steer = (dt, o) => {
  const p = G.player;
  let target = null;
  if (input.targetX != null || input.axis()) {
    G.autopilot = false;
    if (!G.steered) {
      G.steered = true;
      G.steerT = G.playT;
    }
  }
  if (G.autopilot) target = G.autopilotTarget();
  else if (input.targetX != null) target = input.targetX + p.grab;
  else if (input.axis()) p.x = clamp(p.x + input.axis() * o.speed * dt, o.minX, o.maxX);
  if (target != null)
    p.x = clamp(lerp(p.x, clamp(target, o.minX, o.maxX), 1 - Math.exp(-15 * dt)), o.minX, o.maxX);
  p.trail.push({ x: p.x, y: p.y });
  if (p.trail.length > 22) p.trail.shift();
};

// Chapters with no honest photograph draw their own plate: the place and the
// year on the console background, in the chapter's own accent. Same type
// treatment as the chapter stamp, so it reads as part of the game rather than
// as a missing image.
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
function drawPlate(ctx, ch, y0, w, h) {
  const accent = ch.accent || '#3b82f6';
  ctx.fillStyle = '#080c1c';
  ctx.fillRect(0, y0, w, h);
  const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
  g.addColorStop(0, 'rgba(7,10,24,0)');
  g.addColorStop(0.5, hexA(accent, 0.12));
  g.addColorStop(1, 'rgba(6,8,15,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, w, h);
  grid(ctx, w, h, G.time * 12, 0.05, 46);
  const cx = w / 2,
    cy = y0 + h * 0.44;
  const bw = Math.min(w * 0.62, 460);
  ctx.strokeStyle = hexA(accent, 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - bw / 2, cy - 64);
  ctx.lineTo(cx + bw / 2, cy - 64);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f6ff';
  ctx.font = '700 30px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.shadowColor = 'rgba(4,6,14,.9)';
  ctx.shadowBlur = 18;
  ctx.fillText(ch.name, cx, cy);
  ctx.shadowBlur = 0;
  ctx.textAlign = 'left';
  label(ctx, [ch.year, ch.place].filter(Boolean).join('  \u00b7  '), cx, cy + 30, {
    size: 11,
    weight: 600,
    color: hexA(accent, 0.95),
    align: 'center',
    spacing: 2.6
  });
  if (ch.sub)
    label(ctx, ch.sub.toUpperCase(), cx, cy + 56, {
      size: 9.5,
      color: 'rgba(190,205,230,.62)',
      align: 'center',
      spacing: 2.2
    });
  ctx.strokeStyle = hexA(accent, 0.45);
  ctx.beginPath();
  ctx.moveTo(cx - bw / 2, cy + 86);
  ctx.lineTo(cx + bw / 2, cy + 86);
  ctx.stroke();
}

// ---- hud -------------------------------------------------------------------
let lastStumbles = -1,
  lastBar = -1;
// first chapter only: say what to do, then get out of the way
let hintShown = null;
// A touch screen has no pointer and no arrow keys; a desktop has no thumb.
const FINE = '(hover: hover) and (pointer: fine)';
// A touch screen reports no fine pointer and no hover; a desktop reports both.
// maxTouchPoints catches the hybrid laptops, which still want the pointer copy.
const hasPointer = () => matchMedia(FINE).matches && !(navigator.maxTouchPoints > 0);
const HINT_COPY = {
  fine: 'move the pointer, drag, or use \u2190 \u2192 to steer',
  touch: 'drag anywhere to steer \u00b7 tap when a chapter asks'
};
function setHintCopy() {
  const el = document.getElementById('hint');
  if (el) el.textContent = hasPointer() ? HINT_COPY.fine : HINT_COPY.touch;
}
function paintHint() {
  const el = document.getElementById('hint');
  if (!el) return;
  // Stays up until the player actually steers something, instead of vanishing
  // after four seconds whether or not anyone worked out what to do. Called from
  // the frame loop, so it only touches the DOM when the answer changes.
  // Kept up until the player has steered, and for a few seconds after the
  // first steering so a hover at the wrong moment cannot wipe it before it has
  // been read. A pointer resting over the canvas counts as steering, which is
  // why the grace period is needed at all.
  const show = G.state === 'play' && (!G.steered || G.playT - G.steerT < 3.5);
  if (show === hintShown) return;
  hintShown = show;
  el.style.opacity = show ? '1' : '0';
}
function paintHud() {
  paintHint();
  const ch = CHAPTERS[G.index];
  if (!ch) return;
  lvlEl.textContent = String(G.index + 1).padStart(2, '0');
  lvlNameEl.textContent = ch.name;
  yearEl.textContent = ch.year || '';
  if (G.stumbles !== lastStumbles) {
    stumblesEl.textContent = G.stumbles ? '\u2715 ' + G.stumbles : '';
    lastStumbles = G.stumbles;
  }
  const pct = G.chapter ? Math.round(G.chapter.progress * 100) : 0;
  if (pct !== lastBar) {
    barEl.style.width = pct + '%';
    lastBar = pct;
  }
}

// ---- overlays --------------------------------------------------------------
const VEIL = '<div class="veil"></div>';
function showPanel(html) {
  overlayEl.innerHTML = VEIL + '<div class="panel">' + html + '</div>';
  overlayEl.classList.add('on');
}
function hidePanel() {
  overlayEl.innerHTML = '';
  overlayEl.classList.remove('on');
}

function showTitle() {
  G.state = 'title';
  hud.classList.add('hidden');
  showPanel(
    '<div class="tag"><i></i>in transit</div>' +
      '<h1>Eleven places<br>that made me.</h1>' +
      '<p>A short game about growing up in Boisar, school in Thane and Bharuch, Vadodara, FIITJEE, VIT, GIFT City, and now. Three minutes, one thumb.</p>' +
      '<div class="how">' +
      '<div><b>steer</b><span>' +
      (hasPointer() ? 'move the pointer, drag, or arrow keys' : 'drag anywhere with your thumb') +
      '</span></div>' +
      '<div><b>tap</b><span>when a chapter asks for it</span></div>' +
      '<div><b>no dying</b><span>a stumble costs nothing but pride</span></div>' +
      '</div>' +
      '<div class="row"><button class="cta" data-act="start">Start</button></div>' +
      '<div class="src"><span>' +
      TITLE +
      ' &middot; eleven places &middot; three minutes</span></div>'
  );
}

function showClosing() {
  G.state = 'end';
  hud.classList.add('hidden');
  const list = CHAPTERS.map(
    (c, i) =>
      '<div class="tl-row"><span class="tl-n">' +
      String(i + 1).padStart(2, '0') +
      '</span>' +
      '<span class="tl-name">' +
      c.name +
      '</span><span class="tl-year">' +
      c.year +
      '</span></div>'
  ).join('');
  const projects = CLOSING.projects
    .map(
      (p) =>
        '<a class="proj" href="' +
        p.url +
        '" target="_blank" rel="noopener noreferrer"><b>' +
        p.name +
        '</b><span>' +
        p.note +
        '</span></a>'
    )
    .join('');
  const links = CLOSING.links
    .map((l) => '<a class="link" href="' + l.url + '" target="_blank" rel="noopener">' + l.label + '</a>')
    .join(' &middot; ');
  const clean = G.results.filter((r) => r === 0).length;
  showPanel(
    '<div class="tag"><i></i>the timeline</div>' +
      '<h2>' +
      CLOSING.title +
      '</h2>' +
      '<p>' +
      CLOSING.body +
      '</p>' +
      '<div class="tl">' +
      list +
      '</div>' +
      '<div class="rule"></div>' +
      '<div class="projs">' +
      projects +
      '</div>' +
      '<p class="small" style="margin-top:14px">' +
      clean +
      ' of ' +
      CHAPTERS.length +
      ' chapters clean. ' +
      links +
      '</p>' +
      '<p class="small">Imagery: <a class="link" href="https://github.com/Tuhin-SnapD/Tuhin-SnapD.github.io/blob/main/CREDITS.md">credits and licences</a>.</p>' +
      '<div class="row"><button class="cta" data-act="again">Run it again</button></div>'
  );
}

function showPause() {
  if (G.state !== 'play') return;
  G.state = 'pause';
  showPanel(
    '<div class="tag"><i></i>paused</div>' +
      '<h2>Held.</h2>' +
      '<p class="small">' +
      CHAPTERS[G.index].name +
      ', ' +
      CHAPTERS[G.index].year +
      '.</p>' +
      '<div class="row"><button class="cta" data-act="resume">Resume</button>' +
      '<button class="cta ghost" data-act="restart">Start over</button></div>'
  );
}

// ---- flow ------------------------------------------------------------------
function startChapter(i) {
  G.index = i;
  const meta = CHAPTERS[i];
  const Impl = IMPL[meta.key];
  G.chapter = new Impl(G);
  G.chapter.cfg = meta;
  G.chapter.reset();
  G.stumbles = 0;
  lastStumbles = -1;
  lastBar = -1;
  G.stamp = 0;
  G.lineT = 0;
  particles.list.length = 0;
  G.player.trail.length = 0;
  art.preload([meta.key, (CHAPTERS[i + 1] || {}).key].filter(Boolean));
  G.state = 'play';
  hidePanel();
  hud.classList.remove('hidden');
  paintHud();
}
function startRun() {
  G.results = [];
  G.autopilot = false;
  startChapter(0);
  sfx.ensure();
}
function finishChapter() {
  G.results[G.index] = G.chapter.stumbles;
  G.state = 'line';
  G.lineT = 0;
  sfx.win();
}
function nextChapter() {
  if (G.index >= CHAPTERS.length - 1) {
    showClosing();
    return;
  }
  startChapter(G.index + 1);
}
// a long line needs longer on screen; a tap moves it along
function lineDur() {
  const ch = CHAPTERS[G.index];
  return ch ? clamp(1.6 + ch.line.length / 34, 2.8, 6.5) : 2.8;
}
function press() {
  if (G.state === 'line') {
    nextChapter();
    return;
  }
  if (G.state !== 'play') return;
  G.chapter.press?.();
}

// ---- update ----------------------------------------------------------------
function update(dt) {
  G.time += dt;
  if (G.state === 'play') {
    G.playT += dt;
    G.chapter.update(dt);
    particles.update(dt);
    G.shake = Math.max(0, G.shake - dt * 3.4);
    G.stamp += dt;
    paintHud();
    if (G.chapter.done) finishChapter();
  } else if (G.state === 'line') {
    G.lineT += dt;
    particles.update(dt * 0.5);
    if (G.lineT > lineDur()) nextChapter();
  }
}

// ---- draw ------------------------------------------------------------------
function drawPlayer(ctx) {
  const p = G.player,
    tr = p.trail;
  if (tr.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      const a = i / tr.length;
      ctx.strokeStyle = 'rgba(190,220,255,' + (a * a * 0.28).toFixed(3) + ')';
      ctx.lineWidth = 0.5 + a * 5;
      ctx.beginPath();
      ctx.moveTo(tr[i - 1].x, tr[i - 1].y);
      ctx.lineTo(tr[i].x, tr[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }
  glowDot(ctx, p.x, p.y, p.r * 1.1, '#9cc4ff', 0.85);
  const g2 = ctx.createRadialGradient(p.x - 2, p.y - 2, 0, p.x, p.y, p.r * 1.5);
  g2.addColorStop(0, '#ffffff');
  g2.addColorStop(1, '#8fb8ff');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, TAU);
  ctx.fill();
}

function drawTimeline(ctx) {
  const w = view.w,
    h = view.h,
    y = h - BOTTOM + 20;
  const x0 = 22,
    x1 = w - 22;
  ctx.strokeStyle = 'rgba(148,170,220,.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  for (let i = 0; i < CHAPTERS.length; i++) {
    const x = lerp(x0, x1, i / (CHAPTERS.length - 1));
    const done = i < G.index,
      cur = i === G.index;
    ctx.beginPath();
    ctx.arc(x, y, cur ? 3.4 : 1.8, 0, TAU);
    ctx.fillStyle = cur ? '#eaf2ff' : done ? 'rgba(148,170,220,.6)' : 'rgba(148,170,220,.22)';
    ctx.fill();
    if (cur) {
      ctx.strokeStyle = 'rgba(234,242,255,.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, TAU);
      ctx.stroke();
    }
  }
  const ch = CHAPTERS[G.index];
  if (ch) {
    label(ctx, (ch.name + (ch.year ? ' \u00b7 ' + ch.year : '')).toUpperCase(), w / 2, y - 14, {
      size: 9,
      color: 'rgba(190,205,230,.55)',
      align: 'center',
      spacing: 2.2
    });
  }
}

function drawStamps(ctx) {
  const w = view.w;
  if (G.state === 'play' && G.stamp < 2.2 && art.ready(CHAPTERS[G.index].key)) {
    const a = clamp(Math.min(G.stamp / 0.3, (2.2 - G.stamp) / 0.7), 0, 1);
    const ch = CHAPTERS[G.index];
    ctx.globalAlpha = a;
    // the wide stage puts this over a lit wall; a shadow keeps the word
    // readable from the first frame without adding a panel behind it
    const sy = view.h * 0.34;
    ctx.font = '700 30px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = '#f2f6ff';
    ctx.textAlign = 'center';
    const plate = ctx.createLinearGradient(0, sy - 82, 0, sy + 60);
    plate.addColorStop(0, 'rgba(5,7,16,0)');
    plate.addColorStop(0.32, 'rgba(5,7,16,.74)');
    plate.addColorStop(0.78, 'rgba(5,7,16,.74)');
    plate.addColorStop(1, 'rgba(5,7,16,0)');
    ctx.fillStyle = plate;
    ctx.fillRect(0, sy - 82, w, 142);
    ctx.fillStyle = '#f2f6ff';
    ctx.shadowColor = 'rgba(4,6,14,.95)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 2;
    ctx.fillText(ch.name, w / 2, sy);
    const sub = [ch.year, ch.place].filter(Boolean).join('  \u00b7  ');
    if (sub)
      label(ctx, sub, w / 2, sy + 24, {
        size: 11.5,
        weight: 600,
        color: '#eef4ff',
        align: 'center',
        spacing: 2.6
      });
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  if (G.state === 'line') {
    const ch = CHAPTERS[G.index];
    const dur = lineDur();
    const a = clamp(Math.min(G.lineT / 0.4, (dur - G.lineT) / 0.5), 0, 1);
    ctx.fillStyle = 'rgba(6,8,15,' + (0.55 * a).toFixed(3) + ')';
    ctx.fillRect(0, 0, w, view.h);
    ctx.globalAlpha = a;
    const words = ch.line.split(' ');
    const lines = [];
    let cur = '';
    ctx.font = '400 15px system-ui, -apple-system, Segoe UI, sans-serif';
    for (const word of words) {
      const test = cur ? cur + ' ' + word : word;
      if (ctx.measureText(test).width > Math.min(340, w - 70)) {
        lines.push(cur);
        cur = word;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    ctx.fillStyle = '#eef3ff';
    ctx.textAlign = 'center';
    const y0 = view.h * 0.46 - (lines.length - 1) * 11;
    lines.forEach((ln, i) => ctx.fillText(ln, w / 2, y0 + i * 22));
    label(ctx, (ch.name + (ch.year ? '  \u00b7  ' + ch.year : '')).toUpperCase(), w / 2, y0 - 34, {
      size: 9,
      color: 'rgba(190,205,230,.7)',
      align: 'center',
      spacing: 3
    });
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

function draw() {
  const ctx = view.ctx;
  ctx.save();
  if (G.shake > 0.001) {
    const s = G.shake * 5;
    ctx.translate(rand(s, -s), rand(s, -s));
  }
  ctx.fillStyle = '#06080f';
  ctx.fillRect(-20, -20, view.w + 40, view.h + 40);
  if (G.chapter) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, TOP, view.w, view.h - TOP - BOTTOM);
    ctx.clip();
    const chKey = CHAPTERS[G.index].key;
    if (art.ready(chKey))
      art.draw(
        ctx,
        chKey,
        0,
        TOP,
        view.w,
        view.h - TOP - BOTTOM,
        G.index === 8 ? 0.85 : 0.7,
        view.k * view.dpr
      );
    else drawPlate(ctx, CHAPTERS[G.index], TOP, view.w, view.h - TOP - BOTTOM);
    G.chapter.draw(ctx);
    drawPlayer(ctx);
    particles.draw(ctx);
    ctx.restore();
    const fade = ctx.createLinearGradient(0, TOP - 1, 0, TOP + 34);
    fade.addColorStop(0, 'rgba(6,8,15,.95)');
    fade.addColorStop(1, 'rgba(6,8,15,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, TOP - 1, view.w, 35);
    const fade2 = ctx.createLinearGradient(0, view.h - BOTTOM - 30, 0, view.h - BOTTOM);
    fade2.addColorStop(0, 'rgba(6,8,15,0)');
    fade2.addColorStop(1, 'rgba(6,8,15,.92)');
    ctx.fillStyle = fade2;
    ctx.fillRect(0, view.h - BOTTOM - 30, view.w, 30);
    drawTimeline(ctx);
    drawStamps(ctx);
  }
  ctx.restore();
}

// ---- events ----------------------------------------------------------------
overlayEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  sfx.ensure();
  const act = btn.dataset.act;
  sfx.ui();
  if (act === 'start' || act === 'again') startRun();
  else if (act === 'resume') {
    hidePanel();
    G.state = 'play';
  } else if (act === 'restart') startRun();
});
$('#pause').addEventListener('click', (e) => {
  e.stopPropagation();
  if (G.state === 'play') showPause();
  else if (G.state === 'pause') {
    hidePanel();
    G.state = 'play';
  }
});
$('#mute').addEventListener('click', (e) => {
  e.stopPropagation();
  toggleMute();
});
function toggleMute() {
  const on = sfx.toggle();
  $('#mute').style.opacity = on ? '1' : '.4';
}
$('#mute').style.opacity = sfx.on ? '1' : '.4';

input.onTap = () => {
  G.autopilot = false;
  G.player.grab = clamp(G.player.x - input.x, -40, 40);
  press();
};
input.onKey = (k) => {
  if (k === 'm') toggleMute();
  if (k === 'p' || k === 'escape') {
    if (G.state === 'play') showPause();
    else if (G.state === 'pause') {
      hidePanel();
      G.state = 'play';
    }
  }
  if (k === ' ' || k === 'enter') {
    if (G.state === 'title' || G.state === 'end') startRun();
    else if (G.state === 'pause') {
      hidePanel();
      G.state = 'play';
    } else if (G.state === 'play') press();
  }
};
addEventListener('resize', () => {
  if (!G.chapter) return;
  G.player.y = clamp(G.player.y, TOP + 20, view.h - BOTTOM - 20);
  G.player.x = clamp(G.player.x, 12, view.w - 12);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.state === 'play') showPause();
});

// ---- boot ------------------------------------------------------------------
art.preload(['boisar']);
setHintCopy();
matchMedia(FINE).addEventListener?.('change', setHintCopy);
showTitle();
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (G.state === 'play' || G.state === 'line') update(dt);
  else particles.update(dt * 0.5);
  paintHint();
  draw();
}
requestAnimationFrame(frame);

window.__transit = {
  G,
  input,
  startRun,
  startChapter,
  finishChapter,
  nextChapter,
  press,
  update,
  showClosing
};
