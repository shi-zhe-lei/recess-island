(function (R) {
  'use strict';
  const { t, icon, rand, clamp, exercise, nextCell } = R;
  function createLanes(c, type) {
    c.stage.innerHTML = `<div class="lanes ${type} count-${c.mode}">${
      Array.from({ length: c.mode }, (_, i) => `<section class="lane player-${i}"></section>`).join('')
    }</div>`;
    return Array.from(c.stage.querySelectorAll('.lane'));
  }

  R.games.math = c => {
    const lanes = createLanes(c, 'math');
    const questions = [], players = [];
    const hotkeys = ['1234', '7890'];
    let last = -1;
    function status() {
      const left = Math.max(0, Math.ceil(45 - c.time));
      c.score(players[0].score, left + t(' 秒', ' s'), c.mode === 2 ? players[1].score : 0);
      last = left;
    }
    function show(player) {
      const { i, lane, index } = player;
      if (!questions[index]) questions.push(exercise(c.level));
      const q = questions[index];
      player.q = q;
      player.locked = false;
      lane.innerHTML = `<div class="math-heading">${c.mode === 2 ? c.side(i) + ' · ' : ''}${t(`第 ${index + 1} 题`, `Question ${index + 1}`)}</div>
        <div class="sum ${q.question.length > 8 ? 'long' : ''}">${q.question} = ?</div>
        <div class="answers">${q.choice.map((value, k) =>
          `<button class="answer" data-choice="${k}" tabindex="-1"><kbd>${hotkeys[i][k]}</kbd>${value}</button>`).join('')}</div>`;
    }
    function answer(player, choice) {
      if (player.locked || !c.active()) return;
      const { q, lane } = player;
      player.locked = true;
      const correct = q.choice[choice] === q.value;
      const buttons = lane.querySelectorAll('.answer');
      buttons[choice].classList.add(correct ? 'correct' : 'wrong');
      const marker = correct ? icon('check', 34) : icon('close', 34);
      buttons[choice].insertAdjacentHTML('beforeend', marker);
      if (correct) player.score += 10;
      else buttons[q.choice.indexOf(q.value)].classList.add('correct');
      player.index++;
      c.tone(correct ? 'good' : 'bad');
      status();
      c.later(correct ? .26 : .96, () => show(player));
    }
    lanes.forEach((lane, i) => {
      const player = { i, lane, index: 0, score: 0, locked: false };
      players.push(player);
      show(player);
      c.tap(lane, e => {
        const choice = e.target.closest('.answer');
        if (choice) answer(player, +choice.dataset.choice);
      });
    });
    c.keydown = key => {
      if (!key.startsWith('Digit')) return;
      players.forEach((p, i) => {
        const k = hotkeys[i].indexOf(key.slice(5));
        if (k >= 0) answer(p, k);
      });
    };
    c.update = () => {
      if (last !== Math.ceil(45 - c.time)) status();
      if (c.time >= 45) c.end(players[0].score, c.mode === 2 ? players[1].score : 0);
    };
    status();
  };

  R.games.signal = c => {
    const lanes = createLanes(c, 'signal');
    const total = [3, 5, 9][c.level];
    const scores = [0, 0], samples = [];
    let number = 0, phase = '', showAt = 0, finishAt = 0, stamp = 0;
    const displays = lanes.map((lane, i) => {
      const el = document.createElement('button');
      el.className = 'signal-pad';
      el.tabIndex = -1;
      lane.appendChild(el);
      c.tap(el, () => press(i));
      return el;
    });
    const average = () => samples.length ? Math.round(samples.reduce((sum, n) => sum + n, 0) / samples.length) : 0;
    function status() {
      const info = t(`第 ${number} / ${total} 轮`, `Round ${number} / ${total}`);
      if (c.mode === 1) c.hud((samples.length ? average() : '—') + ' ms', info);
      else c.score(scores[0], info, scores[1]);
    }
    function display(state, texts, symbol) {
      phase = state;
      displays.forEach((el, i) => {
        el.dataset.signal = state;
        el.innerHTML = `<small>${c.mode === 2 ? c.side(i) : t('反应测试', 'Reaction test')}</small>
          ${icon(symbol, 104)}<strong>${texts[i] || texts[0]}</strong>
          <span>${c.mode === 2 ? ['F', 'J'][i] : t('空格', 'Space')}</span>`;
      });
    }
    function wait() {
      number++; status();
      showAt = c.time + 1.25 + Math.random() * 2.7;
      display('wait', [t('等一下…', 'Wait…')], 'time');
    }
    function go() {
      display('go', [t('点！', 'GO!')], 'bolt');
      stamp = c.elapsed();
      finishAt = c.time + 3;
      c.tone('ready');
    }
    function conclude(i, early) {
      const missed = i === -1;
      const ms = missed || early ? 3000 : clamp(Math.round(c.elapsed() - stamp), 1, 3000);
      const result = missed ? t('超时', 'Time out') : early ? t('抢按了', 'Too soon') : ms + ' ms';
      const labels = [result, result];
      if (c.mode === 1) {
        samples.push(ms);
        if (early || missed) labels[0] += ' · 3 s';
      } else if (!missed) {
        scores[early ? 1 - i : i]++;
        labels[1 - i] = early ? '+1' : t('慢了一步', 'Just behind');
      }
      c.tone(missed || early ? 'bad' : 'good');
      display('result', labels, missed || early ? 'alert' : 'check');
      status();
      c.later(1.2, () => {
        if (number < total) wait();
        else if (c.mode === 1) c.end(average());
        else c.end(scores[0], scores[1]);
      });
    }
    function press(i) {
      if (phase === 'go') conclude(i, false);
      else if (phase === 'wait') conclude(i, true);
    }
    c.keydown = k => {
      if (c.mode === 1 && k === 'Space') press(0);
      if (c.mode === 2 && (k === 'KeyF' || k === 'KeyJ')) press(k === 'KeyF' ? 0 : 1);
    };
    c.update = () => {
      if (phase === 'wait' && c.time >= showAt) go();
      else if (phase === 'go' && c.time >= finishAt) conclude(-1, false);
    };
    wait();
  };

  // Adjacent in eight directions. A legal chain always has a middle bubble
  // with two matching neighbors, so the dead-board check is linear.
  function neighbors(i, j, cols) {
    return i !== j && Math.abs(i % cols - j % cols) <= 1 &&
      Math.abs(Math.floor(i / cols) - Math.floor(j / cols)) <= 1;
  }
  function ensurePlay(cells, cols) {
    const offsets = [-cols - 1, -cols, -cols + 1, -1, 1, cols - 1, cols, cols + 1];
    if (cells.some((value, i) => offsets.filter(d => cells[i + d] === value && neighbors(i, i + d, cols)).length >= 2)) return;
    const row = rand(cells.length / cols), i = row * cols + 1 + rand(cols - 2);
    cells[i - 1] = cells[i + 1] = cells[i];
  }
  R.games.trails = c => {
    const cols = 7 + c.level, rows = 6, types = 4 + c.level;
    const cells = Array.from({ length: cols * rows }, () => rand(types));
    const shapes = ['star', 'heart', 'bolt', 'moon', 'sun', 'check'];
    const path = [];
    let selected = 0, score = 0, last = -1;
    c.stage.innerHTML = `<div class="bubbles">
        ${cells.map((_, i) => `<div class="bubble" data-index="${i}"></div>`).join('')}
        <svg class="trace" viewBox="0 0 ${cols * 100} ${rows * 100}" aria-hidden="true">
          <polyline points="" fill="none" stroke="#fff8ca" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
        </svg></div>`;
    const grid = c.stage.firstElementChild;
    const trace = grid.querySelector('polyline');
    const bubbles = Array.from(grid.querySelectorAll('.bubble'));
    grid.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    grid.style.gridTemplateRows = `repeat(${rows},1fr)`;
    c.resize = () => {
      const cell = Math.floor(Math.min(c.stage.clientWidth / cols, c.stage.clientHeight / rows));
      grid.style.width = cell * cols + 'px'; grid.style.height = cell * rows + 'px';
    };
    function status() {
      last = Math.max(0, Math.ceil(60 - c.time));
      c.score(score, last + t(' 秒', ' s') + (path.length >= 3 ? '  +' + path.length ** 2 : ''));
    }
    function fill() {
      ensurePlay(cells, cols);
      cells.forEach((value, i) => {
        if (bubbles[i].dataset.color === String(value)) return;
        bubbles[i].dataset.color = String(value);
        bubbles[i].innerHTML = icon(shapes[value], 50, value < 4);
      });
    }
    function redraw() {
      trace.setAttribute('points', path.map(i => [i % cols * 100 + 50, Math.floor(i / cols) * 100 + 50].join(',')).join(' '));
      bubbles.forEach((el, i) => el.classList.toggle('linked', path.includes(i)));
      status();
    }
    function link(i) {
      if (i < 0 || i >= cells.length) return;
      const end = path[path.length - 1];
      if (path.length > 1 && i === path[path.length - 2]) path.pop();
      else if (!path.length || (neighbors(end, i, cols) && !path.includes(i) && cells[i] === cells[end])) path.push(i);
      else return;
      c.tone('tap');
      redraw();
    }
    function finish(_, cancel) {
      if (path.length >= 3 && !cancel && c.active()) {
        score += path.length ** 2;
        path.forEach(i => { cells[i] = -1; });
        for (let x = 0; x < cols; x++) {
          let free = rows - 1;
          for (let y = rows - 1; y >= 0; y--) {
            if (cells[y * cols + x] >= 0) cells[free-- * cols + x] = cells[y * cols + x];
          }
          while (free >= 0) cells[free-- * cols + x] = rand(types);
        }
        c.tone('good'); fill();
      }
      path.length = 0;
      redraw();
    }
    function index(p) {
      if (p.x < 0 || p.y < 0 || p.x >= cols || p.y >= rows) return -1;
      return Math.floor(p.x) + Math.floor(p.y) * cols;
    }
    c.drag(grid, (p, e, held) => {
      if (held.size) return false;
      path.length = 0;
      bubbles[selected].classList.remove('cursor');
      link(index(p));
      return { prev: p };
    }, (p, state) => {
      // Interpolate long strokes from low-frequency classroom touch drivers.
      const prev = state.prev;
      const count = Math.min(80, Math.ceil(Math.hypot(p.x - prev.x, p.y - prev.y) * 4));
      for (let k = 1; k <= count; k++) {
        link(index({ x: prev.x + (p.x - prev.x) * k / count, y: prev.y + (p.y - prev.y) * k / count }));
      }
      state.prev = p;
    }, finish, e => {
      const r = grid.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * cols, y: (e.clientY - r.top) / r.height * rows };
    });
    c.keydown = k => {
      const d = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(k);
      bubbles[selected].classList.remove('cursor');
      const next = d >= 0 ? nextCell(selected, d, cols, rows) : -1;
      if (next >= 0) selected = next;
      if (k === 'Space') link(selected);
      if (k === 'Enter') finish(null, false);
      bubbles[selected].classList.add('cursor');
    };
    c.update = () => {
      if (last !== Math.ceil(60 - c.time)) status();
      if (c.time >= 60) c.end(score);
    };
    fill(); status();
  };
})(window.Island);
