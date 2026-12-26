(function (R) {
  'use strict';
  const { t, icon, bars, clamp, local, name, hint, points, modeName, levelName, sideName, isMatch, scoreKey } = R;
  const root = document.getElementById('play');
  const app = document.getElementById('app');
  const step = 1 / 120;
  const toKey = key => ({
    ' ': 'Space', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'ArrowUp',
    ArrowDown: 'ArrowDown', Enter: 'Enter', Escape: 'Escape'
  })[key] || (key.length === 1 ? (/[0-9]/.test(key) ? 'Digit' : 'Key') + key.toUpperCase() : key);

  function initialQuality() {
    if (R.pref.quality) return R.pref.quality;
    const cpus = navigator.hardwareConcurrency || 4;
    if (cpus <= 2) return 1;
    return cpus >= 8 ? 3 : 2;
  }
  function launch(meta, mode, level) {
    const { id } = meta;
    const { button, fullButton, soundButton, title, dialog, dismiss, tone, record, render, statText } = R;
    if (R.round) R.round.stop();
    const scroll = window.scrollY;
    const source = document.activeElement;
    document.body.classList.add('playing');
    app.hidden = true;
    root.hidden = false;
    root.innerHTML = `<div class="game-top">
        <div class="identity"><h1>${name(id)}</h1><span>${modeName(mode)} · ${levelName(meta, mode, level)}</span></div>
        <div class="hud"><strong class="hud-left"></strong><span class="hud-center"></span><strong class="hud-right"></strong></div>
        <span class="profile"></span>
      </div>
      <div class="arena" data-game="${id}" tabindex="-1" role="application" aria-label="${name(id)}"></div>
      <div class="game-controls">
        ${button('lobby', t('大厅', 'Lobby'), 'home', 'lobby')}
        ${button('pause', t('暂停', 'Pause'), 'pause', 'primary')}
        <span class="control-hint">${hint(meta, mode)}</span>
        ${R.tool('restart', 'reload', t('重新开始', 'Restart'))}${soundButton()}${fullButton()}
      </div><div class="countdown" hidden></div>`;
    const stage = root.querySelector('.arena');
    const counter = root.querySelector('.countdown');
    const profile = root.querySelector('.profile');
    const fields = Array.from(root.querySelector('.hud').children);
    const keys = new Set(), cleanups = [], cancelInputs = [], timers = [];
    let phase = 'building', frame = 0, last = 0, nextDraw = 0, accumulator = 0, idleTimer = 0;
    let lastInput = performance.now(), countStart = 0, startTime = 0, clockOffset = 0;
    let qualityFrames = 0, qualityElapsed = 0, slowWindows = 0, dirty = true;
    let canvas, resizeCanvas, point;
    const c = R.round = {
      meta, mode, level, stage, time: 0, quality: initialQuality(), update: null, draw: null, keydown: null,
      resize: null, resetInput: null, end, stop, action, pause, on, tap, drag, surface, hud, score, later, tone,
      cleanup: fn => cleanups.push(fn),
      invalidate: () => { dirty = true; },
      redraw: () => { dirty = true; if (c.draw) c.draw(); },
      keys: (...codes) => codes.some(code => keys.has(code)),
      active: () => phase === 'playing',
      elapsed: () => clockOffset + (phase === 'playing' ? performance.now() - startTime : 0),
      effects: () => R.reduced ? 0 : c.quality - 1,
      side: i => sideName(i, meta, mode),
      state: () => phase
    };
    function setProfile() {
      const text = t(['', '省电', '均衡', '精细'], ['', 'Low', 'Mid', 'High'])[c.quality];
      profile.innerHTML = bars(c.quality) + t('画质 · ', 'Quality · ') + text;
      profile.title = t('当前画质', 'Current quality');
      root.dataset.quality = String(c.quality);
    }
    function hud(left, middle = '', right = '') {
      [left, middle, right].forEach((s, i) => {
        if (fields[i].textContent !== String(s)) fields[i].textContent = s;
      });
    }
    function score(a, middle = '', b = 0) {
      if (isMatch(meta, mode)) hud(`${c.side(0)}  ${a}`, middle, `${c.side(1)}  ${b}`);
      else hud(points(meta, a), middle);
    }
    function on(target, type, handler, opts) {
      target.addEventListener(type, handler, opts);
      cleanups.push(() => target.removeEventListener(type, handler, opts));
    }
    function later(seconds, callback) {
      timers.push({ at: c.time + seconds, callback });
      // Wake turn-based boards only for a pending flip or computer move.
      if (!frame && c.active()) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
    }
    function tap(el, fn) {
      on(el, 'pointerdown', e => {
        if (!c.active() || e.button !== 0) return;
        e.preventDefault();
        fn(e);
      });
      // Keyboard and assistive technology can activate an actual button via click.
      on(el, 'click', e => { if (e.detail === 0 && c.active()) fn(e); });
    }
    function surface(width, height) {
      canvas = document.createElement('canvas');
      canvas.className = 'game-canvas';
      canvas.setAttribute('aria-label', name(id));
      stage.appendChild(canvas);
      const g = canvas.getContext('2d', { alpha: Boolean(meta.spatial) });
      resizeCanvas = () => {
        const fit = Math.min(stage.clientWidth / width, stage.clientHeight / height);
        if (fit <= 0) return;
        const resolution = Math.min(fit * (window.devicePixelRatio || 1), [0, .9, 1.5, 2.6][c.quality]);
        canvas.style.width = Math.round(width * fit) + 'px';
        canvas.style.height = Math.round(height * fit) + 'px';
        canvas.width = Math.round(width * resolution);
        canvas.height = Math.round(height * resolution);
        g.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        dirty = true;
      };
      resizeCanvas();
      point = e => {
        const rect = canvas.getBoundingClientRect();
        return { x: (e.clientX - rect.left) * width / rect.width, y: (e.clientY - rect.top) * height / rect.height };
      };
      return { canvas, g, point, width, height };
    }
    // Each pointer owns its initial lane, even when it crosses the middle.
    function drag(el, start, move, release, position = point) {
      const held = new Map();
      const locate = position || (e => ({ x: e.clientX, y: e.clientY }));
      on(el, 'pointerdown', e => {
        if (!c.active() || e.button !== 0) return;
        e.preventDefault();
        const p = locate(e);
        const owner = start(p, e, held);
        if (owner === false || !c.active()) return;
        held.set(e.pointerId, owner);
        try { el.setPointerCapture(e.pointerId); } catch (_) { /* Synthetic events or a detached touch. */ }
      });
      on(el, 'pointermove', e => {
        if (!held.has(e.pointerId) || !c.active()) return;
        if (move) move(locate(e), held.get(e.pointerId), e);
      });
      function finish(e) {
        if (!held.has(e.pointerId)) return;
        const owner = held.get(e.pointerId);
        held.delete(e.pointerId);
        if (release) release(owner, e.type !== 'pointerup', e);
      }
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => on(el, type, finish));
      cancelInputs.push(() => {
        const stale = Array.from(held.values());
        held.clear();
        if (release) stale.forEach(owner => release(owner, true));
      });
    }
    function clearInput() {
      keys.clear();
      cancelInputs.forEach(discard => discard());
      if (c.resetInput) c.resetInput();
    }
    function resize() {
      if (resizeCanvas) resizeCanvas();
      if (c.resize) c.resize();
      c.redraw();
    }
    function activity() { lastInput = performance.now(); }
    function beginPlay(ms) {
      phase = 'playing';
      startTime = performance.now();
      last = ms;
      nextDraw = ms;
      counter.hidden = true;
      stage.focus({ preventScroll: true });
      dirty = true;
    }
    function countdown(skip) {
      dismiss();
      activity();
      stage.focus({ preventScroll: true });
      phase = 'ready';
      countStart = performance.now();
      if (skip) beginPlay(countStart);
      else {
        counter.hidden = false;
        counter.textContent = '3';
        tone('ready');
      }
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(loop);
    }
    function adapt(seconds) {
      if (R.pref.quality || c.quality === 1 || !c.draw || seconds <= 0) return;
      qualityFrames++;
      qualityElapsed += seconds;
      if (qualityElapsed < 1.5) return;
      slowWindows = qualityFrames / qualityElapsed < (c.quality === 3 ? 46 : 37) ? slowWindows + 1 : 0;
      qualityFrames = 0; qualityElapsed = 0;
      if (slowWindows >= 2) {
        slowWindows = 0; c.quality--;
        setProfile(); resize();
      }
    }
    // Physics always advances at the same rate. Quality only changes drawing.
    function loop(ms) {
      if (phase === 'ready') {
        const number = Math.min(3, Math.ceil(3 - (ms - countStart) / 650));
        if (number <= 0) beginPlay(ms);
        else if (counter.textContent !== String(number)) {
          counter.textContent = number;
          tone('ready');
        }
      }
      if (phase === 'playing') {
        const seconds = clamp((ms - last) / 1000, 0, .25);
        last = ms;
        adapt(seconds);
        accumulator += seconds;
        while (accumulator + 1e-9 >= step && c.active()) {
          c.time += step; accumulator -= step;
          for (let i = timers.length - 1; i >= 0 && c.active(); i--) {
            if (timers[i].at <= c.time) timers.splice(i, 1)[0].callback();
          }
          if (c.update && c.active()) c.update(step);
        }
        if (c.draw && (dirty || (c.continuous && ms + .75 >= nextDraw))) {
          c.draw(); dirty = false;
          const interval = 1000 / (c.quality === 1 ? 30 : 60);
          nextDraw = Math.max(ms + interval * .45, Math.min(ms + interval, nextDraw + interval));
        }
      }
      const needsTick = c.update || c.continuous || timers.length;
      frame = phase === 'ready' || (c.active() && needsTick) ? requestAnimationFrame(loop) : 0;
    }
    function stop() {
      if (phase === 'stopped') return;
      phase = 'stopped';
      clearInput();
      cancelAnimationFrame(frame);
      clearInterval(idleTimer);
      cleanups.forEach(fn => fn());
      timers.length = 0;
      dismiss();
      root.innerHTML = '';
      root.hidden = true;
      app.hidden = false;
      document.body.classList.remove('playing');
      R.round = null;
      window.scrollTo(0, scroll);
      if (source && source.isConnected) source.focus({ preventScroll: true });
    }
    function again() { stop(); launch(meta, mode, level); }
    function leave(idle = false) {
      stop();
      if (idle || !R.inLobby()) R.goHome();
      else {
        render();
        window.scrollTo(0, scroll);
        const back = app.querySelector(`[data-do="pick"][data-value="${id}"]`);
        if (back) back.focus({ preventScroll: true });
      }
    }
    function end(a, b = 0) {
      if (!c.active()) return;
      phase = 'done';
      clearInput();
      const better = record(meta, mode, level, a, b);
      const rec = R.book.records[scoreKey(id, mode, level)];
      const match = isMatch(meta, mode);
      const verdict = R.resultText(meta, mode, a, b);
      const won = mode === 2 || !match || a >= b;
      const heading = match ? (meta.boardMatch ? verdict : verdict.split(' · ').pop()) :
        better ? t('新纪录！', 'New best!') : t('本局完成', 'Round complete');
      tone(won ? 'win' : 'bad');
      if (c.draw) c.draw();
      function showResult() {
        if (phase !== 'done') return;
        clearTimeout(wait);
        const value = meta.boardMatch ? name(id) : match ? `${a} – ${b}` : verdict;
        dialog(`<div class="medal">${icon(won ? 'trophy' : 'star', 43)}</div>
          <h2 id="dialog-title">${heading}</h2>
          <p class="final-score">${value}</p>
          <p class="muted">${modeName(mode)} · ${levelName(meta, mode, level)}</p>
          <div class="record">${icon('crown', 21)}${match ? t('本机战绩', 'Record') : t('本机最佳', 'Best')}<strong>${statText(meta, mode, rec)}</strong></div>
          ${R.warning()}
          <div class="actions">${button('exit', t('回大厅', 'Lobby'), 'home')}${button('again', t('再来一局', 'Play again'), 'reload', 'primary')}</div>
          <div class="result-extra">${button('change', t('更改玩法', 'Change mode'), 'settings')}
          ${meta.boardMatch ? button('review', t('查看棋局', 'View board'), 'grid') : ''}</div>`, 'outcome', () => leave(), '[data-do="again"]');
      }
      c.showResult = showResult;
      const wait = setTimeout(showResult, meta.boardMatch ? 1100 : 450);
      cleanups.push(() => clearTimeout(wait));
    }
    function suspend() {
      if (c.active()) clockOffset = c.elapsed();
      phase = 'paused';
      cancelAnimationFrame(frame);
      frame = 0;
      counter.hidden = true;
      clearInput();
    }
    function resume() { countdown(!meta.timed); }
    function pause() {
      if (phase === 'done' || phase === 'stopped') return;
      suspend();
      dialog(`${title(t('已暂停', 'Paused'), 'pause')}
        <h3>${name(id)}</h3><p class="rules">${local(meta.detail)}</p>
        <p class="hint">${icon('hand', 19)}${hint(meta, mode)}</p>
        <div class="actions">${button('resume', t('继续游戏', 'Resume'), 'play', 'primary')}</div>
        <div class="actions secondary">${button('lobby', t('回大厅', 'Lobby'), 'home')}${button('restart', t('重开', 'Restart'), 'reload')}</div>`,
        'pause-sheet', resume, '[data-do="resume"]');
    }
    function confirmExit(restart) {
      const wasPaused = phase === 'paused';
      suspend();
      const cancel = wasPaused ? pause : resume;
      c.cancelExit = cancel;
      dialog(`${title(restart ? t('重新开始？', 'Restart?') : t('返回大厅？', 'Leave the game?'), restart ? 'reload' : 'home')}
        <p class="rules">${t('本局还没结束，当前进度不会计入成绩。', 'This unfinished round will not count toward your scores.')}</p>
        <div class="actions">${button('cancelExit', t('取消', 'Cancel'), '')}${button(restart ? 'again' : 'exit', restart ? t('重开', 'Restart') : t('回大厅', 'Lobby'), '', 'primary')}</div>`, 'compact', cancel, '[data-do="cancelExit"]');
    }
    function action(which) {
      activity();
      switch (which) {
        case 'pause': if (phase === 'done') c.showResult(); else pause(); break;
        case 'resume': resume(); break;
        case 'lobby': case 'restart':
          if (phase === 'done') { if (which === 'restart') again(); else leave(); }
          else confirmExit(which === 'restart');
          break;
        case 'again': again(); break;
        case 'exit': leave(); break;
        case 'cancelExit': c.cancelExit(); break;
        case 'change': stop(); render(); R.openPick(id, mode, level); break;
        case 'review':
          dismiss();
          root.querySelector('[data-do="pause"]').innerHTML = icon('trophy') + t('成绩', 'Score');
          break;
      }
    }

    on(document, 'keydown', e => {
      if (e.defaultPrevented || !document.getElementById('layer').hidden || e.altKey || e.ctrlKey || e.metaKey) return;
      activity();
      const k = (e.code || toKey(e.key)).replace(/^Numpad(\d)$/, 'Digit$1');
      if (k === 'Escape' || k === 'KeyP') {
        if (!e.repeat) action('pause');
        e.preventDefault(); return;
      }
      if (!c.active()) return;
      if (e.target.closest('button') && (k === 'Enter' || k === 'Space')) return;
      if (/^(Arrow|Key[WASDFJZR]|Space|Enter|Digit|Backspace|Delete)/.test(k)) {
        e.preventDefault();
        if (document.activeElement !== stage) stage.focus({ preventScroll: true });
        keys.add(k);
        if (c.keydown && !e.repeat) c.keydown(k);
      }
    });
    on(document, 'keyup', e => keys.delete((e.code || toKey(e.key)).replace(/^Numpad(\d)$/, 'Digit$1')));
    const autoPause = () => { if (phase === 'playing' || phase === 'ready') pause(); };
    on(window, 'blur', autoPause);
    on(document, 'visibilitychange', () => { if (document.hidden) autoPause(); });
    on(window, 'resize', resize);
    on(root, 'contextmenu', e => e.preventDefault());
    if (R.pref.idle) {
      on(document, 'pointerdown', activity, true);
      on(document, 'pointermove', e => { if (e.buttons) activity(); });
      on(document, 'keydown', activity, true);
      idleTimer = setInterval(() => {
        if (keys.size) activity();
        if (performance.now() - lastInput >= R.pref.idle * 60000) leave(true);
      }, 1000);
    }
    setProfile();
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(resize);
      observer.observe(stage);
      cleanups.push(() => observer.disconnect());
    }
    try {
      R.games[id](c);
      resize();
      countdown(!meta.timed);
    } catch (error) {
      stop();
      R.toast(t('游戏未能启动，请检查文件是否完整。', 'Unable to start. Check your game files.'));
      throw error;
    }
  }
  R.launch = launch;
})(window.Island);
