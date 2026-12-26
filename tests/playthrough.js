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
  function drag(x,y,dx,dy,cancel = false) {
    const el = one('.game-canvas'), rect = el.getBoundingClientRect();
    const pointer = (type,px,py) => el.dispatchEvent(new PointerEvent(type, {
      bubbles:true, pointerId:9, pointerType:'touch', button:0, cancelable:true,
      clientX:rect.left+px*rect.width/1000, clientY:rect.top+py*rect.height/560
    }));
    pointer('pointerdown',x,y); pointer('pointermove',x+dx,y+dy);
    pointer(cancel ? 'pointercancel' : 'pointerup',x+dx,y+dy);
  }
  function solveSudoku(level) {
    const cells = all('.sudoku-cell'), n = Math.sqrt(cells.length);
    const board = cells.map(b => +b.textContent);
    const first = board.indexOf(0);
    const wrong = board.slice(Math.floor(first/n)*n,Math.floor(first/n)*n+n).find(Boolean);
    if (wrong) {
      key('Digit'+wrong);
      assert(cells[first].classList.contains('error'),'wrong guess');
    }
    one('.sudoku-help').click();
    board[first] = +cells[first].textContent;
    assert(board[first] > 0,'hint');
    for (let i = 0; i < cells.length; i++) {
      if (board[i]) continue;
      for (let guess = 1; guess <= n; guess++) {
        board[i] = guess;
        if (R.sudokuCount(board,n) > 0) break;
      }
      cells[i].click(); key('Digit'+board[i]);
      assert(cells[i].textContent === String(board[i]),'digit '+i);
    }
    const value = finish('sudoku');
    assert(value.a === (wrong ? 350 : 300),'Sudoku penalties '+level+' '+value.a);
    return value;
  }
  function extraBoards(output) {
    launch('four',2);
    for (const n of '1424353') key('Digit'+n);
    assert(all('.reef-four .winning').length === 0,'premature win');
    key('Digit6'); key('Digit4');
    // The fourth column has earlier red pieces. Red can complete a vertical run in column six.
    for (const n of '626262') {
      if (R.round.active()) key('Digit'+n);
    }
    assert(all('.reef-four .winning').length === 4,'winning fours');
    output.push(finish('four'));
    launch('four',1,2);
    key('Digit3'); key('Digit4'); tick(.55);
    assert(all('.reef-four .occupied').length === 2,'CPU turn protection');
    for (let i = 0; i < 42 && R.round.active(); i++) {
      const col = all('.reef-col').find(el => el.querySelector('span:not(.occupied)'));
      col.click(); tick(.54);
    }
    output.push(finish('four'));
    const paths = ['LURRUU','UURUDRDURUULLDDLDDRR','RRUURDULLUDLDLLUURDUULURDRRRR'];
    for (const level of [0,1,2]) {
      launch('sudoku',1,level); output.push(solveSudoku(level));
      launch('dock',1,level);
      const home = one('.player').dataset.cell;
      const step = d => key(arrows['URDL'.indexOf(d)]);
      step(paths[level][0]); key('KeyZ');
      assert(one('.player').dataset.cell === home, 'undo crate');
      step(paths[level][0]); key('KeyR');
      assert(one('.player').dataset.cell === home, 'reset crate');
      for (const d of paths[level]) step(d);
      const dock = finish('dock');
      assert(dock.a === paths[level].length,'crate steps');
      output.push(dock);
    }
    launch('numbers',2);
    const grids = all('.rush-grid');
    assert(grids[0].innerText === grids[1].innerText,'different starting numbers');
    for (const lane of grids) {
      for (let n = 1; n <= 9; n++) [...lane.children].find(el => +el.textContent === n).click();
    }
    assert(grids[0].innerText === grids[1].innerText,'different next numbers');
    tick(30.5,5);
    const race = finish('numbers');
    assert(race.a === 9 && race.b === 9,'number race');
    output.push(race);
    launch('echo');
    tick(.73,30);
    const first = all('.echo-key').findIndex(b => b.classList.contains('lit'));
    assert(first >= 0,'first note');
    tick(1,20); key('Digit'+(first+1)); tick(3.5,20);
    key('Digit'+((first+1)%4+1)); tick(1,12);
    const melody = finish('echo');
    assert(melody.a === 10,'echo round');
    output.push(melody);
    launch('dash',2); tick(1.5,20); key('KeyF'); key('KeyJ');
    tick(39,5);
    const jump = finish('dash');
    assert(jump.a === 5 && jump.b === 5,'hurdle timing '+JSON.stringify(jump));
    output.push(jump);
  }
  function golfDrag(x,z,toX,toZ) {
    const length = Math.hypot(12.7,10.31);
    const project = (a,b) => {
      const depth = ((b+10.8)*10.31+12.498*12.7)/length;
      return [a/depth,-((b+10.8)*12.7-12.498*10.31)/length/depth];
    };
    const start = project(x,z), end = project(toX,toZ);
    const dx = end[0]-start[0], dy = end[1]-start[1];
    const power = 225 * Math.sqrt(Math.hypot(toX-x,toZ-z)/19.2);
    drag(250,302,dx*power/Math.hypot(dx,dy),dy*power/Math.hypot(dx,dy));
  }
  function spatial(output) {
    const initialQuality = R.pref.quality;
    R.pref.quality = 1;
    launch('coast'); tick(51,4);
    const rally = finish('coast');
    assert(rally.a >= 20,'missing first coin'); output.push(rally);
    launch('flight'); tick(43,4);
    const flight = finish('flight');
    assert(flight.a >= 10,'missing first hoop'); output.push(flight);
    function roll(code,distance,level) {
      const speed = [3.4,3.75,4.1][level];
      const steps = Math.round((distance/speed+1/7.9-1/12)*120);
      dispatchKey('keydown',code);
      tick(Math.floor(steps/30)/4,4);
      if (steps%30) tick((steps%30)/120,120/(steps%30));
      dispatchKey('keyup',code); tick(.5,4);
    }
    launch('marble');
    roll('ArrowDown',3,0);
    assert(one('.hud-right').textContent.includes('3'),'fall penalty');
    R.round.stop();
    const paths = [
      'R4 U5 R6 U1', 'R3 U1 D1 R8 U4 L3 U2 L8 R10',
      'R3 U2 L3 U5 R2 D3 R3 U1 R2 D5 U7 R5 D3 L2 D2 R1'
    ];
    for (const level of [0,1,2]) {
      launch('marble',1,level);
      for (const item of paths[level].split(' ')) {
        if (!R.round.active()) break;
        roll(arrows['URDL'.indexOf(item[0])],Number(item.slice(1)),level);
        assert(!one('.hud-right').textContent,'marble fall '+level+' '+item);
      }
      output.push(finish('marble'));
    }

    launch('bowl',2);
    drag(280,240,117,0,true); tick(3,4);
    assert(!/10/.test(one('.hud').innerText),'cancelled roll counted');
    for (let i = 0; i < 12 && R.round.active(); i++) {
      if (i === 0) drag(350,240,150,0); else key('Space');
      tick(4.5,4);
    }
    const bowl = finish('bowl');
    assert(bowl.a >= 10 && bowl.a < 30 && bowl.a === bowl.b,'bowling turns '+JSON.stringify(bowl));
    output.push(bowl);

    launch('golf',2);
    for (let i = 0; i < 2; i++) { golfDrag(-5,-1.7,5,1.7); tick(4.25,4); }
    assert(one('.hud-left').innerText.includes('7') && one('.hud-right').innerText.includes('7'),'golf holes in one');
    for (const params of [[-5.2,-2,0,2],[-5.2,1.8,-.25,-1]]) {
      for (let i = 0; i < 2; i++) {
        golfDrag(...params); tick(3.5,4);
        key('Space'); tick(3.5,4);
        key('Space'); tick(3.5,4);
      }
    }
    const golf = finish('golf');
    assert(golf.a === 17 && golf.b === 17,'golf score '+JSON.stringify(golf));
    output.push(golf);

    // Explicit shot waypoints through all six higher-difficulty courses.
    const courses = [
      [[[-.56,1.2]],[[-1,2.3],[0,2.3],[1.5,-1.7]],[[-3,-2.55],[-1.5,-2.55],[1.4,2.5],[3,2.42]]],
      [[[-.6,3.02]],[[-3,2.93],[-1.7,2.88],[1.35,-2.55],[3,-2.6]],
        [[-3.82,-2.95],[-2.51,-2.91],[-.66,2.52],[.76,2.54],[2.66,-2.63],[4,-2.61]]]
    ];
    const opening = [[-5,-1.7],[-5.2,-2],[-5.2,1.8]], holes = [[5,1.7],[5.1,-1.5],[5.12,1.45]];
    for (const level of [1,2]) {
      launch('golf',1,level);
      let expected = 0;
      courses[level-1].forEach((route,i) => {
        let start = opening[i];
        for (const dest of [...route,holes[i]]) {
          golfDrag(...start,...dest); tick(3.5,4); start = dest;
        }
        expected += 7-route.length;
        assert(parseInt(one('.hud-left').textContent) === expected,'golf path '+level+' hole '+i+' '+one('.hud').innerText);
      });
      output.push(finish('golf'));
    }

    // Reproduce the seeded questions to send answers through normal controls.
    seed = 990;
    const gates = Array.from({length:16},(_,i) => i ? [R.rand(13)-6,(R.rand(13)-6)*.48] : [0,0]);
    launch('flight',1,2);
    gates.forEach(([x,y],i) => {
      if (i) drag(500,280,38*(x-gates[i-1][0]),38*(gates[i-1][1]-y));
      tick(1.75,4);
    });
    tick(1,4);
    const streak = finish('flight');
    assert(streak.a === 290,'perfect streak '+streak.a);
    output.push(streak);
    seed = 990;
    const echo = Array.from({length:15},() => R.rand(4)+1);
    launch('echo',1,2);
    for (let n = 1; n <= echo.length; n++) {
      tick(.9+.51*n,12);
      for (const note of echo.slice(0,n)) { key('Digit'+note); tick(.21,10); }
      tick(.6,10);
    }
    const tune = finish('echo');
    assert(tune.a === 150,'full echo melody '+tune.a);
    output.push(tune);
    seed = 990;
    const answers = Array.from({length:8},() => {
      const q = R.cubeQuestion(2);
      return q.choices.indexOf(q.cells.reduce((total,p) => total+p.h,0));
    });
    launch('cubes',1,2);
    for (const [i,answer] of answers.entries()) {
      if (i === 0) { drag(380,170,260,111); drag(212+answer*192,496,0,0); }
      else { key('ArrowRight'); key('Digit'+(answer+1)); }
      tick(2.75,4);
    }
    const cubes = finish('cubes');
    assert(cubes.a === 80,'cube count '+cubes.a); output.push(cubes);
    R.pref.quality = initialQuality;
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
    extraBoards(output); spatial(output);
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
        if (['circuit', 'five', 'four', 'pairs', 'dock', 'cubes'].includes(meta.id)) assert(frames.size === 0, 'static board did not rest');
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
