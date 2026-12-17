(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const pad = (n, l = 2) => String(Math.floor(n)).padStart(l, '0');
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  // тихое видео для старых браузеров без Wake Lock API
  const NOSLEEP_SRC = 'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAJKEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEeTbuMU6uEHFO7a1OsggI07AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjAuMTYuMTAwV0GNTGF2ZjYwLjE2LjEwMESJiECPQAAAAAAAFlSua8GuAQAAAAAAADjXgQFzxYigwU0sqOwHw5yBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhAvrwgDgibCBQLqBQJqBAhJUw2f8c3OgY8CAZ8iaRaOHRU5DT0RFUkSHjUxhdmY2MC4xNi4xMDBzc9ZjwItjxYigwU0sqOwHw2fIoUWjh0VOQ09ERVJEh5RMYXZjNjAuMzEuMTAyIGxpYnZweGfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDEuMDAwMDAwMDAwAB9DtnVAj+eBAKOqgQAAgPACAJ0BKkAAQAAARwiFhYiFhIgCAgAGcDxCYAqyIPcwAP7/q1CAo5aBAMgA0QEAARAQABgAGFgv9AAIjoAAo5aBAZAA0QEAARAQABgAGFgv9AAIjoAAo5aBAlgA0QEAARAQABgAGFgv9AAIjoAAo5aBAyAA0QEAARAQABgAGFgv9AAIjoAAHFO7a5G7j7OBALeK94EB8YIBn/CBAw==';

  /* =====================================================
     НЕ ДАЁМ ЭКРАНУ ГАСНУТЬ
     ===================================================== */
  const awakeBtn = $('#awake');
  const awakeText = $('#awakeText');
  let wantAwake = load('prime-awake', true);
  let sentinel = null;
  let fallbackVideo = null;

  function paintAwake() {
    const active = wantAwake && (sentinel || (fallbackVideo && !fallbackVideo.paused));
    awakeBtn.classList.toggle('is-on', !!active);
    awakeBtn.setAttribute('aria-pressed', String(wantAwake));
    awakeText.textContent = !wantAwake ? 'Экран может погаснуть'
      : active ? 'Экран не гаснет' : 'Нажмите, чтобы экран не гас';
  }

  async function acquire() {
    if (!wantAwake || document.visibilityState !== 'visible') return;
    if ('wakeLock' in navigator) {
      if (sentinel) return;
      try {
        sentinel = await navigator.wakeLock.request('screen');
        sentinel.addEventListener('release', () => { sentinel = null; paintAwake(); });
      } catch { sentinel = null; }
    } else {
      if (!fallbackVideo) {
        fallbackVideo = document.createElement('video');
        fallbackVideo.src = NOSLEEP_SRC;
        fallbackVideo.muted = true; fallbackVideo.loop = true; fallbackVideo.playsInline = true;
        fallbackVideo.setAttribute('playsinline', '');
        Object.assign(fallbackVideo.style, { position: 'fixed', width: '1px', height: '1px', opacity: '0.01', pointerEvents: 'none', left: '0', top: '0' });
        document.body.appendChild(fallbackVideo);
      }
      try { await fallbackVideo.play(); } catch {}
    }
    paintAwake();
  }

  async function release() {
    if (sentinel) { try { await sentinel.release(); } catch {} sentinel = null; }
    if (fallbackVideo) fallbackVideo.pause();
    paintAwake();
  }

  awakeBtn.addEventListener('click', () => {
    wantAwake = !wantAwake;
    save('prime-awake', wantAwake);
    wantAwake ? acquire() : release();
  });
  // вкладка снова видна — замок надо взять заново
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') acquire(); });
  // Safari и др. требуют жест пользователя
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => acquire(), { passive: true }));
  acquire(); paintAwake();

  /* =====================================================
     ЦИФЕРБЛАТ: риски и дуга
     ===================================================== */
  const R = 140, CIRC = 2 * Math.PI * R;
  function buildTicks(id) {
    const g = $(id), NS = 'http://www.w3.org/2000/svg';
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * 2 * Math.PI, big = i % 5 === 0;
      const r1 = 150, r2 = big ? 158 : 154;
      const l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', 180 + Math.sin(a) * r1); l.setAttribute('y1', 180 - Math.cos(a) * r1);
      l.setAttribute('x2', 180 + Math.sin(a) * r2); l.setAttribute('y2', 180 - Math.cos(a) * r2);
      l.setAttribute('class', 'tick' + (big ? ' big' : ''));
      g.appendChild(l);
    }
  }
  buildTicks('#swTicks'); buildTicks('#tmTicks');
  function setArc(bar, dot, frac) {
    frac = Math.min(1, Math.max(0, frac));
    bar.style.strokeDasharray = CIRC;
    bar.style.strokeDashoffset = CIRC * (1 - frac);
    dot.setAttribute('transform', 'rotate(' + (frac * 360) + ' 180 180)');
  }

  /* =====================================================
     ВКЛАДКИ
     ===================================================== */
  const tabsEl = $('.tabs');
  let activeTab = 'sw';
  function setTab(name) {
    activeTab = name;
    tabsEl.dataset.active = name;
    $$('.tab').forEach(t => {
      const on = t.dataset.tab === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
    });
    $('#panel-sw').classList.toggle('is-active', name === 'sw');
    $('#panel-tm').classList.toggle('is-active', name === 'tm');
    updateTitle();
  }
  $$('.tab').forEach(t => t.addEventListener('click', () => setTab(t.dataset.tab)));

  /* =====================================================
     СЕКУНДОМЕР
     ===================================================== */
  const sw = Object.assign({ elapsed: 0, running: false, startedAt: 0, laps: [] }, load('prime-sw', {}));
  if (sw.running) sw.startedAt = sw.startedAt || Date.now();

  const swNow = () => sw.running ? sw.elapsed + (Date.now() - sw.startedAt) : sw.elapsed;
  const fmtSw = ms => {
    const t = Math.floor(ms / 10);
    const cs = t % 100, s = Math.floor(t / 100) % 60, m = Math.floor(t / 6000) % 60, h = Math.floor(t / 360000);
    return { main: (h ? pad(h) + ':' : '') + pad(m) + ':' + pad(s), cs: '.' + pad(cs) };
  };
  const fmtPlain = ms => { const f = fmtSw(ms); return f.main + f.cs; };

  const swTime = $('#swTime'), swLapNow = $('#swLapNow');
  const swDial = $('#swDial'), swBar = $('#swBar'), swDot = $('#swDot');
  const swToggle = $('#swToggle'), swLapBtn = $('#swLap'), swReset = $('#swReset');
  const lapsBox = $('#laps'), lapsList = $('#lapsList');

  function swPersist() { save('prime-sw', sw); }

  function renderLaps() {
    lapsBox.hidden = sw.laps.length === 0;
    const splits = sw.laps.map((t, i) => t - (sw.laps[i - 1] || 0));
    let best = -1, worst = -1;
    if (splits.length > 1) {
      best = splits.indexOf(Math.min(...splits));
      worst = splits.indexOf(Math.max(...splits));
    }
    lapsList.innerHTML = '';
    for (let i = splits.length - 1; i >= 0; i--) {
      const li = document.createElement('li');
      li.className = 'lap' + (i === best ? ' best' : '') + (i === worst ? ' worst' : '');
      li.innerHTML = `<span>${pad(i + 1)}</span><span>${fmtPlain(splits[i])}</span><span>${fmtPlain(sw.laps[i])}</span>`;
      lapsList.appendChild(li);
    }
  }

  function renderSw() {
    const ms = swNow();
    const f = fmtSw(ms);
    swTime.innerHTML = `${f.main}<span class="cs">${f.cs}</span>`;
    swTime.classList.toggle('long', f.main.length > 5);
    swDial.classList.toggle('run', sw.running);
    setArc(swBar, swDot, (ms % 60000) / 60000);
    const lastLap = sw.laps.length ? sw.laps[sw.laps.length - 1] : 0;
    swLapNow.textContent = `Круг ${sw.laps.length + 1} · ${fmtPlain(ms - lastLap)}`;
    swToggle.textContent = sw.running ? 'Пауза' : (sw.elapsed > 0 ? 'Продолжить' : 'Старт');
    swToggle.classList.toggle('is-running', sw.running);
    swLapBtn.disabled = !sw.running;
    swReset.disabled = sw.running || (sw.elapsed === 0 && sw.laps.length === 0);
  }

  function swStartPause() {
    if (sw.running) { sw.elapsed = swNow(); sw.running = false; }
    else { sw.startedAt = Date.now(); sw.running = true; acquire(); }
    swPersist(); renderSw(); updateTitle();
  }
  function swLap() {
    if (!sw.running) return;
    sw.laps.push(swNow()); swPersist(); renderLaps(); renderSw();
  }
  function swDoReset() {
    if (sw.running) return;
    sw.elapsed = 0; sw.laps = []; swPersist(); renderLaps(); renderSw(); updateTitle();
  }
  swToggle.addEventListener('click', swStartPause);
  swLapBtn.addEventListener('click', swLap);
  swReset.addEventListener('click', swDoReset);

  /* =====================================================
     ТАЙМЕР
     ===================================================== */
  const tm = Object.assign({ dur: 300000, remaining: 300000, running: false, endAt: 0, done: false }, load('prime-tm', {}));
  const tmH = $('#tmH'), tmM = $('#tmM'), tmS = $('#tmS');
  const tmToggle = $('#tmToggle'), tmReset = $('#tmReset');
  const tmStatus = $('#tmStatus'), ringBar = $('#ringBar'), tmDot = $('#tmDot'), ringWrap = $('#tmDial');
  const presets = $('#presets');

  const tmLeft = () => tm.running ? Math.max(0, tm.endAt - Date.now()) : tm.remaining;
  const tmPersist = () => save('prime-tm', tm);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function setInputs(ms) {
    const total = Math.ceil(ms / 1000);
    tmH.value = pad(Math.floor(total / 3600));
    tmM.value = pad(Math.floor(total / 60) % 60);
    tmS.value = pad(total % 60);
  }
  function readInputs() {
    const h = clamp(parseInt(tmH.value, 10) || 0, 0, 99);
    const m = clamp(parseInt(tmM.value, 10) || 0, 0, 59);
    const s = clamp(parseInt(tmS.value, 10) || 0, 0, 59);
    return (h * 3600 + m * 60 + s) * 1000;
  }
  const idle = () => !tm.running && !tm.done && tm.remaining === tm.dur;

  function renderTm() {
    const left = tmLeft();
    const locked = tm.running || tm.done || tm.remaining !== tm.dur;
    [tmH, tmM, tmS].forEach(i => (i.readOnly = locked));
    presets.classList.toggle('is-locked', locked);
    if (document.activeElement && ![tmH, tmM, tmS].includes(document.activeElement) || locked) setInputs(left);

    const frac = tm.dur > 0 ? left / tm.dur : 0;
    setArc(ringBar, tmDot, tm.done ? 1 : frac);
    ringWrap.classList.toggle('is-done', tm.done);
    ringWrap.classList.toggle('run', tm.running);

    tmStatus.textContent = tm.done ? 'Время вышло'
      : tm.running ? 'Идёт отсчёт'
      : locked ? 'Пауза'
      : tm.dur ? 'Готов к запуску' : 'Выберите время';

    tmToggle.textContent = tm.done ? 'Заново' : tm.running ? 'Пауза' : (locked ? 'Продолжить' : 'Старт');
    tmToggle.classList.toggle('is-running', tm.running);
    tmToggle.disabled = !tm.done && tm.dur === 0;
    tmReset.disabled = !locked;

    $$('button', presets).forEach(b => b.classList.toggle('is-on', !locked && +b.dataset.min * 60000 === tm.dur));
  }

  function setDuration(ms) {
    tm.dur = ms; tm.remaining = ms; tm.running = false; tm.done = false;
    tmPersist(); setInputs(ms); renderTm(); updateTitle();
  }

  let audioCtx = null;
  function ensureAudio() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch {}
  }
  function chime() {
    if (!audioCtx) return;
    const notes = [880, 1174.66, 1318.5, 1760];
    notes.forEach((f, i) => {
      const t = audioCtx.currentTime + i * 0.28;
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g).connect(audioCtx.destination);
      o.start(t); o.stop(t + 1);
    });
  }
  let chimeTimer = null;
  function finish() {
    tm.running = false; tm.done = true; tm.remaining = 0; tmPersist();
    chime();
    chimeTimer = setTimeout(chime, 2600);
    if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);
    renderTm(); updateTitle();
  }

  function tmStartPause() {
    ensureAudio();
    if (tm.done) { clearTimeout(chimeTimer); tm.done = false; tm.remaining = tm.dur; }
    if (tm.running) {
      tm.remaining = tmLeft(); tm.running = false;
    } else {
      if (idle()) { tm.dur = tm.remaining = readInputs(); }
      if (tm.remaining <= 0) return;
      tm.endAt = Date.now() + tm.remaining; tm.running = true; acquire();
    }
    tmPersist(); renderTm(); updateTitle();
  }
  function tmDoReset() {
    clearTimeout(chimeTimer);
    tm.running = false; tm.done = false; tm.remaining = tm.dur;
    tmPersist(); renderTm(); updateTitle();
  }
  tmToggle.addEventListener('click', tmStartPause);
  tmReset.addEventListener('click', tmDoReset);

  presets.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    setDuration(+b.dataset.min * 60000);
  });

  [tmH, tmM, tmS].forEach(inp => {
    inp.addEventListener('focus', () => inp.select());
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 2); });
    const commit = () => {
      if (inp.readOnly) return;
      const ms = readInputs();
      setDuration(ms);
    };
    inp.addEventListener('blur', commit);
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault(); if (inp.readOnly) return;
        const max = inp === tmH ? 99 : 59;
        inp.value = pad(clamp((parseInt(inp.value, 10) || 0) + (e.key === 'ArrowUp' ? 1 : -1), 0, max));
        commit();
      }
      e.stopPropagation(); // не запускать горячие клавиши при вводе
    });
  });

  /* =====================================================
     ЗАГОЛОВОК ВКЛАДКИ
     ===================================================== */
  function updateTitle() {
    if (tm.done) { document.title = '⏰ Время вышло · Prime'; return; }
    if (activeTab === 'tm' && tm.running) {
      const t = Math.ceil(tmLeft() / 1000);
      document.title = `${pad(t / 3600)}:${pad(t / 60 % 60)}:${pad(t % 60)} · Таймер`; return;
    }
    if (activeTab === 'sw' && sw.running) { document.title = fmtPlain(swNow()) + ' · Секундомер'; return; }
    if (tm.running) {
      const t = Math.ceil(tmLeft() / 1000);
      document.title = `${pad(t / 3600)}:${pad(t / 60 % 60)}:${pad(t % 60)} · Таймер`; return;
    }
    if (sw.running) { document.title = fmtPlain(swNow()) + ' · Секундомер'; return; }
    document.title = 'Prime · Время';
  }

  /* =====================================================
     ГЛАВНЫЙ ЦИКЛ
     ===================================================== */
  let lastTitle = 0;
  function frame(now) {
    if (sw.running) renderSw();
    if (tm.running) {
      if (tmLeft() <= 0) finish(); else renderTm();
    }
    if ((sw.running || tm.running) && now - lastTitle > 250) { lastTitle = now; updateTitle(); }
    requestAnimationFrame(frame);
  }
  // если вкладка в фоне, rAF замирает — дублируем таймером
  setInterval(() => {
    if (document.hidden) {
      if (tm.running && tmLeft() <= 0) finish();
      updateTitle();
    }
  }, 500);

  /* =====================================================
     ГОРЯЧИЕ КЛАВИШИ
     ===================================================== */
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === '1') setTab('sw');
    else if (k === '2') setTab('tm');
    else if (k === ' ' || k === 'spacebar') {
      e.preventDefault();
      activeTab === 'sw' ? swStartPause() : tmStartPause();
    }
    else if (k === 'l' || k === 'д') { if (activeTab === 'sw') swLap(); }
    else if (k === 'r' || k === 'к') { activeTab === 'sw' ? swDoReset() : tmDoReset(); }
  });
  // чтобы пробел не нажимал сфокусированную кнопку второй раз
  $$('button').forEach(b => b.addEventListener('keyup', e => { if (e.key === ' ') e.preventDefault(); }));

  /* старт */
  if (tm.running && tmLeft() <= 0) { finish(); }
  setInputs(tm.done ? 0 : tmLeft());
  renderLaps(); renderSw(); renderTm(); updateTitle();
  requestAnimationFrame(frame);
})();
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const pad = (n, l = 2) => String(Math.floor(n)).padStart(l, '0');
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  // тихое видео для старых браузеров без Wake Lock API
  const NOSLEEP_SRC = 'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAJKEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEeTbuMU6uEHFO7a1OsggI07AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjAuMTYuMTAwV0GNTGF2ZjYwLjE2LjEwMESJiECPQAAAAAAAFlSua8GuAQAAAAAAADjXgQFzxYigwU0sqOwHw5yBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhAvrwgDgibCBQLqBQJqBAhJUw2f8c3OgY8CAZ8iaRaOHRU5DT0RFUkSHjUxhdmY2MC4xNi4xMDBzc9ZjwItjxYigwU0sqOwHw2fIoUWjh0VOQ09ERVJEh5RMYXZjNjAuMzEuMTAyIGxpYnZweGfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDEuMDAwMDAwMDAwAB9DtnVAj+eBAKOqgQAAgPACAJ0BKkAAQAAARwiFhYiFhIgCAgAGcDxCYAqyIPcwAP7/q1CAo5aBAMgA0QEAARAQABgAGFgv9AAIjoAAo5aBAZAA0QEAARAQABgAGFgv9AAIjoAAo5aBAlgA0QEAARAQABgAGFgv9AAIjoAAo5aBAyAA0QEAARAQABgAGFgv9AAIjoAAHFO7a5G7j7OBALeK94EB8YIBn/CBAw==';

  /* =====================================================
     НЕ ДАЁМ ЭКРАНУ ГАСНУТЬ
     ===================================================== */
  const awakeBtn = $('#awake');
  const awakeText = $('#awakeText');
  let wantAwake = load('prime-awake', true);
  let sentinel = null;
  let fallbackVideo = null;

  function paintAwake() {
    const active = wantAwake && (sentinel || (fallbackVideo && !fallbackVideo.paused));
    awakeBtn.classList.toggle('is-on', !!active);
    awakeBtn.setAttribute('aria-pressed', String(wantAwake));
    awakeText.textContent = !wantAwake ? 'Экран может погаснуть'
      : active ? 'Экран не гаснет' : 'Нажмите, чтобы экран не гас';
  }

  async function acquire() {
    if (!wantAwake || document.visibilityState !== 'visible') return;
    if ('wakeLock' in navigator) {
      if (sentinel) return;
      try {
        sentinel = await navigator.wakeLock.request('screen');
        sentinel.addEventListener('release', () => { sentinel = null; paintAwake(); });
      } catch { sentinel = null; }
    } else {
      if (!fallbackVideo) {
        fallbackVideo = document.createElement('video');
        fallbackVideo.src = NOSLEEP_SRC;
        fallbackVideo.muted = true; fallbackVideo.loop = true; fallbackVideo.playsInline = true;
        fallbackVideo.setAttribute('playsinline', '');
        Object.assign(fallbackVideo.style, { position: 'fixed', width: '1px', height: '1px', opacity: '0.01', pointerEvents: 'none', left: '0', top: '0' });
        document.body.appendChild(fallbackVideo);
      }
      try { await fallbackVideo.play(); } catch {}
    }
    paintAwake();
  }

  async function release() {
    if (sentinel) { try { await sentinel.release(); } catch {} sentinel = null; }
    if (fallbackVideo) fallbackVideo.pause();
    paintAwake();
  }

  awakeBtn.addEventListener('click', () => {
    wantAwake = !wantAwake;
    save('prime-awake', wantAwake);
    wantAwake ? acquire() : release();
  });
  // вкладка снова видна — замок надо взять заново
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') acquire(); });
  // Safari и др. требуют жест пользователя
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => acquire(), { passive: true }));
  acquire(); paintAwake();

  /* =====================================================
     ВКЛАДКИ
     ===================================================== */
  const tabsEl = $('.tabs');
  let activeTab = 'sw';
  function setTab(name) {
    activeTab = name;
    tabsEl.dataset.active = name;
    $$('.tab').forEach(t => {
      const on = t.dataset.tab === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
    });
    $('#panel-sw').classList.toggle('is-active', name === 'sw');
    $('#panel-tm').classList.toggle('is-active', name === 'tm');
    updateTitle();
  }
  $$('.tab').forEach(t => t.addEventListener('click', () => setTab(t.dataset.tab)));

  /* =====================================================
     СЕКУНДОМЕР
     ===================================================== */
  const sw = Object.assign({ elapsed: 0, running: false, startedAt: 0, laps: [] }, load('prime-sw', {}));
  if (sw.running) sw.startedAt = sw.startedAt || Date.now();

  const swNow = () => sw.running ? sw.elapsed + (Date.now() - sw.startedAt) : sw.elapsed;
  const fmtSw = ms => {
    const t = Math.floor(ms / 10);
    const cs = t % 100, s = Math.floor(t / 100) % 60, m = Math.floor(t / 6000) % 60, h = Math.floor(t / 360000);
    return { main: (h ? pad(h) + ':' : '') + pad(m) + ':' + pad(s), cs: '.' + pad(cs) };
  };
  const fmtPlain = ms => { const f = fmtSw(ms); return f.main + f.cs; };

  const swTime = $('#swTime'), swLapNow = $('#swLapNow');
  const swToggle = $('#swToggle'), swLapBtn = $('#swLap'), swReset = $('#swReset');
  const lapsBox = $('#laps'), lapsList = $('#lapsList');

  function swPersist() { save('prime-sw', sw); }

  function renderLaps() {
    lapsBox.hidden = sw.laps.length === 0;
    const splits = sw.laps.map((t, i) => t - (sw.laps[i - 1] || 0));
    let best = -1, worst = -1;
    if (splits.length > 1) {
      best = splits.indexOf(Math.min(...splits));
      worst = splits.indexOf(Math.max(...splits));
    }
    lapsList.innerHTML = '';
    for (let i = splits.length - 1; i >= 0; i--) {
      const li = document.createElement('li');
      li.className = 'lap' + (i === best ? ' best' : '') + (i === worst ? ' worst' : '');
      li.innerHTML = `<span>${pad(i + 1)}</span><span>${fmtPlain(splits[i])}</span><span>${fmtPlain(sw.laps[i])}</span>`;
      lapsList.appendChild(li);
    }
  }

  function renderSw() {
    const ms = swNow();
    const f = fmtSw(ms);
    swTime.innerHTML = `${f.main}<span class="cs">${f.cs}</span>`;
    const lastLap = sw.laps.length ? sw.laps[sw.laps.length - 1] : 0;
    swLapNow.textContent = `Круг ${sw.laps.length + 1} · ${fmtPlain(ms - lastLap)}`;
    swToggle.textContent = sw.running ? 'Пауза' : (sw.elapsed > 0 ? 'Продолжить' : 'Старт');
    swToggle.classList.toggle('is-running', sw.running);
    swLapBtn.disabled = !sw.running;
    swReset.disabled = sw.running || (sw.elapsed === 0 && sw.laps.length === 0);
  }

  function swStartPause() {
    if (sw.running) { sw.elapsed = swNow(); sw.running = false; }
    else { sw.startedAt = Date.now(); sw.running = true; acquire(); }
    swPersist(); renderSw(); updateTitle();
  }
  function swLap() {
    if (!sw.running) return;
    sw.laps.push(swNow()); swPersist(); renderLaps(); renderSw();
  }
  function swDoReset() {
    if (sw.running) return;
    sw.elapsed = 0; sw.laps = []; swPersist(); renderLaps(); renderSw(); updateTitle();
  }
  swToggle.addEventListener('click', swStartPause);
  swLapBtn.addEventListener('click', swLap);
  swReset.addEventListener('click', swDoReset);

  /* =====================================================
     ТАЙМЕР
     ===================================================== */
  const tm = Object.assign({ dur: 300000, remaining: 300000, running: false, endAt: 0, done: false }, load('prime-tm', {}));
  const tmH = $('#tmH'), tmM = $('#tmM'), tmS = $('#tmS');
  const tmToggle = $('#tmToggle'), tmReset = $('#tmReset');
  const tmStatus = $('#tmStatus'), ringBar = $('#ringBar'), ringWrap = $('.ring-wrap');
  const presets = $('#presets');
  const CIRC = 2 * Math.PI * 150;
  ringBar.style.strokeDasharray = CIRC;

  const tmLeft = () => tm.running ? Math.max(0, tm.endAt - Date.now()) : tm.remaining;
  const tmPersist = () => save('prime-tm', tm);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function setInputs(ms) {
    const total = Math.ceil(ms / 1000);
    tmH.value = pad(Math.floor(total / 3600));
    tmM.value = pad(Math.floor(total / 60) % 60);
    tmS.value = pad(total % 60);
  }
  function readInputs() {
    const h = clamp(parseInt(tmH.value, 10) || 0, 0, 99);
    const m = clamp(parseInt(tmM.value, 10) || 0, 0, 59);
    const s = clamp(parseInt(tmS.value, 10) || 0, 0, 59);
    return (h * 3600 + m * 60 + s) * 1000;
  }
  const idle = () => !tm.running && !tm.done && tm.remaining === tm.dur;

  function renderTm() {
    const left = tmLeft();
    const locked = tm.running || tm.done || tm.remaining !== tm.dur;
    [tmH, tmM, tmS].forEach(i => (i.readOnly = locked));
    presets.classList.toggle('is-locked', locked);
    if (document.activeElement && ![tmH, tmM, tmS].includes(document.activeElement) || locked) setInputs(left);

    const frac = tm.dur > 0 ? left / tm.dur : 0;
    ringBar.style.strokeDashoffset = CIRC * (1 - frac);
    ringWrap.classList.toggle('is-done', tm.done);

    tmStatus.textContent = tm.done ? 'Время вышло'
      : tm.running ? 'Идёт отсчёт'
      : locked ? 'Пауза'
      : tm.dur ? 'Готов к запуску' : 'Выберите время';

    tmToggle.textContent = tm.done ? 'Заново' : tm.running ? 'Пауза' : (locked ? 'Продолжить' : 'Старт');
    tmToggle.classList.toggle('is-running', tm.running);
    tmToggle.disabled = !tm.done && tm.dur === 0;
    tmReset.disabled = !locked;

    $$('button', presets).forEach(b => b.classList.toggle('is-on', !locked && +b.dataset.min * 60000 === tm.dur));
  }

  function setDuration(ms) {
    tm.dur = ms; tm.remaining = ms; tm.running = false; tm.done = false;
    tmPersist(); setInputs(ms); renderTm(); updateTitle();
  }

  let audioCtx = null;
  function ensureAudio() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch {}
  }
  function chime() {
    if (!audioCtx) return;
    const notes = [880, 1174.66, 1318.5, 1760];
    notes.forEach((f, i) => {
      const t = audioCtx.currentTime + i * 0.28;
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g).connect(audioCtx.destination);
      o.start(t); o.stop(t + 1);
    });
  }
  let chimeTimer = null;
  function finish() {
    tm.running = false; tm.done = true; tm.remaining = 0; tmPersist();
    chime();
    chimeTimer = setTimeout(chime, 2600);
    if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);
    renderTm(); updateTitle();
  }

  function tmStartPause() {
    ensureAudio();
    if (tm.done) { clearTimeout(chimeTimer); tm.done = false; tm.remaining = tm.dur; }
    if (tm.running) {
      tm.remaining = tmLeft(); tm.running = false;
    } else {
      if (idle()) { tm.dur = tm.remaining = readInputs(); }
      if (tm.remaining <= 0) return;
      tm.endAt = Date.now() + tm.remaining; tm.running = true; acquire();
    }
    tmPersist(); renderTm(); updateTitle();
  }
  function tmDoReset() {
    clearTimeout(chimeTimer);
    tm.running = false; tm.done = false; tm.remaining = tm.dur;
    tmPersist(); renderTm(); updateTitle();
  }
  tmToggle.addEventListener('click', tmStartPause);
  tmReset.addEventListener('click', tmDoReset);

  presets.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    setDuration(+b.dataset.min * 60000);
  });

  [tmH, tmM, tmS].forEach(inp => {
    inp.addEventListener('focus', () => inp.select());
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 2); });
    const commit = () => {
      if (inp.readOnly) return;
      const ms = readInputs();
      setDuration(ms);
    };
    inp.addEventListener('blur', commit);
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault(); if (inp.readOnly) return;
        const max = inp === tmH ? 99 : 59;
        inp.value = pad(clamp((parseInt(inp.value, 10) || 0) + (e.key === 'ArrowUp' ? 1 : -1), 0, max));
        commit();
      }
      e.stopPropagation(); // не запускать горячие клавиши при вводе
    });
  });

  /* =====================================================
     ЗАГОЛОВОК ВКЛАДКИ
     ===================================================== */
  function updateTitle() {
    if (tm.done) { document.title = '⏰ Время вышло · Prime'; return; }
    if (activeTab === 'tm' && tm.running) {
      const t = Math.ceil(tmLeft() / 1000);
      document.title = `${pad(t / 3600)}:${pad(t / 60 % 60)}:${pad(t % 60)} · Таймер`; return;
    }
    if (activeTab === 'sw' && sw.running) { document.title = fmtPlain(swNow()) + ' · Секундомер'; return; }
    if (tm.running) {
      const t = Math.ceil(tmLeft() / 1000);
      document.title = `${pad(t / 3600)}:${pad(t / 60 % 60)}:${pad(t % 60)} · Таймер`; return;
    }
    if (sw.running) { document.title = fmtPlain(swNow()) + ' · Секундомер'; return; }
    document.title = 'Prime · Время';
  }

  /* =====================================================
     ГЛАВНЫЙ ЦИКЛ
     ===================================================== */
  let lastTitle = 0;
  function frame(now) {
    if (sw.running) renderSw();
    if (tm.running) {
      if (tmLeft() <= 0) finish(); else renderTm();
    }
    if ((sw.running || tm.running) && now - lastTitle > 250) { lastTitle = now; updateTitle(); }
    requestAnimationFrame(frame);
  }
  // если вкладка в фоне, rAF замирает — дублируем таймером
  setInterval(() => {
    if (document.hidden) {
      if (tm.running && tmLeft() <= 0) finish();
      updateTitle();
    }
  }, 500);

  /* =====================================================
     ГОРЯЧИЕ КЛАВИШИ
     ===================================================== */
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === '1') setTab('sw');
    else if (k === '2') setTab('tm');
    else if (k === ' ' || k === 'spacebar') {
      e.preventDefault();
      activeTab === 'sw' ? swStartPause() : tmStartPause();
    }
    else if (k === 'l' || k === 'д') { if (activeTab === 'sw') swLap(); }
    else if (k === 'r' || k === 'к') { activeTab === 'sw' ? swDoReset() : tmDoReset(); }
  });
  // чтобы пробел не нажимал сфокусированную кнопку второй раз
  $$('button').forEach(b => b.addEventListener('keyup', e => { if (e.key === ' ') e.preventDefault(); }));

  /* старт */
  if (tm.running && tmLeft() <= 0) { finish(); }
  setInputs(tm.done ? 0 : tmLeft());
  renderLaps(); renderSw(); renderTm(); updateTitle();
  requestAnimationFrame(frame);
})();
