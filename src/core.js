/* Pure rules, also exercised from Node without a browser. */
(function (root) {
  'use strict';
  const R = root.Island = { release: '1.1.0', games: {}, art: root.IslandArt || {} };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = n => Math.floor(Math.random() * n);
  function shuffled(items) {
    const list = items.slice();
    for (let i = list.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function exercise(level) {
    const kind = rand(level === 0 ? 2 : 4);
    let a = rand([19, 68, 96][level]) + 1, b, c = 0, value, question;
    if (kind === 0) {
      b = 1 + rand([20, 100, 150][level] - a);
      value = a + b;
      question = `${a} + ${b}`;
    } else if (kind === 1) {
      b = rand(a) + 1;
      value = a - b;
      question = `${a} − ${b}`;
    } else {
      a = rand(level === 1 ? 8 : 11) + 2;
      b = rand(level === 1 ? 8 : 11) + 2;
      value = kind === 2 ? a * b : a;
      question = kind === 2 ? `${a} × ${b}` : `${a * b} ÷ ${b}`;
    }
    if (level === 2) {
      c = rand(19) + 1;
      if (value >= c && rand(2)) c = -c;
      question += ` ${c < 0 ? '−' : '+'} ${Math.abs(c)}`;
      value += c;
    }
    const offsets = shuffled([1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 10, -10]);
    const wrong = offsets.map(n => value + n).filter(n => n >= 0 && (level || n <= 20));
    const choice = shuffled([value, ...wrong.slice(0, 3)]);
    return { question, choice, value };
  }

  // Bits are clockwise: north, east, south, west. The same tree powers
  // corridors and wires. No rejection sampling is needed to guarantee a route.
  const steps = [1, 2, 4, 8];
  function nextCell(pos, dir, cols, rows) {
    if (dir === 0 && pos >= cols) return pos - cols;
    if (dir === 1 && pos % cols < cols - 1) return pos + 1;
    if (dir === 2 && pos < cols * (rows - 1)) return pos + cols;
    if (dir === 3 && pos % cols) return pos - 1;
    return -1;
  }
  function tree(cols, rows) {
    const cells = new Array(cols * rows).fill(0), stack = [0];
    while (stack.length) {
      const pos = stack[stack.length - 1];
      const d = shuffled([0, 1, 2, 3]).find(d => cells[nextCell(pos, d, cols, rows)] === 0);
      if (d === undefined) { stack.pop(); continue; }
      const next = nextCell(pos, d, cols, rows);
      cells[pos] |= steps[d];
      cells[next] |= steps[(d + 2) % 4];
      stack.push(next);
    }
    return cells;
  }
  function connected(cells, cols, start = 0) {
    const lit = new Set([start]), rows = cells.length / cols;
    for (const pos of lit) {
      for (let d = 0; d < 4; d++) {
        const next = nextCell(pos, d, cols, rows);
        if (next >= 0 && (cells[pos] & steps[d]) && (cells[next] & steps[(d + 2) % 4])) lit.add(next);
      }
    }
    return lit;
  }
  const rotate = mask => ((mask << 1) & 15) | (mask >> 3);
  function scramble(cells, cols) {
    const result = cells.map(mask => {
      for (let i = rand(4); i > 0; i--) mask = rotate(mask);
      return mask;
    });
    if (connected(result, cols).size === cells.length) result[0] = rotate(result[0]);
    return result;
  }

  // Scan both ends of every line through a stone. Edges count as blocked.
  function lines(board, n, pos, side) {
    return [[1, 0], [0, 1], [1, 1], [1, -1]].map(([dx, dy]) => {
      const run = [pos];
      let open = 0;
      for (const sign of [-1, 1]) {
        let x = pos % n, y = Math.floor(pos / n);
        while (true) {
          x += sign * dx; y += sign * dy;
          if (x < 0 || y < 0 || x >= n || y >= n) break;
          const k = y * n + x;
          if (board[k] !== side) { if (!board[k]) open++; break; }
          run.push(k);
        }
      }
      return { run, open };
    });
  }
  function five(board, n, pos) {
    if (!board[pos]) return null;
    const hit = lines(board, n, pos, board[pos]).find(line => line.run.length >= 5);
    return hit ? hit.run : null;
  }
  function cpuMove(board, n, level) {
    const options = [];
    function rank(pos, side) {
      return lines(board, n, pos, side).reduce((score, line) => {
        const length = line.run.length;
        if (length >= 5) return score + 100000;
        const scale = line.open === 2 ? [0, 2, 30, 490, 7000] : [0, 0, 5, 50, 950];
        return score + (line.open ? scale[length] : 0);
      }, 0);
    }
    board.forEach((cell, pos) => {
      if (cell) return;
      const attack = rank(pos, 2), block = rank(pos, 1);
      const center = (n - 1) / 2;
      const distance = Math.abs(pos % n - center) + Math.abs(Math.floor(pos / n) - center);
      let score = attack + block * [0.46, 0.86, 1.03][level] - distance * 0.75;
      if (attack >= 100000) score = 1e7;
      else if (block >= 100000) score = 1e6;
      options.push({ pos, score: score + Math.random() * [90, 14, 2][level] });
    });
    options.sort((a, b) => b.score - a.score);
    return options.length ? options[0].pos : -1;
  }

  const scoreKey = (id, mode, level) => `${id}.${mode}.${level}`;
  const emptyBook = () => ({ version: 1, records: {}, recent: [] });
  const isMatch = (meta, mode) => mode === 2 || meta.unit === 'match';
  const isBetter = (meta, a, b) => meta.lower ? a < b : a > b;
  const limit = 1000000000;
  const integer = n => Number.isInteger(n) && n >= 0 && n <= limit;
  const recentCount = 60;

  function addResult(book, meta, mode, level, a, b = 0) {
    const key = scoreKey(meta.id, mode, level);
    const previous = book.records[key];
    const record = previous || { plays: 0, best: a, left: 0, right: 0 };
    const match = isMatch(meta, mode);
    const better = !match && (!previous || isBetter(meta, a, record.best));
    if (better) record.best = a;
    record.plays++;
    if (match) {
      record.best = 0;
      if (a > b) record.left++;
      if (b > a) record.right++;
    }
    book.records[key] = record;
    book.recent.unshift({ key, a, b });
    book.recent.length = Math.min(book.recent.length, recentCount);
    return better;
  }
  // Rebuild an allowlisted object. Imported content is never inserted as markup.
  function readBook(input, catalog) {
    const fail = () => { throw new Error('Invalid score archive'); };
    if (!input || input.version !== 1 || !input.records || typeof input.records !== 'object' ||
        Array.isArray(input.records) || !Array.isArray(input.recent) || input.recent.length > recentCount) fail();
    const book = emptyBook();
    const allowed = new Map();
    for (const game of catalog) {
      for (let mode = 1; mode <= (game.duo ? 2 : 1); mode++) {
        for (let d = 0; d <= 2; d++) {
          if (game.fixedDuo && mode === 2 && d) continue;
          allowed.set(scoreKey(game.id, mode, d), isMatch(game, mode));
        }
      }
    }
    for (const key of Object.keys(input.records)) {
      const r = input.records[key];
      if (!allowed.has(key) || !r || ![r.plays, r.best, r.left, r.right].every(integer) ||
          !r.plays || r.left + r.right > r.plays || (allowed.get(key) ? r.best : r.left + r.right)) fail();
      book.records[key] = { plays: r.plays, best: r.best, left: r.left, right: r.right };
    }
    for (const round of input.recent) {
      if (!round || !allowed.has(round.key) || !book.records[round.key] || !integer(round.a) ||
          !integer(round.b) || (!allowed.get(round.key) && round.b)) fail();
      book.recent.push({ key: round.key, a: round.a, b: round.b });
    }
    return book;
  }
  Object.assign(R, {
    clamp, rand, shuffled, exercise, steps, nextCell, tree, connected, rotate, scramble,
    five, cpuMove, scoreKey, emptyBook, isMatch, addResult, readBook, recentCount
  });
  if (typeof module === 'object' && module.exports) module.exports = R;
})(typeof window === 'object' ? window : globalThis);
