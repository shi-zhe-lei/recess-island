// Called by browser.py inside a disposable offline browser profile.
// Deterministic frames advance the real game engine, never its scores or end state.
() => {
  const R = window.Island;
  const assert = (ok, detail) => { if (!ok) throw new Error(detail); };
  const one = sel => document.querySelector(sel);
  const all = sel => Array.from(document.querySelectorAll(sel));
  const dispatchKey = (type, code) => one('.arena').dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
  const key = k => { dispatchKey('keydown', k); dispatchKey('keyup', k); };
  const arrows = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
  const original = { frame: window.requestAnimationFrame, cancel: window.cancelAnimationFrame, random: Math.random };
  let now = 5000, serial = 0, seed = 12;
  const frames = new Map();
  Object.defineProperty(performance, 'now', { value: () => now, configurable: true });
  window.requestAnimationFrame = cb => { frames.set(++serial, cb); return serial; };
  window.cancelAnimationFrame = token => frames.delete(token);
  Math.random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const tick = (seconds, fps = 24) => {
    const n = Math.round(seconds * fps);
    for (let i = 0; i < n; i++) {
      now += 1000 / fps;
      const work = Array.from(frames.values());
      frames.clear();
      for (const cb of work) cb(now);
    }
  };
  const launch = (id, mode = 1, level = 0, initialSeed = 990) => {
    seed = initialSeed;
    R.launch(R.game(id), mode, level);
    if (R.game(id).timed) tick(2, 20);
    assert(R.round.active(), id + ' failed to start');
    return R.round;
  };
  function finish(id) {
    assert(R.round.state() === 'done', id + ' still ' + R.round.state() + ' at ' + R.round.time);
    const latest = R.book.recent[0];
    assert(latest.key.startsWith(id + '.'), id + ' not recorded');
    R.round.stop();
    assert(!R.round && frames.size === 0, id + ' leaked a frame');
    return latest;
  }
  function solvePairs() {
    const groups = new Map();
    all('.pairs .front').forEach(el => {
      const group = groups.get(el.innerHTML) || [];
      group.push(el.parentElement);
      groups.set(el.innerHTML, group);
    });
    groups.forEach(group => {
      assert(group.length === 2, 'missing pair');
      group[0].click(); group[1].click();
      tick(.4);
    });
  }
  function solveMaze() {
    const tiles = all('.maze-map > div');
    const n = [9, 13, 17][R.round.level], last = tiles.length - 1;
    const targets = tiles.map((el, i) => el.childElementCount && i ? i : -1).filter(i => i !== -1);
    const walls = ['borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle'];
    let pos = 0;
    for (const goal of targets) {
      if (!R.round.active()) break;
      const queue = [[pos, []]], seen = new Set([pos]);
      while (queue.length) {
        const [at, route] = queue.shift();
        if (at === goal) {
          for (const d of route) {
            tick(.1, 10);
            key(arrows[d]);
            if (!R.round.active()) break;
          }
          pos = goal;
          break;
        }
        for (let d = 0; d < 4; d++) {
          if (tiles[at].style[walls[d]] !== 'none') continue;
          const p = at + [-n, 1, n, -1][d];
          if (!seen.has(p)) { seen.add(p); queue.push([p, route.concat(d)]); }
        }
      }
      assert(pos === goal || !R.round.active(), 'maze route to ' + goal);
    }
    assert(targets.includes(last), 'missing chest');
  }
  function solveLights() {
    const tiles = all('.circuit .tile'), n = Math.sqrt(tiles.length);
    const options = tiles.map(el => {
      const values = [+el.dataset.mask];
      for (let j = 0; j < 3; j++) values.push(R.rotate(values[j]));
      return [...new Set(values)];
    });
    const solution = [];
    function search(i) {
      if (i === tiles.length) return R.connected(solution, n).size === i;
      const x = i % n, y = Math.floor(i / n);
      for (const mask of options[i]) {
        if (!!(mask & 1) !== !!(y && (solution[i - n] & 4))) continue;
        if (!!(mask & 8) !== !!(x && (solution[i - 1] & 2))) continue;
        if (x === n - 1 && (mask & 2)) continue;
        if (y === n - 1 && (mask & 4)) continue;
        solution[i] = mask;
        if (search(i + 1)) return true;
      }
      return false;
    }
    assert(search(0), 'no circuit solution');
    for (let i = 0; i < tiles.length && R.round.active(); i++) {
      for (let k = 0; k < 3 && +tiles[i].dataset.mask !== solution[i]; k++) tiles[i].click();
    }
  }
  function connect() {
    const cells = all('.bubble').map(el => +el.dataset.color);
    const cols = 7 + R.round.level;
    let cursor = 0;
    for (let i = 0; i < cells.length; i++) {
      const match = cells.map((color, k) => color === cells[i] && k !== i &&
        Math.abs(i % cols - k % cols) <= 1 && Math.abs(Math.floor(i / cols) - Math.floor(k / cols)) <= 1 ? k : -1).filter(x => x >= 0);
      if (match.length < 2) continue;
      for (const to of [match[0], i, match[1]]) {
        while (cursor % cols !== to % cols) {
          if (cursor % cols < to % cols) { key('ArrowRight'); cursor++; }
          else { key('ArrowLeft'); cursor--; }
        }
        while (cursor !== to) {
          if (cursor < to) { key('ArrowDown'); cursor += cols; }
          else { key('ArrowUp'); cursor -= cols; }
        }
        key('Space');
      }
      key('Enter');
      return;
    }
    throw new Error('No legal bubble chain');
  }
  function rounds() {
    const output = [];
    launch('math', 2);
    const q = one('.sum').textContent;
    assert(q === all('.sum')[1].textContent, 'questions differ');
    const [a, op, b] = q.split(' ');
    const value = op === '+' ? +a + +b : +a - +b;
    const choice = all('.player-0 .answer').findIndex(el => +el.textContent.slice(1) === value);
    key('Digit' + (choice + 1)); key('Digit' + '7890'[choice]);
    tick(45.2, 10);
    const math = finish('math');
    assert(math.a === 10 && math.b === 10, 'duo answers');
    output.push(math);
    launch('five', 2);
    const squares = all('.five .tile');
    for (const i of [0,13,1,14,2,15,3,16,4]) squares[i].click();
    assert(all('.winning').length === 5, 'winning stones');
    output.push(finish('five'));
    for (const d of [0,1,2]) {
      launch('pairs', 1, d); solvePairs();
      const pairs = finish('pairs');
      assert(pairs.a === [6,10,14][d], 'pair count');
      output.push(pairs);
      launch('maze', 1, d); solveMaze(); output.push(finish('maze'));
      launch('circuit', 1, d); solveLights(); output.push(finish('circuit'));
    }
    launch('trails', 1, 2); connect(); tick(60.2, 10);
    const trail = finish('trails');
    assert(trail.a === 9, 'bubble scoring');
    output.push(trail);
    launch('signal');
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 430 && one('.signal-pad').dataset.signal !== 'go'; j++) tick(.01, 100);
      tick(.22, 100); key('Space');
      tick(1.24, 25);
    }
    const solo = finish('signal');
    assert(solo.a === 220, 'reaction time measured as ' + solo.a);
    output.push(solo);
    launch('signal', 2);
    for (const k of ['KeyF', 'KeyJ', 'KeyF']) { key(k); tick(1.24, 25); }
    const early = finish('signal');
    assert(early.a === 1 && early.b === 2, 'false start points');
    output.push(early);
    launch('tower');
    tick(1, 30); key('Space'); tick(.15, 20); key('Space');
    const tower = finish('tower');
    assert(tower.a === 1, 'tower overlap');
    output.push(tower);
    for (const id of ['hockey', 'fruit', 'orbit', 'prism']) {
      const c = launch(id, id === 'fruit' ? 2 : 1, 1);
      for (let i = 0; i < 180 && c.active(); i++) tick(1, 12);
      const result = finish(id);
      if (id === 'hockey') assert(Math.max(result.a, result.b) === 5, 'first to 5');
      if (id === 'fruit') assert(result.a === result.b, 'fruit lanes differ');
      if (id === 'prism') assert(result.a > 0, 'no bricks broken');
      output.push(result);
    }
    return output;
  }
  function combinations() {
    const saved = JSON.stringify(R.book);
    let count = 0;
    for (const meta of R.catalog) for (const mode of (meta.duo ? [1, 2] : [1])) {
      for (const d of meta.fixedDuo && mode === 2 ? [0] : [0,1,2]) {
        const c = launch(meta.id, mode, d);
        tick(.4);
        assert(!/undefined|NaN/.test(one('#play').innerText), meta.id + ' display');
        if (['circuit', 'five', 'pairs'].includes(meta.id)) assert(frames.size === 0, 'static board did not rest');
        const before = c.time;
        key('Escape'); tick(1);
        assert(c.state() === 'paused' && before === c.time, 'pause ' + meta.id);
        one('[data-do="resume"]').click(); tick(2.2);
        assert(c.time > before, 'resume ' + meta.id);
        c.stop(); count++;
      }
    }
    assert(JSON.stringify(R.book) === saved, 'unfinished rounds were counted');
    return count;
  }
  function rates() {
    const out = [];
    for (const [quality, fps] of [[1,30],[2,60],[3,120]]) {
      R.pref.quality = quality;
      const c = launch('fruit', 2);
      let draws = 0;
      const paint = c.draw;
      c.draw = () => { draws++; paint(); };
      dispatchKey('keydown', 'KeyA'); dispatchKey('keydown', 'ArrowRight');
      tick(.5, fps);
      dispatchKey('keyup', 'KeyA'); dispatchKey('keyup', 'ArrowRight');
      tick(5.5, fps);
      const snapshot = { quality, fps, draws, time: +c.time.toFixed(5), score: one('.hud').textContent };
      assert(draws <= (quality === 1 ? 181 : 361), 'frame cap ' + JSON.stringify(snapshot));
      assert(draws >= (quality === 1 ? 176 : 350), 'frame rate ' + JSON.stringify(snapshot));
      if (out.length) assert(out[0].time === snapshot.time && out[0].score === snapshot.score, 'frame-dependent behavior');
      out.push(snapshot);
      c.stop();
    }
    R.pref.quality = 0;
    const c = launch('fruit');
    const initial = c.quality;
    tick(7, 20);
    assert(c.quality === 1, 'auto quality failed');
    c.stop();
    return { samples: out, initial, reduced: c.quality };
  }
  try {
    const results = { combinations: combinations(), rates: rates(), completed: rounds() };
    assert(R.book.recent.length === results.completed.length, 'results count');
    return results;
  } finally {
    if (R.round) R.round.stop();
    window.requestAnimationFrame = original.frame;
    window.cancelAnimationFrame = original.cancel;
    delete performance.now;
    Math.random = original.random;
  }
}
