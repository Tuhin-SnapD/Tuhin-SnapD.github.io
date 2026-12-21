import { View, Input, Sfx, Particles, clamp, lerp, rand, C, TAU, glowDot, label } from './core.js';
import { LEVELS, TOP } from './levels.js';
import { PROJECTS, INTRO } from './cards.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#game'), overlayEl = $('#overlay'), hud = $('#hud');
const barEl = $('#bar i'), scoreEl = $('#score'), heartsEl = $('#hearts');
const lvlEl = $('#lvl'), lvlNameEl = $('#lvlname'), comboEl = $('#combo'), deskHint = $('#deskhint');

const view = new View(canvas);
const input = new Input(view);
const sfx = new Sfx();
const particles = new Particles();

let best = 0;
try { best = Number(localStorage.getItem('pr-best') || 0) || 0; } catch { best = 0; }

const G = {
  view, input, sfx, particles,
  state: 'title', level: null, levelIndex: 0,
  score: 0, hearts: 3, invuln: 0, shake: 0, failIn: 0, time: 0,
  autopilot: true, results: [],
  player: { x: 0, y: 0, r: 8, grab: 0, trail: [] }
};

// ---- movement --------------------------------------------------------------
G.autopilotTarget = () => {
  const lv = G.level, p = G.player;
  if (lv && lv.gates) {
    const ahead = lv.gates.filter((g) => g.y < p.y - 26).sort((a, b) => b.y - a.y)[0];
    if (ahead) return ahead.gaps[0].x;
  }
  return view.w / 2 + Math.sin(G.time * 0.8) * view.w * 0.14;
};
G.steer = (dt, o) => {
  const p = G.player;
  let target = null;
  if (G.autopilot) target = G.autopilotTarget();
  else if (input.down) target = input.x + p.grab;
  else if (input.axis()) p.x = clamp(p.x + input.axis() * o.speed * dt, o.minX, o.maxX);
  if (target != null) {
    const k = 1 - Math.exp(-15 * dt);
    p.x = clamp(lerp(p.x, clamp(target, o.minX, o.maxX), k), o.minX, o.maxX);
  }
  p.trail.push({ x: p.x, y: p.y });
  if (p.trail.length > 26) p.trail.shift();
};
G.damage = (reason, y) => {
  if (G.state !== 'play' || G.invuln > 0) return false;
  G.hearts = Math.max(0, G.hearts - 1);
  G.invuln = 1.05; G.shake = 1;
  sfx.hit();
  particles.burst(G.player.x, y ?? G.player.y, 16, C.coral, { speed: 210, life: 0.65, size: 2.1 });
  paintHud();
  if (G.hearts === 0 && G.failIn <= 0) G.failIn = 0.5;
  return true;
};

