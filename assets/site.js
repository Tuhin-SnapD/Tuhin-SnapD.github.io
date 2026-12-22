/* TUHIN_OS console — no dependencies, no network calls, ~7 KB gzipped. */
(function () {
  'use strict';

  var root = document.documentElement;
  var views = Array.prototype.slice.call(document.querySelectorAll('.view'));
  var wrap = document.getElementById('view-wrap');
  var main = document.querySelector('.main');
  var railView = document.getElementById('rail-view');
  var log = document.getElementById('log');
  var form = document.getElementById('term-form');
  var input = document.getElementById('cmd');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var announce = document.getElementById('announce');
  var spoken = [];

  var NAMES = { about: 'ABOUT', work: 'WORK', projects: 'PROJECTS', oss: 'OPEN SOURCE', contact: 'CONTACT' };
  var PATHS = {
    about: '/',
    work: '/work/',
    projects: '/projects/',
    oss: '/open-source/',
    contact: '/contact/'
  };
  var META = {
    about: [
      'Tuhin Chakrabarty \u2014 Software Engineer 2 at PayU, Bengaluru',
      'Tuhin Chakrabarty is a software engineer in Bengaluru building payment and consent infrastructure in Python on Kubernetes and AWS. Projects, open source and work history.'
    ],
    work: [
      'Work \u2014 Tuhin Chakrabarty, PayU and Bank of America',
      'Four years in fintech and capital markets: consent and credit infrastructure at PayU, trading-platform tooling at Bank of America, and a B.Tech from VIT Vellore.'
    ],
    projects: [
      'Projects \u2014 Tuhin Chakrabarty',
      'Fourteen repositories in Python, Go, Rust and TypeScript: CodeMind, Traceveil, paisa-rs, ModelMesh, shardx and more, each marked as running, built or design only.'
    ],
    oss: [
      'Open source \u2014 Tuhin Chakrabarty',
      'Merged upstream in miniflux, Prefect and APScheduler, with the diffs: bug fixes and validation changes that shipped with a regression test.'
    ],
    contact: [
      'Contact \u2014 Tuhin Chakrabarty',
      'Email, GitHub, LinkedIn, HackerRank, a one-page r\u00e9sum\u00e9 and the long-form portfolio for Tuhin Chakrabarty, software engineer in Bengaluru.'
    ]
  };
  var ORIGIN = 'https://tuhin-snapd.github.io';

  function setMeta(name) {
    var m = META[name];
    if (!m) return;
    var url = ORIGIN + PATHS[name];
    document.title = m[0];
    var put = function (sel, attr, val) {
      var el = document.querySelector(sel);
      if (el) el.setAttribute(attr, val);
    };
    put('meta[name="description"]', 'content', m[1]);
    put('meta[property="og:title"]', 'content', m[0]);
    put('meta[property="og:description"]', 'content', m[1]);
    put('meta[property="og:url"]', 'content', url);
    put('link[rel="canonical"]', 'href', url);
  }
  var current = 'about';

  /* ---------------- routing ---------------- */
  function viewFromHash() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    return NAMES[h] ? h : null;
  }

  function viewFromPath() {
    var p = location.pathname.replace(/\/+$/, '');
    for (var k in PATHS) {
      if (PATHS[k].replace(/\/+$/, '') === p) return k;
    }
    return null;
  }

  /* the URL is the source of truth: a real path per view, with the old hash
     links still honoured so nothing that was shared before breaks */
  function viewFromLocation() {
    return viewFromHash() || viewFromPath() || 'about';
  }

  function go(name, opts) {
    if (!NAMES[name]) return;
    opts = opts || {};
    var changed = name !== current;
    current = name;
    views.forEach(function (v) {
      var on = v.getAttribute('data-view') === name;
      if (on) {
        v.hidden = false;
        if (changed) {
          v.style.animation = 'none';
          void v.offsetWidth;
          v.style.animation = '';
        }
      } else {
        v.hidden = true;
      }
    });
    railView.textContent = NAMES[name];
    document.querySelectorAll('.dock-btn').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-go') === name);
      if (b.getAttribute('data-go') === name) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    if (changed && !reduce.matches) {
      main.classList.remove('sweeping');
      void main.offsetWidth;
      main.classList.add('sweeping');
    }
    wrap.scrollTop = 0;
    setMeta(name);
    if (opts.push !== false && location.pathname !== PATHS[name]) {
      history.pushState({ view: name }, '', PATHS[name]);
    }
    if (opts.focus) {
      var h = document.querySelector('#view-' + name + ' .h');
      if (h) {
        h.setAttribute('tabindex', '-1');
        h.focus({ preventScroll: true });
      }
    }
  }

  document.querySelectorAll('[data-go]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      go(el.getAttribute('data-go'), { focus: true });
    });
  });

  window.addEventListener('hashchange', function () {
    go(viewFromLocation(), { push: false });
  });
  window.addEventListener('popstate', function () {
    go(viewFromLocation(), { push: false });
  });

  /* /projects/#p-codemind lands on the card, not just the view */
  function jumpToCard() {
    var id = location.hash;
    if (!/^#p-[a-z0-9-]+$/.test(id)) return;
    go('projects', { push: false });
    setTimeout(function () {
      var el = document.getElementById(id.slice(1));
      if (!el) return;
      el.scrollIntoView({ block: 'center', behavior: reduce.matches ? 'auto' : 'smooth' });
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
    }, 80);
  }
  window.addEventListener('hashchange', jumpToCard);

  /* ---------------- terminal ---------------- */
  var queue = [];
  var busy = false;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function addLine(text, cls) {
    var d = document.createElement('div');
    d.className = 'ln' + (cls ? ' ' + cls : '');
    d.innerHTML = text;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    while (log.childElementCount > 120) log.removeChild(log.firstChild);
  }

  function drain() {
    if (busy || !queue.length) return;
    busy = true;
    var item = queue.shift();
    addLine(item.text, item.cls);
    var wait = reduce.matches ? 0 : item.delay == null ? 55 : item.delay;
    setTimeout(function () {
      busy = false;
      if (queue.length) drain();
      else flushSpoken();
    }, wait);
  }

  function say(text, cls, delay) {
    queue.push({ text: text, cls: cls, delay: delay });
    spoken.push(String(text).replace(/<[^>]*>/g, ''));
    drain();
  }

  /* screen readers get one summary per command instead of a line per append */
  function flushSpoken() {
    if (!spoken.length || !announce) return;
    var msg = spoken.join(' ').replace(/\s+/g, ' ').trim();
    spoken = [];
    announce.textContent = '';
    setTimeout(function () {
      announce.textContent = msg;
    }, 30);
  }

  function link(href, label) {
    return '<a href="' + href + '" target="_blank" rel="noopener">' + esc(label) + '</a>';
  }

  var PROJECTS = {
    codemind: {
      name: 'CodeMind',
      line: 'Live demo — commit-pinned codebase intelligence.',
      url: 'https://tuhin-snapd-codemind.hf.space/'
    },
    traceveil: {
      name: 'Traceveil',
      line: 'Live demo — evidence-first deletion auditing.',
      url: 'https://tuhin-snapd-traceveil.hf.space'
    },
    shardx: {
      name: 'ShardX',
      line: 'Distributed BM25 search in Go. Self-hosted.',
      url: 'https://github.com/Tuhin-SnapD/shardx'
    },
    reconai: {
      name: 'ReconAI',
      line: 'Payments ledger in Python. Docker Compose.',
      url: 'https://github.com/Tuhin-SnapD/reconai'
    },
    paisa: {
      name: 'paisa-rs',
      line: 'Rust ledger and three-way reconciliation.',
      url: 'https://github.com/Tuhin-SnapD/paisa-rs'
    },
    meetingmind: {
      name: 'MeetingMind',
      line: 'Local-first meeting assistant.',
      url: 'https://github.com/Tuhin-SnapD/MeetingMind'
    },
    k8s: {
      name: 'Self-Healing Kubernetes Monitor',
      line: 'Prometheus alert to recovery action.',
      url: 'https://github.com/Tuhin-SnapD/Self-Healing-Kubernetes-Monitor'
    },
    goproxy: {
      name: 'GoProxy',
      line: 'Caching, rate-limited reverse proxy in Go.',
      url: 'https://github.com/Tuhin-SnapD/GoProxy'
    },
    multicloud: {
      name: 'One-Click Multi-Cloud Provisioner',
      line: 'Terraform and Ansible to AWS or GCP.',
      url: 'https://github.com/Tuhin-SnapD/One-Click-Multi-Cloud-Provisioner'
    },
    newsmelt: {
      name: 'NewsMelt',
      line: 'Live demo — news pipeline and editorial dashboard.',
      url: 'https://newsmelt-byok.streamlit.app/'
    },
    pricepilot: {
      name: 'PricePilot',
      line: 'Pricing models, Django API, React dashboard.',
      url: 'https://github.com/Tuhin-SnapD/PricePilot-Intelligent-Pricing-Dashboard'
    },
    modelmesh: {
      name: 'ModelMesh',
      line: 'Inference control plane, milestone 0.',
      url: 'https://github.com/Tuhin-SnapD/ModelMesh'
    },
    conductor: {
      name: 'Conductor',
      line: 'Design record only. No code.',
      url: 'https://github.com/Tuhin-SnapD/conductor'
    },
    groundline: {
      name: 'Groundline',
      line: 'Design record only. No code.',
      url: 'https://github.com/Tuhin-SnapD/groundline'
    }
  };

  var THEMES = ['blue', 'amber', 'mint', 'mono', 'paper'];

  function setTheme(name) {
    if (THEMES.indexOf(name) < 0) return false;
    root.setAttribute('data-theme', name);
    document.querySelectorAll('[data-theme-set]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-theme-set') === name);
    });
    try {
      localStorage.setItem('tuhin-os-theme', name);
    } catch (e) {}
    return true;
  }

  document.querySelectorAll('[data-theme-set]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.getAttribute('data-theme-set');
      setTheme(t);
      say('theme set to ' + t, 'ok', 0);
    });
  });

  var HELP = [
    ['about', 'who I am, in one screen'],
    ['work', 'PayU and Bank of America'],
    ['projects', 'the fourteen repositories'],
    ['oss', 'merged upstream'],
    ['contact', 'email, GitHub, LinkedIn, résumé'],
    ['ls', 'list project slugs'],
    ['open <slug>', 'open one project, e.g. open codemind'],
    ['resume', 'download the one-page PDF'],
    ['game', 'play In Transit'],
    ['theme <name>', 'blue, amber, mint, mono or paper'],
    ['clear', 'clear this log'],
    ['whoami', 'you are a guest'],
    ['date', 'local time in Bengaluru'],
    ['uptime', 'how long this page has been open']
  ];

  function run(raw) {
    var cmd = raw.trim();
    if (!cmd) return;
    addLine(esc(cmd), 'cmd');
    var parts = cmd.split(/\s+/);
    var c = parts[0].toLowerCase();
    var arg = parts[1] ? parts[1].toLowerCase() : '';

    switch (c) {
      case 'help':
      case '?':
        say('commands:', 'dim', 0);
        HELP.forEach(function (h) {
          say('  ' + h[0].padEnd(15, ' ') + h[1], null, 24);
        });
        say('Tab completes a section name. Arrow up repeats the last command.', 'dim', 30);
        break;

      case 'about':
      case 'work':
      case 'projects':
      case 'oss':
      case 'contact':
        go(c, { focus: true });
        say('view: ' + NAMES[c], 'ok', 0);
        break;

      case 'ls':
        say(Object.keys(PROJECTS).join('  '), null, 0);
        say('open <slug> to jump to one.', 'dim', 40);
        break;

      case 'open':
        if (!arg) {
          say('open what? try: open codemind', 'warn');
          break;
        }
        if (!PROJECTS[arg]) {
          say('no project called "' + esc(arg) + '". try ls', 'err');
          break;
        }
        go('projects', { focus: true });
        var p = PROJECTS[arg];
        say(p.name + ' — ' + p.line, null, 0);
        say(link(p.url, p.url), null, 60);
        break;

      case 'resume':
        say(
          link('https://tuhinc.netlify.app/Tuhin_Chakrabarty_Resume.pdf', 'one page, PDF — opening'),
          'ok',
          0
        );
        window.open('https://tuhinc.netlify.app/Tuhin_Chakrabarty_Resume.pdf', '_blank', 'noopener');
        break;

      case 'game':
        say('In Transit — eleven places, three minutes. Opening /game/', 'ok', 0);
        setTimeout(
          function () {
            location.href = '/game/';
          },
          reduce.matches ? 0 : 500
        );
        break;

      case 'github':
        say(link('https://github.com/Tuhin-SnapD', 'github.com/Tuhin-SnapD'), null, 0);
        break;

      case 'email':
        say(link('mailto:tuhinchakrabarty14@gmail.com', 'tuhinchakrabarty14@gmail.com'), null, 0);
        break;

      case 'theme':
        if (!arg) {
          say('themes: ' + THEMES.join(', '), null, 0);
          break;
        }
        if (!setTheme(arg)) {
          say('no theme called "' + esc(arg) + '". try: blue, amber, mint, mono, paper', 'err');
          break;
        }
        say('theme set to ' + arg, 'ok', 0);
        break;

      case 'clear':
        log.innerHTML = '';
        say('log cleared. this is still the same session.', 'dim', 0);
        break;

      case 'whoami':
        say(
          'guest — reading a public console. no account, no cookies, nothing stored but your theme.',
          null,
          0
        );
        break;

      case 'date':
        say(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Kolkata' }) + ' IST', null, 0);
        break;

      case 'uptime':
        say('this page: ' + uptimeText() + '. the engineer: about four years in production.', null, 0);
        break;

      case 'sudo':
        say('guest is not in the sudoers file. this incident has not been reported.', 'warn', 0);
        break;

      case 'exit':
      case 'quit':
        say('there is no exit. try contact instead.', 'warn', 0);
        break;

      default:
        say('command not found: ' + esc(c) + '. try help', 'err', 0);
    }
  }

  var gripTip = false;
  try {
    gripTip = localStorage.getItem('tuhin-os-grip-tip') === '1';
  } catch (e) {}
  function openTerm() {
    var first = !document.body.classList.contains('term-open');
    document.body.classList.add('term-open');
    document.getElementById('term').classList.add('open');
    if (first && !gripTip && window.innerWidth > 860) {
      gripTip = true;
      try {
        localStorage.setItem('tuhin-os-grip-tip', '1');
      } catch (e) {}
      say(
        'tip: drag the top edge of this panel to make it taller, or focus the handle and press Home/End.',
        'dim',
        0
      );
    }
  }
  input.addEventListener('focus', openTerm);

  form.addEventListener('submit', function (e) {
    openTerm();
    e.preventDefault();
    var v = input.value;
    input.value = '';
    if (v.trim()) {
      hist.push(v);
      if (hist.length > 50) hist = hist.slice(-50);
      histAt = hist.length;
      try {
        localStorage.setItem('tuhin-os-hist', JSON.stringify(hist));
      } catch (e) {}
    }
    run(v);
  });

  var hist = [];
  try {
    hist = JSON.parse(localStorage.getItem('tuhin-os-hist') || '[]').slice(-50);
  } catch (e) {
    hist = [];
  }
  if (!Array.isArray(hist)) hist = [];
  var histAt = hist.length;
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp') {
      if (histAt > 0) {
        histAt--;
        input.value = hist[histAt] || '';
      }
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      if (histAt < hist.length - 1) {
        histAt++;
        input.value = hist[histAt] || '';
      } else {
        histAt = hist.length;
        input.value = '';
      }
      e.preventDefault();
    } else if (e.key === 'Tab') {
      var v = input.value.trim().toLowerCase();
      var names = Object.keys(NAMES);
      var hit = names.filter(function (n) {
        return n.indexOf(v) === 0;
      })[0];
      if (hit) {
        input.value = hit;
        e.preventDefault();
      }
    } else if (e.key === 'Escape') {
      input.blur();
    }
  });

  /* ---------------- clock + uptime ---------------- */
  var t0 = Date.now();
  var clock = document.getElementById('clock');
  var upEl = document.getElementById('uptime');

  function uptimeText() {
    var s = Math.floor((Date.now() - t0) / 1000);
    var h = String(Math.floor(s / 3600)).padStart(2, '0');
    var m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    var ss = String(s % 60).padStart(2, '0');
    return h + ':' + m + ':' + ss;
  }

  function tick() {
    try {
      clock.textContent =
        new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false }) + ' IST';
    } catch (e) {
      clock.textContent = new Date().toLocaleTimeString() + ' IST';
    }
    upEl.textContent = uptimeText();
  }
  tick();
  setInterval(tick, 1000);

  /* ---------------- total uptime ---------------- */
  (function () {
    var el = document.getElementById('up-v');
    if (!el) return;
    var BIRTH = Date.parse('2001-09-04T05:00:00+05:30');
    var YEAR = 365.2425 * 86400000;
    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var timer = null;
    var raf = null;
    var last = 0;
    function draw() {
      el.textContent = ((Date.now() - BIRTH) / YEAR).toFixed(10);
    }
    function onScreen() {
      var view = document.getElementById('view-about');
      return !document.hidden && !!view && !view.hidden;
    }
    function stop() {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = null;
      }
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }
    function start() {
      stop();
      if (mq && mq.matches) {
        timer = setInterval(function () {
          if (onScreen()) draw();
        }, 1000);
        return;
      }
      function loop(t) {
        if (t - last >= 40) {
          last = t;
          if (onScreen()) draw();
        }
        raf = requestAnimationFrame(loop);
      }
      raf = requestAnimationFrame(loop);
    }
    draw();
    start();
    if (mq) {
      if (mq.addEventListener) mq.addEventListener('change', start);
      else if (mq.addListener) mq.addListener(start);
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) draw();
    });
  })();

  /* ---------------- channel status panel ---------------- */
  (function () {
    var panel = document.querySelector('.chan');
    if (!panel) return;
    var cEl = document.getElementById('chan-c');
    var oEl = document.getElementById('chan-o');
    var wEl = document.getElementById('chan-w');
    function show(a) {
      cEl.textContent = a.getAttribute('data-c');
      oEl.textContent = a.getAttribute('data-o');
      wEl.textContent = a.getAttribute('data-w');
      panel.classList.add('live');
    }
    function rest() {
      cEl.textContent = '\u2014';
      oEl.textContent = '\u2014';
      wEl.textContent = '\u2014';
      panel.classList.remove('live');
    }
    document.querySelectorAll('.links a[data-c]').forEach(function (a) {
      a.addEventListener('pointerenter', function () {
        show(a);
      });
      a.addEventListener('focus', function () {
        show(a);
      });
      a.addEventListener('pointerleave', rest);
      a.addEventListener('blur', rest);
    });
  })();

  /* ---------------- terminal resize (desktop only) ---------------- */
  var term = document.getElementById('term');
  var grip = document.getElementById('term-grip');
  var TERM_MIN = 96,
    TERM_DEFAULT = 236;
  var termH = null;

  function termMax() {
    return Math.max(TERM_MIN + 60, Math.round(window.innerHeight * 0.5));
  }
  function clampTerm(h) {
    return Math.max(TERM_MIN, Math.min(termMax(), Math.round(h)));
  }

  function setTermHeight(h, save, pad) {
    termH = clampTerm(h);
    root.style.setProperty('--term-h', termH + 'px');
    if (pad !== false) root.style.setProperty('--term-pad', termH + 24 + 'px');
    grip.setAttribute('aria-valuenow', String(termH));
    grip.setAttribute('aria-valuemin', String(TERM_MIN));
    grip.setAttribute('aria-valuemax', String(termMax()));
    if (save) {
      try {
        localStorage.setItem('tuhin-os-term', String(termH));
      } catch (e) {}
    }
  }

  var drag = null;
  grip.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag = { y: e.clientY, h: term.getBoundingClientRect().height };
    /* hold the content padding still while dragging so the page does not reflow on every move */
    root.style.setProperty('--term-pad', Math.round(drag.h) + 24 + 'px');
    document.body.classList.add('resizing');
    try {
      grip.setPointerCapture(e.pointerId);
    } catch (err) {}
    e.preventDefault();
  });
  grip.addEventListener('pointermove', function (e) {
    if (!drag) return;
    setTermHeight(drag.h + (drag.y - e.clientY), false, false);
    e.preventDefault();
  });
  function endDrag(e) {
    if (!drag) return;
    drag = null;
    document.body.classList.remove('resizing');
    try {
      if (grip.hasPointerCapture(e.pointerId)) grip.releasePointerCapture(e.pointerId);
    } catch (err) {}
    setTermHeight(termH == null ? TERM_DEFAULT : termH, true);
  }
  grip.addEventListener('pointerup', endDrag);
  grip.addEventListener('pointercancel', endDrag);
  grip.addEventListener('dblclick', function () {
    setTermHeight(TERM_DEFAULT, true);
  });
  grip.addEventListener('keydown', function (e) {
    var step = e.shiftKey ? 96 : 24;
    var h = term.getBoundingClientRect().height;
    var handled = true;
    if (e.key === 'ArrowUp') setTermHeight(h + step, true);
    else if (e.key === 'ArrowDown') setTermHeight(h - step, true);
    else if (e.key === 'PageUp') setTermHeight(h + 120, true);
    else if (e.key === 'PageDown') setTermHeight(h - 120, true);
    else if (e.key === 'Home') setTermHeight(termMax(), true);
    else if (e.key === 'End') setTermHeight(TERM_MIN, true);
    else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener('resize', function () {
    if (termH != null) setTermHeight(termH, false);
  });

  var savedTerm = 0;
  try {
    savedTerm = parseInt(localStorage.getItem('tuhin-os-term'), 10) || 0;
  } catch (e) {}
  if (savedTerm) setTermHeight(savedTerm, false);

  /* ---------------- keyboard ---------------- */
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || e.metaKey || e.ctrlKey || e.altKey) return;
    var map = { 1: 'about', 2: 'work', 3: 'projects', 4: 'oss', 5: 'contact' };
    if (map[e.key]) {
      go(map[e.key], { focus: true });
      e.preventDefault();
      return;
    }
    if (e.key === 't') {
      var cur = root.getAttribute('data-theme') || 'blue';
      setTheme(THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length]);
      e.preventDefault();
      return;
    }
    if (e.key === '/') {
      input.focus();
      e.preventDefault();
      return;
    }
    if (e.key === '?') {
      input.focus();
      input.value = 'help';
      e.preventDefault();
    }
  });

  /* ---------------- boot ---------------- */
  var saved = null;
  try {
    saved = localStorage.getItem('tuhin-os-theme');
  } catch (e) {}
  setTheme(THEMES.indexOf(saved) >= 0 ? saved : 'blue');

  go(viewFromLocation(), { push: false });
  jumpToCard();

  /* a 160px portrait is enough on a metered connection */
  if (window.matchMedia('(prefers-reduced-data: reduce)').matches) {
    var card = document.querySelector('.idcard img');
    if (card) {
      card.removeAttribute('srcset');
      card.src = '/assets/tuhin-160.webp';
    }
  }

  var boot = [
    ['TUHIN_OS v1.0 — cold boot', 'dim', 0],
    ['mounting /projects ............ 14 records', null, 90],
    ['mounting /open-source ......... 3 merged upstream', null, 90],
    ['link up. you are talking to a public console.', 'ok', 120],
    ["type 'help' for commands, or use the bar at the bottom.", 'dim', 120]
  ];
  if (reduce.matches) {
    boot.forEach(function (b) {
      addLine(esc(b[0]), b[1]);
    });
  } else {
    boot.forEach(function (b, i) {
      setTimeout(
        function () {
          addLine(esc(b[0]), b[1]);
        },
        220 + i * 260
      );
    });
  }

  window.__go = go;
})();
