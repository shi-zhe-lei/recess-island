'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Script } = require('node:vm');
const R = require('../src/core.js');
require('../src/library.js');
require('../src/puzzles.js');
R.pref = { lang: 'zh' };

test('every game has local artwork, settings and instructions in both languages', () => {
  assert.equal(R.release, require('../package.json').version);
  assert.equal(R.catalog.length, 24);
  assert.equal(new Set(R.catalog.map(m => m.id)).size, 24);
  assert.equal(R.catalog.filter(m => m.duo).length, 11);
  assert.equal(R.catalog.filter(m => m.spatial).length, 6);
  assert.deepEqual([1,2,3].map(n => R.catalog.filter(m => m.tier === n).length), [10,6,8]);
  for (const m of R.catalog) {
    assert.match(m.id, /^[a-z]+$/);
    assert.ok([1, 2, 3].includes(m.tier));
    assert.ok(fs.existsSync(path.join(__dirname, '../art', m.id + '.svg')));
    for (const lang of ['zh', 'en']) {
      R.pref.lang = lang;
      const values = [R.name(m.id), R.local(m.detail), R.hint(m, 1), R.hint(m, 2)];
      for (const d of [0, 1, 2]) values.push(R.levelName(m, 1, d));
      for (const text of values) {
        assert.ok(text.length > 0);
        if (lang === 'en') assert.doesNotMatch(text, /\p{Script=Han}/u);
      }
    }
  }
});