// ---- hud -------------------------------------------------------------------
const hearts = [];
for (let i = 0; i < 3; i++) { const d = document.createElement('i'); d.className = 'hp'; heartsEl.appendChild(d); hearts.push(d); }
let lastScore = -1, lastCombo = '';
function paintHud() {
  if (G.score !== lastScore) { scoreEl.textContent = G.score; lastScore = G.score; }
  hearts.forEach((h, i) => h.classList.toggle('off', i >= G.hearts));
}
function paintLevel() {
  const lv = G.level;
  lvlEl.textContent = lv ? 'L' + lv.id : 'L1';
  lvlNameEl.textContent = lv ? lv.name : 'ROUTE';
}
function paintCombo() {
  const c = G.level && G.level.combo > 1 && G.state === 'play' ? 'x' + G.level.combo : '';
  if (c !== lastCombo) { comboEl.textContent = c; lastCombo = c; }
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
const scoreLine = (lv) => lv.stats.map(([l, k]) => '<div>' + l + '<b>' + (lv[k] ?? 0) + '</b></div>').join('');

function showTitle() {
  G.state = 'title'; G.autopilot = true;
  hud.classList.add('hidden'); deskHint.classList.add('hidden');
  showPanel(
    '<div class="tag"><i></i>packet run</div>' +
    '<h1>One request,<br>three systems.</h1>' +
    '<p>You are a request moving through a distributed system. Route the shards, keep the ledger balanced, trace the call. Three levels, about two minutes.</p>' +
    '<div class="how">' +
      '<div><b>steer</b><span>drag anywhere, or arrow keys</span></div>' +
      '<div><b>levels</b><span>route &middot; reconcile &middot; trace</span></div>' +
      '<div><b>each one</b><span>is drawn from a real project</span></div>' +
      '<div><b>best</b><span>' + (best ? best.toLocaleString('en-IN') + ' points' : 'no run yet') + '</span></div>' +
    '</div>' +
    '<div class="row"><button class="cta" data-act="start">Start the run</button></div>' +
    '<div class="src"><span>built by Tuhin Chakrabarty</span><a class="link" href="https://tuhinc.netlify.app" target="_blank" rel="noopener">tuhinc.netlify.app</a></div>'
  );
}

function showIntro() {
  const lv = G.level, copy = INTRO[lv.id - 1];
  G.state = 'intro'; G.autopilot = false;
  hud.classList.add('hidden'); deskHint.classList.add('hidden');
  showPanel(
    '<div class="tag"><i></i>level ' + lv.id + ' / ' + LEVELS.length + '</div>' +
    '<h2>' + copy.name + '</h2>' +
    '<p>' + copy.text + '</p>' +
    '<div class="row"><button class="cta" data-act="go">Go</button></div>' +
    '<p class="small" style="margin-top:12px">' + copy.tip + '</p>'
  );
}

function showCard() {
  const lv = G.level, P = PROJECTS[lv.project];
  G.state = 'card';
  hud.classList.add('hidden'); deskHint.classList.add('hidden');
  G.results[lv.id - 1] = { name: P.name, score: G.score - (G.levelStartScore || 0), hits: lv.hits, stats: lv.stats.map(([l, k]) => [l, lv[k] ?? 0]) };
  const last = lv.id === LEVELS.length;
  const next = last ? null : PROJECTS[LEVELS[lv.id].project];
  showPanel(
    '<div class="tag"><i></i>level ' + lv.id + ' cleared</div>' +
    '<h2>' + P.name + '</h2>' +
    '<p class="small" style="margin-top:5px">' + P.lang + ' &middot; ' + P.role + '</p>' +
    '<p>' + P.blurb + '</p>' +
    '<div class="stats">' + scoreLine(lv) + '<div>score<b>' + G.score + '</b></div></div>' +
    '<div class="rule"></div>' +
    '<p class="small" style="margin-top:13px">' + P.lesson + '</p>' +
    '<p class="small">' + P.status + ' <a class="link" href="' + P.url + '" target="_blank" rel="noopener noreferrer">' + P.label + '</a></p>' +
    '<div class="row"><button class="cta" data-act="' + (last ? 'end' : 'next') + '">' +
      (last ? 'Finish the run' : 'Next: ' + next.name) + '</button></div>'
  );
  sfx.win();
}

function showEnd() {
  const total = G.score;
  const hits = G.results.reduce((a, r) => a + (r.hits || 0), 0);
  const isBest = total > best;
  if (isBest) { best = total; try { localStorage.setItem('pr-best', String(total)); } catch { /* private mode */ } }
  const verdict = hits === 0 ? 'Clean run. Nothing dropped, nothing double-posted.'
    : hits < 4 ? 'A few dropped packets. Recoverable, like most of production.'
    : 'Loud run. The retry budget did its job.';
  showPanel(
    '<div class="tag"><i></i>run complete</div>' +
    '<h2>One request, three systems.</h2>' +
    '<p>' + verdict + (isBest ? ' New best.' : (best ? ' Best so far: ' + best.toLocaleString('en-IN') + '.' : '')) + '</p>' +
    '<div class="stats">' + G.results.map((r) => '<div>' + r.name + '<b>' + r.score + '</b></div>').join('') +
      '<div>total<b>' + total + '</b></div></div>' +
    '<div class="rule"></div>' +
    '<p class="small" style="margin-top:13px">Every level is a real project of mine. The code is public and the READMEs say what works and what does not.</p>' +
    '<div class="row"><button class="cta" data-act="again">Run again</button>' +
    '<a class="cta ghost" href="https://tuhinc.netlify.app" target="_blank" rel="noopener">Portfolio</a></div>'
  );
  G.state = 'end';
  hud.classList.add('hidden'); deskHint.classList.add('hidden');
  sfx.win();
}

function showPause() {
  if (G.state !== 'play') return;
  G.state = 'pause';
  showPanel(
    '<div class="tag"><i></i>paused</div>' +
    '<h2>Held at the gateway.</h2>' +
    '<p class="small">The run is paused. Nothing is timing out.</p>' +
    '<div class="row"><button class="cta" data-act="resume">Resume</button>' +
    '<button class="cta ghost" data-act="restart">Restart level</button></div>'
  );
}

function showFail() {
  G.state = 'fail';
  hud.classList.add('hidden'); deskHint.classList.add('hidden');
  showPanel(
    '<div class="tag" style="color:var(--coral)"><i style="background:var(--coral);box-shadow:0 0 10px var(--coral)"></i>connection lost</div>' +
    '<h2>Packet dropped.</h2>' +
    '<p class="small">Out of integrity on level ' + G.level.id + '. The retry is free.</p>' +
    '<div class="row"><button class="cta" data-act="retry">Retry level ' + G.level.id + '</button></div>'
  );
  sfx.over();
}

// ---- flow ------------------------------------------------------------------
function startRun() { G.score = 0; G.results = []; startLevel(0); }
function startLevel(i) {
  G.levelIndex = i;
  G.levelStartScore = G.score;
  G.level = new LEVELS[i](G);
  G.level.reset();
  G.hearts = 3; G.invuln = 0; G.failIn = 0; G.autopilot = false; G.surgeAt = 0;
  barEl.style.background = '';
  particles.list.length = 0;
  G.player.trail.length = 0;
  paintHud(); paintLevel();
  showIntro();
}
function beginPlay() {
  hidePanel();
  hud.classList.remove('hidden');
  deskHint.classList.remove('hidden');
  G.state = 'play';
  G.invuln = 1.1;
  sfx.ensure(); sfx.ui();
}
function pauseToggle() {
  if (G.state === 'play') { showPause(); }
  else if (G.state === 'pause') { hidePanel(); G.state = 'play'; }
}
function toggleMute() {
  const on = sfx.toggle();
  $('#mute').style.opacity = on ? '1' : '.4';
  $('#mute').setAttribute('aria-pressed', on ? 'true' : 'false');
}

// ---- update ----------------------------------------------------------------
function update(dt) {
  G.time += dt;
  if (G.state === 'title') {
    if (!G.level || G.level.id !== 1 || G.level.done) {
      G.level = new LEVELS[0](G);
      G.level.reset();
      G.level.duration = 1e9;
      G.autopilot = true;
      G.player.y = view.h * 0.84;
      for (let i = 0; i < 3; i++) { G.level.spawn(); G.level.gates[G.level.gates.length - 1].y = view.h * 0.14 + i * view.h * 0.31; }
    }
    G.level.update(dt);
    particles.update(dt);
    return;
  }
  if (G.state !== 'play') return;
  G.level.update(dt);
  particles.update(dt);
  if (G.invuln > 0) G.invuln -= dt;
  G.shake = Math.max(0, G.shake - dt * 3.4);
  paintHud(); paintCombo();
  barEl.style.width = (G.level.progress * 100).toFixed(1) + '%';
  if (G.level.progress > 0.7 && !G.level.surged) {
    G.level.surged = true;
    G.surgeAt = G.time;
    barEl.style.background = 'linear-gradient(90deg,#f5b544,#ffd79a)';
    G.sfx.tone({ f: 320, f2: 640, dur: 0.22, type: 'triangle', gain: 0.06 });
  }
  if (G.failIn > 0) { G.failIn -= dt; if (G.failIn <= 0) showFail(); }
  else if (G.level.done) showCard();
}

// ---- draw ------------------------------------------------------------------
function drawPacket(ctx) {
  const p = G.player, tr = p.trail;
  if (tr.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      const a = i / tr.length;
      ctx.strokeStyle = 'rgba(127,176,255,' + (a * a * 0.34).toFixed(3) + ')';
      ctx.lineWidth = 0.6 + a * 6;
      ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
    }
    ctx.restore();
  }
  const blink = G.invuln > 0 && G.state === 'play' && Math.floor(G.invuln * 14) % 2 === 0 ? 0.4 : 1;
  ctx.globalAlpha = blink;
  glowDot(ctx, p.x, p.y, p.r * 0.95, C.blue, 0.8);
  const grd = ctx.createLinearGradient(p.x, p.y - p.r - 4, p.x, p.y + p.r);
  grd.addColorStop(0, '#dbeafe'); grd.addColorStop(1, C.blue);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - p.r - 4);
  ctx.lineTo(p.x + p.r * 0.86, p.y + p.r * 0.78);
  ctx.lineTo(p.x, p.y + p.r * 0.18);
  ctx.lineTo(p.x - p.r * 0.86, p.y + p.r * 0.78);
  ctx.closePath();
  ctx.fillStyle = grd; ctx.fill();
  ctx.strokeStyle = 'rgba(219,234,254,.85)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.globalAlpha = 1;
}

