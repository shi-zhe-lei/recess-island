(function (R) {
  'use strict';
  const { t, icon, shuffled, nextCell, rotate, connected, steps } = R;
  const arrow = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
  const wasd = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
  // Keyboard focus and touch use the same move functions on each board.
  function board(c, cols, rows, type, play, first = 0) {
    const grid = document.createElement('div');
    grid.className = 'board ' + type;
    grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0,1fr))`;
    grid.style.gridTemplateRows = `repeat(${rows}, minmax(0,1fr))`;
    c.stage.appendChild(grid);
    const tiles = Array.from({ length: cols * rows }, (_, i) => {
      const item = document.createElement('button');
      item.tabIndex = -1;
      item.className = 'tile';
      item.setAttribute('aria-label', t(`第 ${(i / cols | 0) + 1} 行，第 ${i % cols + 1} 列`, `Row ${(i / cols | 0) + 1}, column ${i % cols + 1}`));
      item.dataset.cell = String(i);
      grid.appendChild(item);
      return item;
    });
    let cursor = first;
    function focus(k, outline) {
      tiles[cursor].classList.remove('cursor');
      cursor = k;
      tiles[cursor].classList.toggle('cursor', outline);
    }
    c.tap(grid, e => {
      const target = e.target.closest('.tile');
      if (target) {
        focus(+target.dataset.cell, false);
        play(cursor);
      }
    });
    c.keydown = key => {
      const d = arrow.indexOf(key);
      if (d >= 0) {
        const n = nextCell(cursor, d, cols, rows);
        focus(n < 0 ? cursor : n, true);
      } else if (key === 'Space' || key === 'Enter') {
        focus(cursor, true); play(cursor);
      }
    };
    c.resize = () => {
      const cell = Math.floor(Math.min(c.stage.clientWidth / cols, c.stage.clientHeight / rows));
      grid.style.width = cell * cols + 'px'; grid.style.height = cell * rows + 'px';
      grid.style.setProperty('--cell', cell + 'px');
    };
    return { grid, tiles };
  }
  function svg(body) {
    return `<svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  }
  const animals = [
    '<path d="M23 56Q4 58 8 36L15 25L19 38L29 33Q35 45 26 50ZM77 56Q96 58 92 36L85 25L81 38L71 33Q65 45 74 50Z" fill="#ff7250"/><path d="M23 62 10 72m23 0-8 11m52-21 13 10M67 72l8 11"/><ellipse cx="50" cy="58" rx="31" ry="21" fill="#f97357"/>',
    '<path d="M28 51 8 33V74ZM39 37 51 16 69 37" fill="#1479bc"/><path d="M23 52Q44 14 80 39L94 53Q70 91 23 52Z" fill="#4bd0ee"/><path d="M41 38Q32 55 42 66" stroke="white" stroke-width="6"/><circle cx="73" cy="48" r="4" fill="#183a56"/>',
    '<path d="M50 7 63 36 95 39 70 61 76 91 50 75 24 91 30 61 5 39 37 36Z" fill="#ffb738"/><path d="M45 21 41 34" stroke="#fff394"/>',
    '<path d="M21 55Q12 17 50 15Q88 17 79 55Q99 82 78 84L66 76Q60 92 50 80Q40 92 34 76L22 84Q1 82 21 55Z" fill="#c69aff"/><ellipse cx="32" cy="31" rx="5" ry="3" fill="#eadbff" stroke="none"/>',
    '<path d="M23 82 9 44Q14 29 26 34Q24 18 39 23Q51 5 62 23Q76 18 75 34Q91 29 91 44L75 82Z" fill="#ff9ead"/><path d="M28 38 42 76M50 24V74M72 38 58 76" stroke="#ffeeae"/><path d="M26 83H73"/>',
    '<path d="M12 50Q21 26 43 34L55 44 75 10 76 30 94 31 74 55Q62 89 15 72Z" fill="#5095f3"/><path d="M16 58Q43 68 63 56Q40 85 16 72Z" fill="white"/><circle cx="29" cy="48" r="3" fill="#183a56"/><path d="M34 24Q36 8 19 13M43 25Q48 9 57 10" stroke="#38b9e0"/>',
    '<path d="M23 40Q5 24 16 22Q35 16 43 33L53 30Q54 13 80 19Q86 32 68 42L68 60Q89 68 81 81Q61 87 53 69H38Q30 83 16 79Q4 72 23 60Z" fill="#66cd96"/><circle cx="79" cy="50" r="15" fill="#96de65"/><circle cx="84" cy="46" r="2" fill="#153746"/><circle cx="44" cy="50" r="26" fill="#29a981"/><path d="M32 44 45 36 57 45 52 60H36Z" fill="#a7e85e"/>',
    '<path d="M17 66H84L89 57H11Z" fill="#f7bd5b"/><path d="M11 65H89L78 84H25Z" fill="#ff7250"/><path d="M50 55V10L14 55ZM57 55V17L84 55Z" fill="#f9fffe"/>',
    '<circle cx="50" cy="50" r="36" fill="#ef595c"/><circle cx="50" cy="50" r="17" fill="#fffbef"/><path d="M50 18V29M50 71V82M18 50H29M71 50H82" stroke="white" stroke-width="13"/>',
    '<path d="M17 49Q19 15 51 14Q83 16 84 49Q80 67 71 55Q63 68 56 58Q49 66 41 58Q33 68 25 55Q17 61 17 49Z" fill="#ff9adf"/><path d="M28 65q-10 8 0 17M48 66q-12 13 0 21M68 65q-10 8 0 17" stroke="#ac68aa"/>',
    '<path d="M44 17V82M29 35H62M11 58Q49 110 89 58M10 70 11 57 25 60M74 60 89 57 90 70" stroke="#2873a4" stroke-width="9"/><circle cx="44" cy="17" r="11" fill="#fff"/>',
    '<path d="M30 81 37 35H67L76 81Z" fill="#fff"/><path d="M34 55H69L71 68H32Z" fill="#f45844"/><rect x="35" y="21" width="34" height="19" fill="#ffdf76"/><path d="M24 23 52 8 81 23Z" fill="#ef6c4d"/><path d="M18 82H85"/>',
    '<path d="M19 57Q30 42 53 49T85 40L74 84H29Z" fill="#ef9448"/><path d="M51 46 43 12M62 45 77 23M40 42 18 35" stroke="#2d9d81" stroke-width="9"/><path d="M24 61Q42 69 77 59" stroke="white"/>',
    '<circle cx="50" cy="51" r="39" fill="#ffce45"/><path d="M50 12Q76 30 50 51Q27 69 50 90Q2 50 50 12Z" fill="#ef6652"/><path d="M11 50Q23 26 50 51Q77 72 89 51" stroke="#fef7df" stroke-width="11"/>'
  ];
  function token(i) {
    const face = [0, 2, 3, 9].includes(i);
    const y = [0, 2].includes(i) ? 52 : 40;
    return svg(`<g stroke="#23425c" stroke-width="4">${animals[i]}${face ?
      `<path d="M38 ${y}v3M62 ${y}v3M45 ${y + 8}q5 5 10 0" stroke-width="4.5"/>` : ''}</g>`);
  }

  R.games.pairs = c => {
    const count = [6, 10, 14][c.level];
    const cols = [4, 5, 7][c.level];
    const pack = shuffled(Array.from({ length: count * 2 }, (_, i) => i % count));
    const found = new Set(), tally = [0, 0];
    const { tiles } = board(c, cols, pack.length / cols, 'pairs', reveal);
    const back = svg('<path d="M5 55Q16 40 31 55T58 55T91 55M14 72Q27 61 37 72T60 72T83 72M50 12 56 26 72 28 61 38 64 48 50 41 36 48 39 38 28 28 44 26Z" fill="none" stroke="currentColor" stroke-width="5.5"/>');
    let opened = -1, player = 0, busy = false, turns = 0;
    tiles.forEach((tile, i) => {
      tile.innerHTML = `<span class="shell">${back}</span><span class="front">${token(pack[i])}</span>`;
    });
    function status() {
      if (c.mode === 1) c.score(turns, t(`配对 ${found.size} / ${count}`, `Pairs ${found.size} / ${count}`));
      else c.score(tally[0], t(`轮到${c.side(player)}`, `${c.side(player)} to play`), tally[1]);
    }
    function reveal(i) {
      if (busy || opened === i || found.has(pack[i])) return;
      tiles[i].classList.add('flipped');
      if (opened < 0) { opened = i; c.tone(); return; }
      busy = true;
      const previous = opened;
      const match = pack[i] === pack[previous];
      turns++;
      if (match) { found.add(pack[i]); tally[player]++; }
      c.tone(match ? 'good' : 'bad');
      status();
      c.later(match ? .32 : .87, () => {
        if (match) {
          [previous, i].forEach(k => tiles[k].classList.add('matched'));
          if (found.size === count) {
            if (c.mode === 1) c.end(turns);
            else c.end(tally[0], tally[1]);
          }
        } else {
          [previous, i].forEach(k => tiles[k].classList.remove('flipped'));
          if (c.mode === 2) player = 1 - player;
        }
        opened = -1; busy = false;
        status();
      });
    }
    status();
  };

  R.games.five = c => {
    const size = 13;
    const cells = new Array(size * size).fill(0);
    const { grid, tiles } = board(c, size, size, 'five', play, Math.floor(size * size / 2));
    let side = 1, last = -1, total = 0;
    const dots = [3, 9];
    tiles.forEach((el, i) => {
      const x = i % size, y = Math.floor(i / size);
      if ((dots.includes(x) && dots.includes(y)) || (x === 6 && y === 6)) el.classList.add('star-point');
      el.innerHTML = '<span></span>';
    });
    function status() {
      c.hud('● ' + c.side(0), c.mode === 1 && side === 2 ? t('思考中…', 'Thinking…') :
        t(`轮到${c.side(side - 1)}`, `${c.side(side - 1)} to play`), '○ ' + c.side(1));
      grid.dataset.side = String(side);
    }
    function stone(i) {
      if (i < 0 || cells[i]) return;
      if (last >= 0) tiles[last].classList.remove('latest');
      last = i; cells[i] = side; total++;
      tiles[i].classList.add(side === 1 ? 'black' : 'white', 'latest');
      c.tone('tap');
      const win = R.five(cells, size, i);
      if (win || total === cells.length) {
        if (win) win.forEach(index => tiles[index].classList.add('winning'));
        c.hud('● ' + c.side(0), win ? c.side(side - 1) + t('胜', ' wins') : t('平局', 'Draw'), '○ ' + c.side(1));
        c.end(win && side === 1 ? 1 : 0, win && side === 2 ? 1 : 0);
        return;
      }
      side = 3 - side;
      status();
      if (c.mode === 1 && side === 2) c.later(.34, () => stone(R.cpuMove(cells, size, c.level)));
    }
    function play(i) { if (side === 1 || c.mode === 2) stone(i); }
    status();
  };

  R.games.circuit = c => {
    const size = 4 + c.level;
    const cells = R.scramble(R.tree(size, size), size);
    let turns = 0;
    const { tiles } = board(c, size, size, 'circuit', turn);
    const wire = ['M50 50V0', 'M50 50H100', 'M50 50V100', 'M50 50H0'];
    function paint() {
      const powered = connected(cells, size);
      cells.forEach((mask, i) => {
        const routes = wire.filter((_, dir) => mask & steps[dir]).join('');
        const isEnd = !(mask & (mask - 1));
        const bulb = isEnd ? '<path d="M40 72H60M44 78H56" stroke="currentColor" stroke-width="4"/>' : '';
        const center = i === 0 ?
          '<rect x="25" y="25" width="50" height="50" rx="13" fill="#ffbd43"/><path d="M55 29 36 53H49L43 71 64 46H52Z" fill="#23405e"/>' :
          `<circle cx="50" cy="50" r="${isEnd ? 18 : 11}" fill="currentColor"/>${bulb}`;
        if (tiles[i].dataset.mask !== String(mask)) {
          tiles[i].innerHTML = svg(`<path d="${routes}" stroke="currentColor" stroke-width="12"/>${center}`);
          tiles[i].dataset.mask = String(mask);
        }
        tiles[i].classList.toggle('lit', powered.has(i));
      });
      c.score(turns, t(`已点亮 ${powered.size} / ${cells.length}`, `Lit ${powered.size} / ${cells.length}`));
      if (powered.size === cells.length) c.end(turns);
    }
    function turn(i) {
      if (cells[i] === 15) return;
      cells[i] = rotate(cells[i]); turns++;
      c.tone();
      paint();
    }
    paint();
  };

  R.games.maze = c => {
    const cols = 9 + 4 * c.level, rows = 7 + 2 * c.level;
    const cells = R.tree(cols, rows);
    const goal = cells.length - 1;
    const keysNeeded = 2 + c.level;
    const indices = shuffled(Array.from({ length: goal - 1 }, (_, i) => i + 1));
    const deadEnds = indices.filter(i => steps.includes(cells[i]));
    const candidates = new Set([...deadEnds, ...indices]);
    const keys = new Set(Array.from(candidates).slice(0, keysNeeded));
    const keyIcon = svg('<g fill="#ffcf45" stroke="#914818" stroke-width="6"><path d="M56 42 80 18 91 29 82 39 89 46 75 60 67 53 54 65Z"/><circle cx="34" cy="65" r="26"/><circle cx="34" cy="65" r="9" fill="#fff5bf"/></g>');
    const box = svg('<g stroke="#743823" stroke-width="5"><rect x="11" y="27" width="78" height="58" rx="10" fill="#ce692e"/><rect x="9" y="43" width="82" height="13" rx="4" fill="#ffe054"/><rect x="41" y="42" width="18" height="25" rx="4" fill="#ffde63"/></g>');
    const player = svg('<circle r="39" cx="50" cy="50" fill="#2997fc" stroke="#134d8f" stroke-width="6"/><path d="M33 38v9M67 38v9M39 61Q50 74 61 61" stroke="white" stroke-width="7"/>');
    c.stage.innerHTML = `<div class="maze-map"></div><div class="pad">${arrow.map((key, d) =>
      `<button data-dir="${d}" aria-label="${t(['上', '右', '下', '左'], ['Up', 'Right', 'Down', 'Left'])[d]}">${icon('next', 34)}</button>`).join('')}</div>`;
    const map = c.stage.querySelector('.maze-map'), pad = c.stage.querySelector('.pad');
    map.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    map.style.gridTemplateRows = `repeat(${rows},1fr)`;
    let pos = 0, held = -1, nextStep = 0, lastTenth = -1;
    const items = cells.map((mask, i) => {
      const el = document.createElement('div');
      steps.forEach((bit, d) => { if (mask & bit) el.style[['borderTop', 'borderRight', 'borderBottom', 'borderLeft'][d]] = 'none'; });
      el.innerHTML = keys.has(i) ? keyIcon : i === goal ? box : i === 0 ? player : '';
      map.appendChild(el);
      return el;
    });
    function status(time) {
      const n = keysNeeded - keys.size;
      c.score(time, keys.size ? t(`钥匙 ${n} / ${keysNeeded}`, `Keys ${n} / ${keysNeeded}`) : t('去开宝箱！', 'Find the chest!'));
    }
    function move(dir) {
      if (!c.active() || dir < 0 || !(cells[pos] & steps[dir])) return;
      items[pos].classList.add('trail');
      items[pos].innerHTML = pos === goal ? box : '';
      pos = nextCell(pos, dir, cols, rows);
      if (keys.delete(pos)) {
        c.tone('good');
        items[goal].classList.toggle('unlocked', keys.size === 0);
      }
      items[pos].innerHTML = player;
      const time = Math.max(1, Math.round(c.time * 10));
      status(time);
      if (pos === goal) {
        if (!keys.size) c.end(time);
        else R.toast(t('还有钥匙没收齐', 'Collect all the keys first'));
      }
    }
    function press(d) {
      held = d;
      move(d); nextStep = c.time + .26;
    }
    c.keydown = k => {
      const d = Math.max(arrow.indexOf(k), wasd.indexOf(k));
      if (d >= 0) { move(d); nextStep = c.time + .24; }
    };
    c.drag(pad, (p, e, heldPointers) => {
      const button = e.target.closest('[data-dir]');
      if (!button || heldPointers.size) return false;
      press(+button.dataset.dir);
      return true;
    }, null, () => { held = -1; });
    c.on(pad, 'click', e => {
      const item = e.target.closest('[data-dir]');
      if (c.active() && e.detail === 0 && item) move(+item.dataset.dir);
    });
    c.drag(map, (p, e, pointers) => {
      if (pointers.size) return false;
      return { x: p.x, y: p.y, moved: false };
    }, (p, state) => {
      const unit = map.clientWidth / cols;
      const dx = p.x - state.x, dy = p.y - state.y;
      const abs = Math.max(Math.abs(dx), Math.abs(dy));
      if (abs < unit * .45) return;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
      const count = Math.max(1, Math.round(abs / unit));
      for (let i = 0; i < count; i++) move(dir);
      state.moved = true;
      state.x = p.x; state.y = p.y;
    }, (state, cancel, event) => {
      if (!cancel && !state.moved) {
        const r = map.getBoundingClientRect();
        const target = Math.floor((event.clientX - r.left) / r.width * cols) + cols * Math.floor((event.clientY - r.top) / r.height * rows);
        const d = steps.findIndex((_, i) => nextCell(pos, i, cols, rows) === target);
        if (d >= 0) move(d);
      }
    });
    c.resize = () => {
      const w = c.stage.clientWidth, h = c.stage.clientHeight;
      const vertical = w / h < 1.28;
      c.stage.classList.toggle('vertical', vertical);
      const padSize = Math.min(vertical ? w * .62 : w * .21, h * (vertical ? .42 : .66), Math.max(320, w * .16));
      const space = padSize + 18;
      const size = Math.floor(Math.min((w - (vertical ? 0 : space)) / cols, (h - (vertical ? space : 0)) / rows));
      map.style.width = cols * size + 'px'; map.style.height = rows * size + 'px';
      map.style.setProperty('--wall', Math.max(1, Math.round(size * .04)) + 'px');
      pad.style.width = pad.style.height = padSize + 'px';
    };
    c.update = () => {
      const time = Math.round(c.time * 10);
      if (time !== lastTenth) { lastTenth = time; status(time); }
      const d = held !== -1 ? held : arrow.findIndex((code, i) => c.keys(code, wasd[i]));
      if (d !== -1 && c.time >= nextStep) { move(d); nextStep = c.time + .12; }
    };
    status(0);
  };
})(window.Island);