test('all source scripts parse and the runtime has no remote dependencies', () => {
  const source = path.join(__dirname, '..', 'src');
  for (const file of fs.readdirSync(source)) {
    const text = fs.readFileSync(path.join(source, file), 'utf8');
    if (file.endsWith('.js')) new Script(text, { filename: file });
    assert.doesNotMatch(text, /\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource|RTCPeerConnection|eval)\s*\(|\bhttps?:\/\//);
  }
  const index = fs.readFileSync(path.join(source, '..', 'index.html'), 'utf8');
  assert.match(index, /connect-src 'none'/);
  assert.doesNotMatch(index, /\bhttps?:\/\//);
});

test('9,000 generated questions have four distinct choices and only one correct answer', () => {
  const solve = (a, op, b) => {
    if (op === '+') return a + b;
    if (op === '−') return a - b;
    if (op === '×') return a * b;
    if (op === '÷') return a / b;
    assert.fail('bad operator');
  };
  for (let level = 0; level < 3; level++) {
    for (let i = 0; i < 3000; i++) {
      const q = R.exercise(level);
      const [a, op, b, second, c] = q.question.split(' ');
      let target = solve(+a, op, +b);
      if (level === 2) target = solve(target, second, +c);
      assert.equal(q.value, target);
      assert.equal(q.choice.length, 4);
      assert.equal(new Set(q.choice).size, 4);
      assert.equal(q.choice.filter(x => x === target).length, 1);
      assert.ok(q.choice.every(x => Number.isInteger(x) && x >= 0 && (level || x <= 20)));
    }
  }
});

test('every tree is connected with reciprocal in-bounds links and exactly n−1 edges', () => {
  for (const [cols, rows] of [[4,4], [5,5], [6,6], [9,7], [13,9], [17,11]]) {
    for (let i = 0; i < 100; i++) {
      const cells = R.tree(cols, rows);
      assert.equal(cells.length, cols * rows);
      let links = 0;
      for (let j = 0; j < cells.length; j++) {
        for (let d = 0; d < 4; d++) {
          if (!(cells[j] & (1 << d))) continue;
          const to = R.nextCell(j, d, cols, rows);
          assert.ok(to >= 0 && to < cells.length);
          assert.equal(R.nextCell(to, (d + 2) % 4, cols, rows), j);
          assert.ok(cells[to] & (1 << ((d + 2) % 4)));
          links++;
        }
      }
      assert.equal(links, 2 * (cells.length - 1));
      assert.equal(R.connected(cells, cols).size, cells.length);
    }
  }
});

test('scrambled circuits start unsolved and are solvable using clockwise rotation alone', () => {
  for (const n of [4, 5, 6]) {
    for (let i = 0; i < 100; i++) {
      const board = R.tree(n, n), puzzle = R.scramble(board, n);
      assert.ok(R.connected(puzzle, n).size < n * n);
      puzzle.forEach((mask, j) => {
        for (let k = 0; k < 3 && puzzle[j] !== board[j]; k++) puzzle[j] = R.rotate(puzzle[j]);
      });
      assert.deepEqual(puzzle, board);
      assert.equal(R.connected(puzzle, n).size, n * n);
    }
  }
  for (let mask = 1; mask < 16; mask++) {
    assert.equal(R.rotate(R.rotate(R.rotate(R.rotate(mask)))), mask);
  }
});

test('five in a row works on boundaries, overlines and diagonals, without row wrapping', () => {
  const n = 13;
  const line = indices => {
    const cells = Array(n * n).fill(0);
    indices.forEach(i => { cells[i] = 1; });
    return R.five(cells, n, indices[0]);
  };
  for (const [start, delta] of [[8,1], [0,13], [0,14], [12,12], [168,-14], [156,1]]) {
    const run = Array.from({ length: 5 }, (_, i) => start + i * delta);
    assert.deepEqual(new Set(line(run)), new Set(run));
  }
  assert.equal(line([11,12,13,14,15]), null);
  assert.equal(line([0,1,3,4,5]), null);
  assert.equal(line([0,1,2,3,4,5]).length, 6);
});

test('the computer always takes a win, blocks an immediate loss, and never overwrites a stone', () => {
  const board = Array(169).fill(0);
  board.fill(1, 0, 4);
  for (let level = 0; level < 3; level++) assert.equal(R.cpuMove(board, 13, level), 4);
  board.fill(2, 13, 17);
  for (let level = 0; level < 3; level++) assert.equal(R.cpuMove(board, 13, level), 17);
  board.fill(2);
  assert.equal(R.cpuMove(board, 13, 2), -1);
  board[147] = 0;
  assert.equal(R.cpuMove(board, 13, 2), 147);
});

test('best values are kept in the correct direction, split by mode and difficulty', () => {
  const book = R.emptyBook();
  const play = (id, level, score) => R.addResult(book, R.game(id), 1, level, score);
  assert.ok(play('math', 0, 50));
  assert.ok(!play('math', 0, 30));
  assert.ok(play('math', 1, 20));
  assert.ok(play('math', 0, 60));
  assert.ok(play('maze', 1, 75));
  assert.ok(play('maze', 1, 40));
  assert.ok(!play('maze', 1, 65));
  assert.ok(!play('maze', 1, 40));
  R.addResult(book, R.game('math'), 2, 0, 100, 200);
  assert.equal(book.records['math.1.0'].best, 60);
  assert.equal(book.records['math.1.1'].best, 20);
  assert.equal(book.records['maze.1.1'].best, 40);
  assert.deepEqual(book.records['math.2.0'], { plays: 1, best: 0, left: 0, right: 1 });
  assert.deepEqual(R.readBook(book, R.catalog), book);
});

test('match history preserves draws and both sides, even after older results age out', () => {
  const book = R.emptyBook();
  for (let i = 0; i < 120; i++) {
    R.addResult(book, R.game('five'), 2, 0, Number(i % 3 === 0), Number(i % 3 === 1));
  }
  assert.equal(book.recent.length, 60);
  assert.deepEqual(book.records['five.2.0'], { plays: 120, best: 0, left: 40, right: 40 });
  assert.deepEqual(R.readBook(JSON.parse(JSON.stringify(book)), R.catalog), book);
});

test('score backup rejects incorrect structure, unsupported combinations and unsafe fields', () => {
  const good = R.emptyBook();
  R.addResult(good, R.game('hockey'), 1, 1, 5, 3);
  const copy = () => JSON.parse(JSON.stringify(good));
  for (const input of [null, [], {}, { version: 2 }, { ...good, recent: Array(61).fill(good.recent[0]) },
    { ...good, records: [] }, { ...good, recent: null }, { ...good, recent: [{ key: '__proto__', a: 1, b: 1 }] }]) {
    assert.throws(() => R.readBook(input, R.catalog));
  }
  for (const key of ['unknown.1.0','orbit.2.1','five.2.2','hockey.1.4','<script>','__proto__','constructor']) {
    const bad = copy();
    bad.records = { [key]: good.records['hockey.1.1'] };
    bad.recent[0].key = key;
    assert.throws(() => R.readBook(bad, R.catalog));
  }
  for (const value of [-4, 1.3, true, {}, '50', 1e10, NaN, Infinity]) {
    const bad = copy();
    bad.recent[0].a = value;
    assert.throws(() => R.readBook(bad, R.catalog));
  }
  const extra = copy();
  extra.name = 'not persisted';
  extra.records['hockey.1.1'].extra = 'not persisted';
  extra.recent[0].device = 'not persisted';
  assert.deepEqual(R.readBook(extra, R.catalog), good);
});

test('all Sudoku sizes have one solution and consistent rectangular regions', () => {
  for (let level = 0; level < 3; level++) {
    for (let sample = 0; sample < 100; sample++) {
      const {board,solution,n,h,w} = R.sudoku(level);
      assert.equal(n,[4,6,9][level]);
      assert.equal(h*w,n);
      assert.ok(board.filter(v => !v).length >= [7,17,42][level]);
      assert.equal(R.sudokuCount(board,n),1);
      assert.equal(R.sudokuCount(solution,n),1);
      assert.ok(board.every((v,i) => !v || v === solution[i]));
      for (let k = 0; k < n; k++) {
        const row = solution.slice(k*n,k*n+n);
        const col = solution.filter((v,i) => i%n === k);
        const box = solution.filter((v,i) => R.boxIndex(i,n) === k);
        for (const group of [row,col,box]) assert.equal(new Set(group).size,n);
      }
    }
  }
  assert.equal(R.sudokuCount(Array(16).fill(0),4),2);
  assert.equal(R.sudokuCount(Array(16).fill(1),4),0);
});

test('spatial questions keep the stack count, answer choices and footprint consistent', () => {
  for (const level of [0,1,2]) for (let i = 0; i < 1000; i++) {
    const {cells,total,choices,size} = R.cubeQuestion(level);
    assert.equal(new Set(cells.map(p => p.x+','+p.z)).size,cells.length);
    assert.ok(cells.every(p => p.h >= 1 && p.h <= level+2 && Math.max(Math.abs(p.x),Math.abs(p.z)) <= (size-1)/2));
    assert.equal(total,cells.reduce((a,p) => a+p.h,0));
    assert.equal(new Set(choices).size,4);
    assert.ok(choices.includes(total) && choices.every(v => v >= cells.length));
  }
});

test('Reef Four enforces gravity, rows and diagonals, then blocks threats without mutating the board', () => {
  const board = Array(42).fill(0);
  for (let i = 0; i < 6; i++) {
    assert.equal(R.landing(board,0),35-i*7);
    board[35-i*7] = i%2+1;
  }
  assert.equal(R.landing(board,0),-1);
  const line = indices => {
    board.fill(0); indices.forEach(p => { board[p] = 1; }); return R.fourWin(board,indices[0]);
  };
  for (const run of [[0,1,2,3],[0,7,14,21],[10,18,26,34],[6,12,18,24],[41,40,39,38]]) {
    assert.equal(line(run).length,4);
  }
  assert.ok(!line([5,6,7,8]));
  line([35,36,37]);
  for (const d of [1,2]) assert.equal(R.fourMove(board,d),38);
  board[41] = board[34] = board[27] = 2;
  const original = board.slice();
  for (const d of [0,1,2]) assert.equal(R.fourMove(board,d),20);
  assert.deepEqual(board,original);
  board.fill(1);
  assert.equal(R.fourMove(board,2),-1);
});

test('each crate map is solvable by legal individual steps without changing the previous state', () => {
  const solutions = ['LURRUU','UURUDRDURUULLDDLDDRR','RRUURDULLUDLDLLUURDUULURDRRRR'];
  solutions.forEach((path,level) => {
    let board = R.dock(level);
    assert.ok(!R.dockDone(board));
    assert.equal(board.crates.length,board.targets.length);
    for (const k of path) {
      const original = JSON.stringify(board);
      const after = R.dockMove(board,'URDL'.indexOf(k));
      assert.ok(after);
      assert.equal(JSON.stringify(board),original);
      assert.ok(after.crates.filter((v,i) => v !== board.crates[i]).length <= 1);
      assert.equal(new Set([...after.crates,after.player]).size,after.crates.length+1);
      assert.ok(after.crates.every(v => !after.walls.includes(v)));
      board = after;
    }
    assert.ok(R.dockDone(board));
  });
});

test('version 1 records extend to all 99 combinations without adding identifying fields', () => {
  const archive = R.emptyBook();
  const add = id => {
    const m = R.game(id);
    for (let mode = 1; mode <= (m.duo ? 2 : 1); mode++) {
      for (let d = 0; d < (mode === 2 && m.fixedDuo ? 1 : 3); d++) {
        R.addResult(archive,m,mode,d,3,R.isMatch(m,mode) ? 2 : 0);
      }
    }
  };
  const legacy = ['math','hockey','pairs','orbit','five','fruit','trails','signal','maze','tower','circuit','prism'];
  legacy.forEach(add);
  assert.equal(Object.keys(archive.records).length,50);
  assert.deepEqual(R.readBook(archive,R.catalog),archive);
  R.catalog.filter(m => !legacy.includes(m.id)).forEach(m => add(m.id));
  const migrated = R.readBook(JSON.parse(JSON.stringify(archive)),R.catalog);
  assert.deepEqual(migrated,archive);
  assert.equal(Object.keys(migrated.records).length,99);
  assert.equal(migrated.recent.length,60);
  assert.deepEqual(Object.keys(migrated).sort(),['recent','records','version']);
  for (const entry of migrated.recent) assert.deepEqual(Object.keys(entry).sort(),['a','b','key']);
});