function draw() {
  const ctx = view.ctx;
  ctx.save();
  if (G.shake > 0.001) {
    const s = G.shake * 6;
    ctx.translate(rand(s, -s), rand(s, -s));
  }
  ctx.fillStyle = C.ink;
  ctx.fillRect(-20, -20, view.w + 40, view.h + 40);
  if (G.level) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, TOP, view.w, view.h - TOP); ctx.clip();
    G.level.draw(ctx);
    if (G.level.id !== 2) drawPacket(ctx);
    particles.draw(ctx);
    ctx.restore();

    const fade = ctx.createLinearGradient(0, TOP - 1, 0, TOP + 30);
    fade.addColorStop(0, 'rgba(7,10,24,.95)'); fade.addColorStop(1, 'rgba(7,10,24,0)');
    ctx.fillStyle = fade; ctx.fillRect(0, TOP - 1, view.w, 31);
    ctx.strokeStyle = 'rgba(148,170,220,.14)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, TOP + 0.5); ctx.lineTo(view.w, TOP + 0.5); ctx.stroke();

    if (G.surgeAt && G.time - G.surgeAt < 2.2) {
      const a = clamp(Math.min((G.time - G.surgeAt) / 0.2, (2.2 - (G.time - G.surgeAt)) / 0.8), 0, 1);
      ctx.globalAlpha = a;
      label(ctx, 'surge', view.w / 2, TOP + 34, { size: 11, color: '#f5b544', align: 'center', spacing: 5 });
      ctx.globalAlpha = 1;
    }
    if (G.state === 'play' && G.level.id === 1 && G.level.t < 3.6) {
      const a = clamp(Math.min(G.level.t / 0.35, (3.6 - G.level.t) / 1.1), 0, 1);
      ctx.globalAlpha = a;
      label(ctx, 'drag to steer', G.player.x, G.player.y + 42, { size: 10.5, color: '#9fb0cc', align: 'center', spacing: 1.8 });
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();

  if (G.invuln > 0 && G.state === 'play') {
    const a = Math.min(0.5, G.invuln * 0.42);
    const g = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.22, view.w / 2, view.h / 2, view.h * 0.78);
    g.addColorStop(0, 'rgba(248,113,113,0)');
    g.addColorStop(1, 'rgba(248,113,113,' + a.toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
  }
}

