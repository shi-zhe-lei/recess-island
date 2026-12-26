/* Rules for the new tabletop and spatial puzzles. No rendering or storage. */
(function (R) {
  'use strict';
  const {rand,shuffled,nextCell} = R;
  const seq = n => Array.from({length:n},(_,i) => i);

  function cubeQuestion(level) {
    const size = [3,3,4][level], n = [3,5,8][level] + rand([3,4,6][level]);
    const tiles = new Set([Math.floor(size/2)*(size+1)]);
    while (tiles.size < n) {
      const options = [];
      for (const p of tiles) for (let d = 0; d < 4; d++) {
        const near = nextCell(p,d,size,size);
        if (near >= 0 && !tiles.has(near)) options.push(near);
      }
      tiles.add(options[rand(options.length)]);
    }
    const cells = Array.from(tiles,(p,i) => ({
      x:p%size-(size-1)/2, z:Math.floor(p/size)-(size-1)/2, h:i === 0 ? 2+level : 1+rand(2+level)
    }));
    const total = cells.reduce((sum,p) => sum+p.h,0);
    const offsets = shuffled([-1,1,-2,2,-3,3,-4,4]).filter(d => total+d >= n);
    return { size, cells, total, choices:shuffled([total,...offsets.slice(0,3).map(d => total+d)]) };
  }

  // Sudoku uses rectangular 2 × 3 boxes for the 6 × 6 board.
  const sudokuSize = level => [4,6,9][level];
  const boxHeight = n => n === 9 ? 3 : 2;
  function boxIndex(i,n) {
    const h = boxHeight(n), w = n/h;
    return Math.floor(i/n/h)*h + Math.floor(i%n/w);
  }
  // Find a second solution as soon as possible. The generator rejects a
  // removal if the search ever exhausts its per-candidate work budget.
  function sudokuCount(board,n,limit = 2,budget = Infinity) {
    const rows = new Int32Array(n), cols = new Int32Array(n), boxes = new Int32Array(n);
    const fixed = (1<<n)-1, cells = [];
    for (let i = 0; i < n*n; i++) {
      const r = Math.floor(i/n), c = i%n, b = boxIndex(i,n);
      if (board[i] === 0) { cells.push({i,r,c,b}); continue; }
      if (!Number.isInteger(board[i]) || board[i] < 1 || board[i] > n) return 0;
      const bit = 1<<(board[i]-1);
      if ((rows[r]|cols[c]|boxes[b]) & bit) return 0;
      rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
    }
    let count = 0;
    function search(k) {
      if (--budget < 0) { count = limit; return; }
      if (k === cells.length) { count++; return; }
      let best = -1, mask = 0, min = n+1;
      for (let j = k; j < cells.length; j++) {
        const {r,c,b} = cells[j], free = fixed & ~(rows[r]|cols[c]|boxes[b]);
        if (!free) return;
        let choices = 0;
        for (let bits = free; bits; bits &= bits-1) choices++;
        if (choices < min) { min = choices; best = j; mask = free; }
        if (min === 1) break;
      }
      [cells[k],cells[best]] = [cells[best],cells[k]];
      const {r,c,b} = cells[k];
      while (mask && count < limit) {
        const bit = mask & -mask; mask ^= bit;
        rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
        search(k+1);
        rows[r] ^= bit; cols[c] ^= bit; boxes[b] ^= bit;
      }
      [cells[k],cells[best]] = [cells[best],cells[k]];
    }
    search(0);
    return count;
  }
  function sudoku(level) {
    const n = sudokuSize(level), h = boxHeight(n), w = n/h;
    const shuffleGroups = size => shuffled(seq(n/size)).flatMap(b => shuffled(seq(size)).map(i => size*b+i));
    const rows = shuffleGroups(h), cols = shuffleGroups(w), digits = shuffled(seq(n));
    const solution = rows.flatMap(r => cols.map(c => digits[(w*(r%h)+Math.floor(r/h)+c)%n]+1));
    const board = solution.slice();
    let remove = [8,19,48][level];
    for (const pos of shuffled(seq(n*n))) {
      board[pos] = 0;
      if (sudokuCount(board,n,2,3500) !== 1) board[pos] = solution[pos];
      else if (--remove === 0) break;
    }
    return {n,h,w,board,solution};
  }

  // Gravity board, row 0 at the top. Every run of four is precomputed once.
  const lines = [], linesAt = Array.from({length:42},() => []);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
    for (const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]) {
      if (r+3*dr >= 6 || c+3*dc >= 7 || c+3*dc < 0) continue;
      const line = seq(4).map(i => (r+i*dr)*7+c+i*dc);
      lines.push(line);
      for (const p of line) linesAt[p].push(line);
    }
  }
  function landing(board,col) {
    for (let p = col+35; p >= 0; p -= 7) if (!board[p]) return p;
    return -1;
  }
  function fourWin(board,pos) {
    return board[pos] && linesAt[pos].find(line => line.every(p => board[p] === board[pos]));
  }
  function fourMove(board,level) {
    const order = [3,2,4,1,5,0,6];
    const candidates = () => order.map(col => landing(board,col)).filter(p => p >= 0);
    const moves = candidates();
    if (!moves.length) return -1;
    for (const player of [2,1]) {
      if (level === 0 && player === 1) break;
      for (const p of moves) {
        board[p] = player;
        const win = fourWin(board,p);
        board[p] = 0;
        if (win) return p;
      }
    }
    if (level === 0) return moves[rand(moves.length)];
    const value = [0,1,7,55];
    function estimate(player) {
      let score = 0;
      for (const line of lines) {
        let own = 0, other = 0;
        for (const p of line) if (board[p]) {
          if (board[p] === player) own++; else other++;
        }
        if (!other) score += value[own];
        else if (!own) score -= value[other];
      }
      return score;
    }
    function best(player,depth,lo,hi) {
      if (!depth) return estimate(player);
      const options = candidates();
      if (!options.length) return 0;
      let top = -Infinity;
      for (const p of options) {
        board[p] = player;
        const v = fourWin(board,p) ? 9000+depth : -best(3-player,depth-1,-hi,-lo);
        board[p] = 0;
        top = Math.max(top,v); lo = Math.max(lo,v);
        if (lo >= hi) break;
      }
      return top;
    }
    let top = -Infinity, move = -1;
    for (const p of moves) {
      board[p] = 2;
      const score = -best(1,level === 1 ? 1 : 4,-Infinity,-top);
      board[p] = 0;
      if (score > top) { top = score; move = p; }
    }
    return move;
  }

  const warehouses = [
    ['#######','#  .  #','#  $  #','#     #','# $ . #','# @   #','#######'],
    ['########','# .    #','# #$#  #','#  $  .#','#  #$  #','# @  . #','########'],
    ['#########','#  .#   #','# $    .#','#  #$## #','#  $    #','# . # $ #','#  @  . #','#########']
  ];
  function dock(level) {
    const rows = warehouses[level], cols = rows[0].length, layout = rows.join('');
    const crates = [], targets = [], walls = [];
    for (let i = 0; i < layout.length; i++) {
      if (layout[i] === '$') crates.push(i);
      if (layout[i] === '.') targets.push(i);
      if (layout[i] === '#') walls.push(i);
    }
    return {cols, rows:rows.length, crates, targets, walls, player:layout.indexOf('@')};
  }
  function dockMove(board,dir) {
    const {cols,rows,walls,crates} = board;
    const step = p => nextCell(p,dir,cols,rows);
    const blocked = p => p < 0 || walls.includes(p);
    const player = step(board.player);
    if (blocked(player)) return null;
    const index = crates.indexOf(player);
    if (index < 0) return {...board,player};
    const dest = step(player);
    if (blocked(dest) || crates.includes(dest)) return null;
    const moved = crates.slice(); moved[index] = dest;
    return {...board,crates:moved,player};
  }
  const dockDone = b => b.crates.every(p => b.targets.includes(p));
  Object.assign(R,{cubeQuestion,boxIndex,sudokuCount,sudoku,landing,fourMove,fourWin,dock,dockMove,dockDone});
})(globalThis.Island);
