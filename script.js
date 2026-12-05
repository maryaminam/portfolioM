(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const html = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  // The address lives once in the markup (data-email on the copy button).
  const EMAIL = $('#copyEmail')?.dataset.email || '';
  const THEME_KEY = 'portfolio-theme';

  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ------------------------------------------------------------------
     Toast + clipboard
  ------------------------------------------------------------------ */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  }

  async function copyEmail() {
    const ok = await copyText(EMAIL);
    toast(ok ? `Copied ${EMAIL}` : `Email: ${EMAIL}`);
    return ok;
  }

  /* ------------------------------------------------------------------
     Theme
  ------------------------------------------------------------------ */
  const themeToggle = $('#themeToggle');
  const systemLight = window.matchMedia('(prefers-color-scheme: light)');

  function storedTheme() {
    try {
      const t = localStorage.getItem(THEME_KEY);
      return t === 'light' || t === 'dark' ? t : null;
    } catch { return null; }
  }

  function setTheme(theme, persist) {
    html.setAttribute('data-theme', theme);
    themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); } catch { /* private mode */ }
    }
  }

  function toggleTheme() {
    setTheme(html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true);
  }

  setTheme(storedTheme() || (systemLight.matches ? 'light' : 'dark'), false);
  themeToggle.addEventListener('click', toggleTheme);
  systemLight.addEventListener?.('change', (e) => {
    if (!storedTheme()) setTheme(e.matches ? 'light' : 'dark', false);
  });

  /* ------------------------------------------------------------------
     Navigation: scrolled state, progress bar, active section, mobile menu
  ------------------------------------------------------------------ */
  const nav = $('#siteNav');
  const progress = $('#scanProgress');
  const navLinks = $('#navLinks');
  const menuToggle = $('#menuToggle');
  const brandPath = $('#brandPath');
  const navAnchors = $$('a', navLinks);
  const sectionPaths = { home: '', whoami: '/whoami', experience: '/field-log', projects: '/case-files', skills: '/capabilities', contact: '/contact' };

  // The brand is a shell prompt: it backspaces the old section and types the new one.
  const brand = $('.brand');
  const brandName = $('#brandName');
  let pathTarget = '';
  let pathTimer = null;
  function typePath(target) {
    if (target === pathTarget) return;
    pathTarget = target;
    clearTimeout(pathTimer);
    if (reducedMotion) { brandPath.textContent = target; return; }
    brand.classList.add('is-typing');
    (function step() {
      const cur = brandPath.textContent;
      if (!target.startsWith(cur)) {
        brandPath.textContent = cur.slice(0, -1);
        pathTimer = setTimeout(step, 28);
      } else if (cur.length < target.length) {
        brandPath.textContent = target.slice(0, cur.length + 1);
        pathTimer = setTimeout(step, 55 + Math.random() * 45);
      } else {
        brand.classList.remove('is-typing');
      }
    })();
  }

  // Hovering the name decodes it, like the hero.
  let brandScrambling = false;
  brand.addEventListener('pointerenter', () => {
    if (brandScrambling || reducedMotion) return;
    brandScrambling = true;
    const word = 'maryam';
    const glyphs = 'abcdefghijklmnopqrstuvwxyz#%&*/<>0123456789';
    let frame = 0;
    const id = setInterval(() => {
      frame++;
      const reveal = Math.floor(frame / 2);
      brandName.textContent = [...word].map((ch, i) => (i < reveal ? ch : glyphs[(Math.random() * glyphs.length) | 0])).join('');
      if (reveal >= word.length) { clearInterval(id); brandName.textContent = word; brandScrambling = false; }
    }, 40);
  });

  let scrollTicking = false;
  function onScroll() {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
      nav.classList.toggle('is-scrolled', window.scrollY > 20);
      scrollTicking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const id = entry.target.id;
      typePath(sectionPaths[id] ?? `/${id}`);
      navAnchors.forEach((a) => {
        if (a.getAttribute('href') === `#${id}`) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main > section[id]').forEach((s) => sectionObserver.observe(s));

  function setMenu(open) {
    navLinks.classList.toggle('is-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  }
  menuToggle.addEventListener('click', () => setMenu(!navLinks.classList.contains('is-open')));
  navAnchors.forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('click', (e) => {
    if (navLinks.classList.contains('is-open') && !nav.contains(e.target)) setMenu(false);
  });

  /* ------------------------------------------------------------------
     Clocks (Rawalpindi time)
  ------------------------------------------------------------------ */
  const navClock = $('#navClock');
  const contactClock = $('#contactClock');
  const fmt24 = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit' });
  const fmt12 = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Karachi', hour: 'numeric', minute: '2-digit' });
  function tickClocks() {
    const now = new Date();
    navClock.textContent = `RWP ${fmt24.format(now)}`;
    contactClock.textContent = `${fmt12.format(now)} PKT (UTC+5)`;
  }
  tickClocks();
  setInterval(tickClocks, 15000);

  /* ------------------------------------------------------------------
     HERO: x-ray clone, hexdump, lens, dot field, name scramble
  ------------------------------------------------------------------ */
  const hero = $('#home');
  const heroBase = $('#heroBase');
  const heroXray = $('#heroXray');
  const hexdump = $('#hexdump');
  const lens = $('#lens');
  const lensCoords = $('#lensCoords');
  const hint = $('.hero-hint');
  const canvas = $('#heroField');
  const ctx = canvas.getContext('2d');

  // 1. Clone the hero content into the x-ray layer so both layouts line up exactly.
  const baseInner = $('.hero-inner', heroBase);
  const xrayInner = baseInner.cloneNode(true);
  $$('[id]', xrayInner).forEach((el) => el.removeAttribute('id'));
  $$('a, button', xrayInner).forEach((el) => el.setAttribute('tabindex', '-1'));
  xrayInner.setAttribute('inert', '');
  heroXray.appendChild(xrayInner);

  const note = document.createElement('div');
  note.className = 'xray-note';
  note.textContent = '// inspection report\nxss ............ sanitized\ncsrf ........... token ok\nheaders ........ hardened\nsecrets ........ none found\nverdict ........ hire';
  xrayInner.appendChild(note);

  const tagTargets = [
    ['.eyebrow', 'p.eyebrow'],
    ['.hero-name', 'h1.hero-name'],
    ['.hero-statement', 'p.statement'],
    ['.hero-cta .button--solid', 'a.cta'],
    ['.hero-meta', 'ul.meta']
  ];

  function labelXray() {
    tagTargets.forEach(([sel, label]) => {
      const src = $(sel, baseInner);
      const dst = $(sel, xrayInner);
      if (!src || !dst) return;
      const r = src.getBoundingClientRect();
      dst.setAttribute('data-tag', `${label}  ${Math.round(r.width)}×${Math.round(r.height)}`);
    });
  }

  // 2. Hexdump background built from real text about Maryam.
  const source = 'MARYAM INAM // DATA ENGINEERING // MACHINE LEARNING // CYBERSECURITY // SPACEORG // WBRAINS // NATIONAL CERT // XGBOOST DJANGO FASTAPI REACT // BURP SUITE NMAP METASPLOIT // RAWALPINDI PK // ';
  function buildHexdump() {
    const lineH = 18;
    const charW = 7.3;
    const rows = Math.ceil(hero.clientHeight / lineH) + 2;
    const bytesPerRow = Math.max(8, Math.min(32, Math.floor((hero.clientWidth / charW - 12) / 4.2)));
    let out = '';
    let p = 0;
    for (let r = 0; r < rows; r++) {
      let hex = '';
      let ascii = '';
      for (let b = 0; b < bytesPerRow; b++) {
        const ch = source[p % source.length];
        p++;
        hex += ch.charCodeAt(0).toString(16).padStart(2, '0') + ' ';
        ascii += ch;
      }
      out += `${(r * bytesPerRow).toString(16).padStart(8, '0')}  ${hex} |${ascii}|\n`;
    }
    hexdump.textContent = out;
  }

  // 3. Dot field + lens animation.
  const state = {
    w: 0, h: 0, dpr: 1,
    x: 0, y: 0, tx: 0, ty: 0,
    r: 0, tr: 0,
    pointerActive: false,
    t: 0,
    running: false,
    inView: true,
    ready: false
  };
  const LENS_R = () => Math.max(90, Math.min(170, state.w * 0.13));

  function resizeHero() {
    state.w = hero.clientWidth;
    state.h = hero.clientHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = state.w * state.dpr;
    canvas.height = state.h * state.dpr;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    if (!state.x) { state.x = state.w * 0.62; state.y = state.h * 0.45; }
    buildHexdump();
    labelXray();
    if (reducedMotion) drawField();
  }

  function dotColor() {
    return getComputedStyle(html).getPropertyValue('--dot').trim() || '255,255,255';
  }
  let dotRGB = dotColor();
  new MutationObserver(() => { dotRGB = dotColor(); if (reducedMotion) drawField(); })
    .observe(html, { attributes: true, attributeFilter: ['data-theme'] });

  function drawField() {
    const { w, h, x, y, r } = state;
    ctx.clearRect(0, 0, w, h);
    const gap = 28;
    const reach = Math.max(r * 2.4, 220);
    for (let gx = gap / 2; gx < w; gx += gap) {
      for (let gy = gap / 2; gy < h; gy += gap) {
        const dx = gx - x;
        const dy = gy - y;
        const d = Math.sqrt(dx * dx + dy * dy);
        let a = 0.09;
        let px = gx;
        let py = gy;
        let size = 1;
        if (d < reach && r > 1) {
          const k = 1 - d / reach;
          a += k * 0.45;
          size += k * 1.2;
          const push = k * k * 14;
          px += (dx / (d || 1)) * push;
          py += (dy / (d || 1)) * push;
        }
        ctx.fillStyle = `rgba(${dotRGB},${a.toFixed(3)})`;
        ctx.fillRect(px - size / 2, py - size / 2, size, size);
      }
    }
  }

  function applyLens() {
    const { x, y, r } = state;
    heroXray.style.setProperty('--lens-r', `${r.toFixed(1)}px`);
    heroXray.style.setProperty('--lx', `${x.toFixed(1)}px`);
    heroXray.style.setProperty('--ly', `${y.toFixed(1)}px`);
    lens.style.setProperty('--lens-r', `${r.toFixed(1)}px`);
    lens.style.setProperty('--lxp', `${x.toFixed(1)}px`);
    lens.style.setProperty('--lyp', `${y.toFixed(1)}px`);
    lens.style.setProperty('--lens-o', r > 4 ? '1' : '0');
    lensCoords.textContent = `${String(Math.round(x)).padStart(4, '0')} · ${String(Math.round(y)).padStart(4, '0')}`;
  }

  function frame() {
    if (!state.running) return;
    state.t += 1 / 60;

    if (!state.pointerActive) {
      // Autopilot: the lens drifts on a slow Lissajous path until someone takes over.
      state.tx = state.w * (0.55 + 0.3 * Math.sin(state.t * 0.35));
      state.ty = state.h * (0.5 + 0.24 * Math.sin(state.t * 0.58 + 1.2));
      state.tr = state.ready ? LENS_R() : 0;
    }

    const ease = state.pointerActive ? 0.2 : 0.06;
    state.x += (state.tx - state.x) * ease;
    state.y += (state.ty - state.y) * ease;
    state.r += (state.tr - state.r) * 0.12;

    applyLens();
    drawField();
    requestAnimationFrame(frame);
  }

  function startLoop() {
    if (state.running || reducedMotion) return;
    state.running = true;
    requestAnimationFrame(frame);
  }
  function stopLoop() { state.running = false; }

  new IntersectionObserver(([entry]) => {
    state.inView = entry.isIntersecting;
    if (entry.isIntersecting && !document.hidden) startLoop(); else stopLoop();
  }).observe(hero);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop(); else if (state.inView) startLoop();
  });

  function pointerTo(e) {
    const rect = hero.getBoundingClientRect();
    state.tx = e.clientX - rect.left;
    state.ty = e.clientY - rect.top;
    state.tr = LENS_R();
    state.pointerActive = true;
    hint.classList.add('is-hidden');
    if (reducedMotion) {
      state.x = state.tx; state.y = state.ty; state.r = state.tr;
      applyLens();
      drawField();
    }
  }

  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || e.pointerType === 'pen' || e.buttons) pointerTo(e);
  });
  hero.addEventListener('pointerdown', pointerTo);
  hero.addEventListener('pointerleave', () => {
    state.pointerActive = false;
    if (reducedMotion) { state.r = 0; applyLens(); drawField(); }
  });

  // 4. Name decryption effect, applied to both layers in sync.
  function scramble() {
    const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*/<>0123456789';
    const groups = {};
    $$('[data-scramble]').forEach((el) => {
      const key = el.dataset.scramble;
      (groups[key] = groups[key] || []).push(el);
    });
    if (reducedMotion) return Promise.resolve();

    const duration = 1300;
    const start = performance.now();
    return new Promise((resolve) => {
      function step(now) {
        const p = Math.min(1, (now - start) / duration);
        Object.entries(groups).forEach(([word, els], gi) => {
          const local = Math.max(0, Math.min(1, (p - gi * 0.12) / 0.88));
          const reveal = Math.floor(local * word.length);
          let out = '';
          for (let i = 0; i < word.length; i++) {
            out += i < reveal ? word[i] : glyphs[(Math.random() * glyphs.length) | 0];
          }
          els.forEach((el) => { el.textContent = out; });
        });
        if (p < 1) requestAnimationFrame(step);
        else {
          Object.entries(groups).forEach(([word, els]) => els.forEach((el) => { el.textContent = word; }));
          resolve();
        }
      }
      requestAnimationFrame(step);
    });
  }

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeHero, 120);
  });

  resizeHero();
  if (document.fonts?.ready) document.fonts.ready.then(labelXray);

  scramble().then(() => {
    state.ready = true;
    labelXray();
    if (reducedMotion) {
      state.x = state.w * 0.66; state.y = state.h * 0.42; state.r = LENS_R();
      applyLens();
      drawField();
    }
  });
  startLoop();

  /* ------------------------------------------------------------------
     Reveal on scroll + stat counters
  ------------------------------------------------------------------ */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach((el, i) => {
    el.style.transitionDelay = `${(i % 3) * 60}ms`;
    revealObserver.observe(el);
  });

  const statsEl = $('#stats');
  new IntersectionObserver(([entry], obs) => {
    if (!entry.isIntersecting) return;
    obs.disconnect();
    $$('[data-count]', statsEl).forEach((dd) => {
      const target = Number(dd.dataset.count);
      const suffix = dd.dataset.suffix || '';
      if (reducedMotion) { dd.textContent = target + suffix; return; }
      const start = performance.now();
      const dur = 1200;
      (function tick(now) {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        dd.textContent = Math.round(target * eased) + (p === 1 ? suffix : '');
        if (p < 1) requestAnimationFrame(tick);
      })(start);
    });
  }, { threshold: 0.4 }).observe(statsEl);

  /* ------------------------------------------------------------------
     Case files: filters + spotlight / tilt
  ------------------------------------------------------------------ */
  const cases = $$('.case');
  const filters = $$('.filter');

  function applyFilter(name) {
    filters.forEach((f) => {
      const on = f.dataset.filter === name;
      f.classList.toggle('is-active', on);
      f.setAttribute('aria-pressed', String(on));
    });
    cases.forEach((c) => {
      const match = name === 'all' || c.dataset.domain.split(' ').includes(name);
      c.classList.toggle('is-hidden', !match);
      if (match) c.classList.add('is-visible');
    });
  }
  filters.forEach((f) => f.addEventListener('click', () => applyFilter(f.dataset.filter)));

  cases.forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      if (finePointer && !reducedMotion && !card.classList.contains('case--feature')) {
        card.style.transform = `perspective(900px) rotateX(${((0.5 - py) * 5).toFixed(2)}deg) rotateY(${((px - 0.5) * 5).toFixed(2)}deg) translateY(-3px)`;
      }
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });

  /* ------------------------------------------------------------------
     Capabilities: evidence-linked skills
  ------------------------------------------------------------------ */
  const evidenceSources = [...cases, ...$$('.log-entry')];
  const skillButtons = $$('#capGroups [data-skill]');
  const evSkill = $('#evidenceSkill');
  const evCount = $('#evidenceCount');
  const evList = $('#evidenceList');

  const softSkills = new Set(['presenting', 'pitching', 'leadership', 'canva']);

  function evidenceFor(skill) {
    return evidenceSources.filter((el) => (el.dataset.skills || '').split(' ').includes(skill));
  }

  function describe(el) {
    if (el.classList.contains('case')) {
      return { name: el.dataset.name, kind: $('.case__id', el).textContent + ' · case file' };
    }
    return {
      name: `${$('.log-entry__title', el).firstChild.textContent.trim()} at ${$('.log-entry__org', el).textContent}`,
      kind: 'field log'
    };
  }

  function flash(el) {
    if (el.classList.contains('is-hidden')) applyFilter('all');
    el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    el.classList.add('is-evidence');
    setTimeout(() => el.classList.remove('is-evidence'), 2200);
  }

  function selectSkill(btn) {
    skillButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    const skill = btn.dataset.skill;
    const items = evidenceFor(skill);
    evSkill.textContent = btn.textContent.trim();
    evList.innerHTML = '';

    if (!items.length) {
      evCount.textContent = softSkills.has(skill)
        ? 'A working skill, not a project. It shows up in how the work is pitched, presented and led.'
        : 'In my toolkit, but no public case file uses it yet. Ask me about it.';
      return;
    }

    evCount.textContent = `Used in ${items.length} ${items.length === 1 ? 'place' : 'places'}.`;
    items.forEach((el) => {
      const { name, kind } = describe(el);
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = el.classList.contains('case') ? '#projects' : '#experience';
      a.innerHTML = `<span>${escapeHtml(name)}</span><small>${escapeHtml(kind)}</small>`;
      a.addEventListener('click', (e) => { e.preventDefault(); flash(el); });
      li.appendChild(a);
      evList.appendChild(li);
    });
  }

  skillButtons.forEach((btn) => {
    btn.setAttribute('aria-pressed', 'false');
    const n = evidenceFor(btn.dataset.skill).length;
    if (n) btn.dataset.n = n;
    btn.addEventListener('click', () => selectSkill(btn));
  });
  const defaultSkill = skillButtons.find((b) => b.dataset.skill === 'python');
  if (defaultSkill) selectSkill(defaultSkill);

  /* ------------------------------------------------------------------
     Terminal
  ------------------------------------------------------------------ */
  const term = $('#terminal');
  const termBody = $('#terminalBody');
  const termForm = $('#terminalForm');
  const termInput = $('#terminalInput');
  const history = [];
  let histIdx = 0;
  let busy = false;

  const projects = cases.map((c, i) => ({
    n: i + 1,
    id: $('.case__id', c).textContent,
    name: c.dataset.name,
    domain: c.dataset.domain,
    repo: c.dataset.repo,
    url: c.dataset.url,
    metric: $('.case__metric', c).textContent.replace(/\s+/g, ' ').trim()
  }));

  function print(content, cls = 't-out') {
    const p = document.createElement('p');
    p.className = cls;
    p.innerHTML = content;
    termBody.appendChild(p);
    termBody.scrollTop = termBody.scrollHeight;
    return p;
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, reducedMotion ? 0 : ms));

  function goTo(selector) {
    const el = $(selector);
    if (el) el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }

  function helpRow(cmd, desc) {
    const plain = cmd.replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    const dots = '.'.repeat(Math.max(2, 22 - plain.length));
    print(`  <span class="t-ok">${cmd}</span> <span class="t-faint">${dots}</span> ${desc}`);
  }

  const commands = {
    help() {
      print('<span class="t-acc">Available commands</span>');
      helpRow('whoami', 'who you are talking to');
      helpRow('ls projects', 'list case files');
      helpRow('open &lt;n|name&gt;', 'open a project (open 1, open scamshield)');
      helpRow('experience', 'print the field log');
      helpRow('skills', 'print the capability map');
      helpRow('scan', 'run a security scan on this portfolio');
      helpRow('contact', 'ways to reach me');
      helpRow('email', 'copy my email address');
      helpRow('github · linkedin', 'open profiles');
      helpRow('theme [light|dark]', 'switch the colour theme');
      helpRow('history · clear', 'housekeeping');
      helpRow('sudo hire maryam', 'you know you want to');
    },
    whoami() {
      print('<span class="t-acc">Maryam Inam</span>');
      print('Software engineer · Data engineering · Machine learning · Cybersecurity');
      print('Research Assistant at SpaceOrg. Co-founder of WBRAINS. NUST Software Engineering graduate.');
      print('Before that: National CERT, Lynx Information Security and NLC. Based in Rawalpindi, PK.');
      print('I build systems that tell humans from bots, phishing from mail and signal from noise.');
    },
    about() { commands.whoami(); },
    ls(args) {
      if (!args[0] || !/^proj/.test(args[0])) {
        print('about.txt  projects/  skills/  contact.txt');
        return;
      }
      projects.forEach((p) => {
        const live = p.url ? ' <span class="t-ok">● live</span>' : '';
        print(`<span class="t-faint">${p.n}.</span> <span class="t-acc">${p.id}</span>  ${escapeHtml(p.name)} <span class="t-faint">[${p.domain}]</span>${live}`);
      });
      print('<span class="t-faint">Use</span> open &lt;n&gt; <span class="t-faint">to view one.</span>');
    },
    open(args) {
      const q = args.join(' ').toLowerCase();
      if (!q) { print('usage: open &lt;n|name&gt;', 't-err'); return; }
      const p = projects.find((x) => String(x.n) === q || x.id.toLowerCase() === q || x.name.toLowerCase().includes(q));
      if (!p) { print(`open: no case file matches "${escapeHtml(q)}"`, 't-err'); return; }
      print(`<span class="t-acc">${p.id} · ${escapeHtml(p.name)}</span>`);
      print(escapeHtml(p.metric));
      if (p.url) print(`live   → <a href="${p.url}" target="_blank" rel="noreferrer">${p.url}</a>`);
      if (p.repo) print(`source → <a href="${p.repo}" target="_blank" rel="noreferrer">${p.repo}</a>`);
      window.open(p.url || p.repo, '_blank', 'noopener');
    },
    cat(args) {
      const f = (args[0] || '').toLowerCase();
      if (f === 'about.txt') return commands.whoami();
      if (f === 'contact.txt') return commands.contact();
      print(`cat: ${escapeHtml(f)}: No such file`, 't-err');
    },
    experience() {
      $$('.log-entry').forEach((el) => {
        const ts = $('.log-ts', el).textContent;
        print(`<span class="t-faint">[${ts}]</span> ${escapeHtml(describe(el).name)}`);
      });
    },
    skills() {
      $$('.cap__group').forEach((g) => {
        const label = $('.cap__label', g).textContent;
        const items = $$('button', g).map((b) => b.textContent.trim()).join(', ');
        print(`<span class="t-acc">${escapeHtml(label)}</span>`);
        print(`  ${escapeHtml(items)}`);
      });
    },
    contact() {
      print(`email    <a href="mailto:${escapeHtml(EMAIL)}">${escapeHtml(EMAIL)}</a>`);
      print('phone    <a href="tel:+923020555579">+92 302 0555579</a>');
      print('github   <a href="https://github.com/maryaminam" target="_blank" rel="noreferrer">github.com/maryaminam</a>');
      print('linkedin <a href="https://www.linkedin.com/in/maryam-inam-96868b231/" target="_blank" rel="noreferrer">linkedin.com/in/maryam-inam</a>');
    },
    async email() {
      const ok = await copyEmail();
      print(ok ? `<span class="t-ok">✓</span> Copied ${escapeHtml(EMAIL)} to clipboard` : escapeHtml(EMAIL));
    },
    github() { print('Opening github.com/maryaminam…'); window.open('https://github.com/maryaminam', '_blank', 'noopener'); },
    linkedin() { print('Opening LinkedIn…'); window.open('https://www.linkedin.com/in/maryam-inam-96868b231/', '_blank', 'noopener'); },
    theme(args) {
      const t = (args[0] || '').toLowerCase();
      if (t === 'light' || t === 'dark') setTheme(t, true); else toggleTheme();
      print(`theme set to <span class="t-acc">${html.getAttribute('data-theme')}</span>`);
    },
    async scan() {
      const lines = [
        [300, '<span class="t-faint">Starting scan of</span> maryam.portfolio <span class="t-faint">(authorized)</span>'],
        [500, '<span class="t-ok">[+]</span> Active role found · Research Assistant, SpaceOrg'],
        [380, '<span class="t-ok">[+]</span> 3 internships verified · National CERT, Lynx Information Security, NLC'],
        [380, `<span class="t-ok">[+]</span> ${projects.length} case files indexed · security, AI &amp; data, full-stack`],
        [420, `<span class="t-ok">[+]</span> ${projects.filter((p) => p.url).length} live deployments found · ${projects.filter((p) => p.url).map((p) => escapeHtml(p.name)).join(', ')}`],
        [380, '<span class="t-ai">[i]</span> Stack fingerprint: Python · XGBoost · Django · FastAPI · React · PostgreSQL'],
        [460, '<span class="t-acc">[★]</span> WBRAINS · nominated for the Rector\'s Gold Medal'],
        [500, '<span class="t-faint">Checking for vulnerabilities…</span>'],
        [700, '<span class="t-ok">[✓]</span> 0 vulnerabilities. Verdict: <span class="t-acc">hire</span>.']
      ];
      for (const [ms, line] of lines) {
        await wait(ms);
        print(line);
      }
    },
    async sudo(args) {
      if (args.join(' ').toLowerCase().replace(/[-_]/g, ' ') === 'hire maryam') {
        print('[sudo] password for visitor: ********', 't-faint');
        await wait(600);
        print('<span class="t-ok">Access granted.</span> Opening a secure channel…');
        await wait(700);
        goTo('#contact');
        setTimeout(() => $('#name').focus({ preventScroll: true }), reducedMotion ? 0 : 800);
        return;
      }
      print('visitor is not in the sudoers file. This incident will be reported.', 't-err');
    },
    rm(args) {
      print(args.includes('-rf') ? 'Nice try. This system is hardened.' : 'rm: permission denied', 't-err');
    },
    history() { history.forEach((h, i) => print(`<span class="t-faint">${String(i + 1).padStart(3)}</span>  ${escapeHtml(h)}`)); },
    date() { print(escapeHtml(new Date().toString())); },
    echo(args) { print(escapeHtml(args.join(' '))); },
    pwd() { print('/home/visitor/maryam'); },
    exit() { print('There is no exit. Try <span class="t-acc">contact</span> instead.'); },
    clear() { termBody.innerHTML = ''; },
    hello() { print('Hi! Type <span class="t-acc">help</span> to look around.'); },
    hi() { commands.hello(); }
  };
  const completions = ['help', 'whoami', 'ls projects', 'open ', 'experience', 'skills', 'scan', 'contact', 'email', 'github', 'linkedin', 'theme ', 'history', 'clear', 'sudo hire maryam', 'cat about.txt'];

  async function run(raw) {
    const line = raw.trim();
    print(escapeHtml(line) || '&nbsp;', 't-cmd');
    if (!line) return;
    history.push(line);
    histIdx = history.length;
    const [cmd, ...args] = line.split(/\s+/);
    const fn = Object.prototype.hasOwnProperty.call(commands, cmd.toLowerCase()) ? commands[cmd.toLowerCase()] : null;
    busy = true;
    try {
      if (fn) await fn(args);
      else print(`command not found: ${escapeHtml(cmd)}. Type <span class="t-acc">help</span>.`, 't-err');
    } finally {
      busy = false;
    }
  }

  termForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (busy) return;
    const v = termInput.value;
    termInput.value = '';
    run(v);
  });

  termInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (histIdx > 0) termInput.value = history[--histIdx];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      histIdx = Math.min(history.length, histIdx + 1);
      termInput.value = history[histIdx] || '';
    } else if (e.key === 'Tab') {
      const v = termInput.value.toLowerCase();
      if (!v) return;
      const match = completions.find((c) => c.startsWith(v) && c !== v);
      if (match) { e.preventDefault(); termInput.value = match; }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      commands.clear();
    }
  });

  termBody.addEventListener('click', () => {
    if (!window.getSelection().toString()) termInput.focus({ preventScroll: true });
  });

  $$('.terminal__chips [data-cmd]').forEach((b) => b.addEventListener('click', () => {
    if (busy) return;
    run(b.dataset.cmd);
    termInput.focus({ preventScroll: true });
  }));

  function focusTerminal(cmd) {
    goTo('#whoami');
    setTimeout(() => {
      termInput.focus({ preventScroll: true });
      if (cmd && !busy) run(cmd);
    }, reducedMotion ? 0 : 650);
  }
  $$('[data-focus-terminal]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); focusTerminal(); }));

  print('<span class="t-acc">maryam-os</span> <span class="t-faint">v2026.12 · secure shell</span>');
  print('<span class="t-faint">Last login: just now, from your browser</span>');
  print('&nbsp;');
  new IntersectionObserver(([entry], obs) => {
    if (!entry.isIntersecting) return;
    obs.disconnect();
    wait(250).then(() => print('Type <span class="t-acc">help</span> to see what this shell can do, or tap a command below.'));
  }, { threshold: 0.4 }).observe(term);

  /* ------------------------------------------------------------------
     Command palette
  ------------------------------------------------------------------ */
  const palette = $('#palette');
  const paletteInput = $('#paletteInput');
  const paletteList = $('#paletteList');
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  $('#paletteKey').textContent = isMac ? '⌘' : 'Ctrl';

  const openTab = (url) => window.open(url, '_blank', 'noopener');
  const paletteItems = [
    { group: 'Go to', label: 'Home', icon: '~', hint: '#home', keys: 'top hero start', run: () => goTo('#home') },
    { group: 'Go to', label: 'Whoami', icon: '01', hint: '#whoami', keys: 'about terminal', run: () => goTo('#whoami') },
    { group: 'Go to', label: 'Field log', icon: '02', hint: '#experience', keys: 'experience internships work cert', run: () => goTo('#experience') },
    { group: 'Go to', label: 'Case files', icon: '03', hint: '#projects', keys: 'projects work portfolio', run: () => goTo('#projects') },
    { group: 'Go to', label: 'Capabilities', icon: '04', hint: '#skills', keys: 'skills tools stack', run: () => goTo('#skills') },
    { group: 'Go to', label: 'Contact', icon: '05', hint: '#contact', keys: 'email hire message', run: () => goTo('#contact') },
    ...projects.map((p) => ({
      group: 'Case files',
      label: p.name,
      icon: p.id.slice(3),
      hint: p.url ? 'live ↗' : 'source ↗',
      keys: `${p.domain} ${p.metric} project`,
      run: () => openTab(p.url || p.repo)
    })),
    { group: 'Actions', label: 'Copy email address', icon: '@', hint: 'clipboard', keys: 'mail contact clipboard', run: copyEmail },
    { group: 'Actions', label: 'Toggle light / dark theme', icon: '◐', hint: 'theme', keys: 'dark light mode colour color', run: toggleTheme },
    { group: 'Actions', label: 'Open the terminal', icon: '$', hint: 'shell', keys: 'console cli command', run: () => focusTerminal() },
    { group: 'Actions', label: 'Run a security scan', icon: '⌕', hint: 'terminal', keys: 'scan audit', run: () => focusTerminal('scan') },
    { group: 'Actions', label: 'Open GitHub profile', icon: 'gh', hint: '↗', keys: 'code repos source', run: () => openTab('https://github.com/maryaminam') },
    { group: 'Actions', label: 'Open LinkedIn profile', icon: 'in', hint: '↗', keys: 'linkedin network', run: () => openTab('https://www.linkedin.com/in/maryam-inam-96868b231/') }
  ];

  let filtered = paletteItems;
  let selected = 0;

  function renderPalette() {
    const terms = paletteInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    filtered = paletteItems.filter((it) => {
      const hay = `${it.label} ${it.keys} ${it.group}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
    selected = Math.min(selected, Math.max(0, filtered.length - 1));
    paletteList.innerHTML = '';
    if (!filtered.length) {
      paletteList.innerHTML = '<li class="palette__empty">No matches. Try "scan", "email" or a project name.</li>';
      paletteInput.removeAttribute('aria-activedescendant');
      return;
    }
    let lastGroup = '';
    filtered.forEach((it, i) => {
      if (it.group !== lastGroup) {
        const g = document.createElement('li');
        g.className = 'palette__group';
        g.setAttribute('role', 'presentation');
        g.textContent = it.group;
        paletteList.appendChild(g);
        lastGroup = it.group;
      }
      const li = document.createElement('li');
      li.className = 'palette__item';
      li.id = `pi-${i}`;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === selected));
      li.innerHTML = `<span class="pi-icon">${escapeHtml(it.icon)}</span><span>${escapeHtml(it.label)}</span><span class="pi-hint">${escapeHtml(it.hint)}</span>`;
      li.addEventListener('mousemove', () => { if (selected !== i) { selected = i; syncSelection(); } });
      li.addEventListener('click', () => choose(i));
      paletteList.appendChild(li);
    });
    paletteInput.setAttribute('aria-activedescendant', `pi-${selected}`);
  }

  function syncSelection() {
    $$('.palette__item', paletteList).forEach((li) => {
      const on = li.id === `pi-${selected}`;
      li.setAttribute('aria-selected', String(on));
      if (on) li.scrollIntoView({ block: 'nearest' });
    });
    paletteInput.setAttribute('aria-activedescendant', `pi-${selected}`);
  }

  function choose(i) {
    const it = filtered[i];
    if (!it) return;
    closePalette();
    it.run();
  }

  function openPalette() {
    if (palette.open) return;
    setMenu(false);
    paletteInput.value = '';
    selected = 0;
    renderPalette();
    palette.showModal();
    paletteInput.focus();
  }
  function closePalette() { if (palette.open) palette.close(); }

  $('#paletteOpen').addEventListener('click', openPalette);
  paletteInput.addEventListener('input', () => { selected = 0; renderPalette(); });
  paletteInput.addEventListener('keydown', (e) => {
    const n = Math.max(1, filtered.length);
    if (e.key === 'ArrowDown') { e.preventDefault(); selected = (selected + 1) % n; syncSelection(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); selected = (selected - 1 + n) % n; syncSelection(); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(selected); }
  });
  palette.addEventListener('click', (e) => { if (e.target === palette) closePalette(); });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (palette.open) closePalette(); else openPalette();
      return;
    }
    const active = document.activeElement;
    const typing = active && (/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) || active.isContentEditable);
    if (e.key === '/' && !typing && !palette.open) {
      e.preventDefault();
      openPalette();
    }
    if (e.key === 'Escape') setMenu(false);
  });

  /* ------------------------------------------------------------------
     Contact
  ------------------------------------------------------------------ */
  const copyBtn = $('#copyEmail');
  const copyLabel = $('#copyEmailLabel');
  copyBtn.addEventListener('click', async () => {
    const ok = await copyEmail();
    copyLabel.textContent = ok ? 'Copied ✓' : 'Copy failed: select the address above';
    setTimeout(() => { copyLabel.textContent = 'Click to copy'; }, 2000);
  });

  $('#contactForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#name').value.trim();
    const email = $('#email').value.trim();
    const message = $('#message').value.trim();
    const subject = encodeURIComponent(`Portfolio inquiry from ${name || 'a visitor'}`);
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
    $('#formStatus').textContent = '> opening your email client…';
    window.location.href = `mailto:${EMAIL}?subject=${subject}&body=${body}`;
  });

  $('#footerYear').textContent = new Date().getFullYear();
})();