// ---- events ----------------------------------------------------------------
overlayEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  sfx.ensure();
  const act = btn.dataset.act;
  if (act !== 'end') sfx.ui();
  if (act === 'start' || act === 'again') startRun();
  else if (act === 'go') beginPlay();
  else if (act === 'next') startLevel(G.levelIndex + 1);
  else if (act === 'end') showEnd();
  else if (act === 'resume') { hidePanel(); G.state = 'play'; }
  else if (act === 'restart' || act === 'retry') { G.score = G.levelStartScore ?? G.score; startLevel(G.levelIndex); }
});

$('#pause').addEventListener('click', (e) => { e.stopPropagation(); pauseToggle(); });
$('#mute').addEventListener('click', (e) => { e.stopPropagation(); toggleMute(); });
$('#mute').style.opacity = sfx.on ? '1' : '.4';

input.onTap = () => { G.player.grab = clamp(G.player.x - input.x, -40, 40); };
input.onKey = (k) => {
  if (k === 'm') toggleMute();
  if (k === 'p' || k === 'escape') pauseToggle();
  if (k === ' ' || k === 'enter') {
    if (G.state === 'title') startRun();
    else if (G.state === 'intro') beginPlay();
    else if (G.state === 'card') overlayEl.querySelector('[data-act]')?.click();
    else if (G.state === 'end') startRun();
    else if (G.state === 'pause') { hidePanel(); G.state = 'play'; }
  }
};
addEventListener('resize', () => {
  if (!G.level) return;
  G.player.y = view.h * (G.level.id === 2 ? 0.845 : G.level.id === 3 ? 0.66 : 0.74);
  G.player.x = clamp(G.player.x, 12, view.w - 12);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') showPause(); });

// ---- boot ------------------------------------------------------------------
showTitle();
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (G.state === 'play' || G.state === 'title') update(dt);
  else particles.update(dt * 0.5);
  draw();
}
requestAnimationFrame(frame);

// small hook used by the local screenshot harness
window.__packet = { G, startRun, startLevel, beginPlay, showCard, showEnd, update };
