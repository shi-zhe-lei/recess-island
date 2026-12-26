(function (R) {
  'use strict';
  const {t,clamp,rand,shuffled,nextCell} = R;
  const {PI,sin,cos} = Math;
  const digit = key => key.startsWith('Digit') ? Number(key.slice(5)) : -1;
  const arrows = ['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'];
  const wasd = ['KeyW','KeyD','KeyS','KeyA'];
  function turn(pos,key,n,m=n) {
    const d = arrows.includes(key) ? arrows.indexOf(key) : wasd.indexOf(key);
    const p = d >= 0 ? nextCell(pos,d,n,m) : -1;
    return p < 0 ? pos : p;
  }

  R.games.cubes = c => {
    const s = R.scene(c), g = s.g;
    const colors = [0x3795ed,0xff8746,0x27c990,0x995fee];
    const labels = [212,404,596,788];
    let q, n = 0, points = 0, chosen = -1, pitch, yaw;
    c.continuous = false;
    function status() { c.score(points,t(`第 ${n} / 8 题`,`Question ${n} / 8`)); }
    function question() {
      q = R.cubeQuestion(c.level); n++;
      pitch = .59; yaw = (n%2 ? 1 : -1)*.65;
      chosen = -1; status();
    }
    function answer(i) {
      if (chosen >= 0) return;
      chosen = i;
      // Straighten the grid so every stack height is readable during review.
      yaw = 0; pitch = 1.556;
      if (q.choices[i] === q.total) { c.tone('good'); points += 10; }
      else c.tone('bad');
      status(); c.redraw();
      c.later(2.4, () => {
        if (n === 8) c.end(points);
        else { question(); c.redraw(); }
      });
    }
    function rotate(a,b) {
      if (chosen >= 0) return;
      yaw = a; pitch = clamp(b,.16,1.42);
      c.redraw();
    }
    c.drag(s.canvas,(p,e,touches) => {
      if (touches.size) return false;
      if (p.y >= 450) {
        const i = labels.findIndex(x => Math.abs(x-p.x) <= 89);
        if (i >= 0) answer(i);
        return false;
      }
      if (Math.abs(p.y-259) < 59 && (Math.abs(p.x-115)<55 || Math.abs(p.x-885)<55)) {
        rotate(yaw+Math.sign(p.x-500)*PI/4,pitch); return false;
      }
      return { ...p, yaw, pitch };
    }, (p,start) => rotate(start.yaw+(p.x-start.x)*.011,start.pitch+(p.y-start.y)*.008));
    c.keydown = key => {
      const number = digit(key);
      if (number >= 1 && number <= 4) answer(number-1);
      if (arrows.includes(key)) rotate(yaw+(key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0)*PI/8,
        pitch+(key === 'ArrowDown' ? -.16 : key === 'ArrowUp' ? .16 : 0));
    };
    c.draw = () => {
      const bg = R.dark ? 'radial-gradient(ellipse at 50% 42%,#435984,#1d2949 68%,#131d39)' :
        'radial-gradient(ellipse at 50% 45%,#fbffee,#b8edff 66%,#81d5f1)';
      const distance = [13.6,15.55,19.6][c.level], h = [.78,1.28,1.78][c.level];
      const orbit = distance*cos(pitch);
      s.begin([orbit*sin(yaw),h+distance*sin(pitch),-orbit*cos(yaw)],[0,h,0],30,bg);
      // Lift the model in the viewport to reserve a fixed strip for answers.
      const lift = distance*.052;
      s.push(-lift*sin(yaw)*sin(pitch),lift*cos(pitch),lift*cos(yaw)*sin(pitch));
      const width = q.size+.36;
      s.box(0,-.245,0,width,.39,width,R.dark ? 0x435975 : 0x77b8d9);
      s.box(0,-.082,0,width+.04,.126,width+.04,R.dark ? 0x849dbc : 0xfefbea);
      for (let a = 0; a < q.size; a++) for (let b = 0; b < q.size; b++) {
        s.box(a-(q.size-1)/2,-.022,b-(q.size-1)/2,.969,.047,.969,
          R.dark ? 0x536e87 : 0xc9e3e6);
      }
      for (const p of q.cells) for (let i = 0; i < p.h; i++) {
        s.box(p.x,.497+i,p.z,.967,.966,.967,colors[i]);
        s.box(p.x,.983+i,p.z,.85,.023,.85,colors[i],1.15);
      }
      const tags = q.cells.map(p => ({...s.project(p.x,p.h+.04,p.z),h:p.h})).sort((a,b) => b.depth-a.depth);
      s.pop(); s.end();
      s.label(chosen < 0 ? t('一共有多少块？','How many cubes?') :
        t(`共 ${q.total} 块`,`${q.total} cubes`),155,43,234,chosen < 0 ? '#173653f2' : '#057966');
      if (chosen >= 0) {
        for (const p of tags) {
          g.fillStyle = '#152f50'; g.beginPath(); g.arc(p.x,p.y,16,0,PI*2); g.fill();
          g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
          g.fillStyle = 'white'; g.font = 'bold 21px sans-serif'; g.fillText(String(p.h),p.x,p.y);
        }
      }
      if (chosen < 0) for (const side of [-1,1]) {
        const x = 500+side*385;
        g.fillStyle = '#21395cce'; g.beginPath(); g.arc(x,259,39,0,PI*2); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath();
        g.moveTo(x-side*5,244); g.lineTo(x+side*9,259); g.lineTo(x-side*5,274); g.stroke();
      }
      labels.forEach((x,i) => {
        const val = q.choices[i];
        const fill = chosen < 0 ? '#1d4a79' : val === q.total ? '#008469' : i === chosen ? '#be3448' : '#496483';
        s.label(String(val),x,496,171,fill,47);
        g.fillStyle = '#ffffff31'; g.beginPath(); g.arc(x-59,495,16,0,PI*2); g.fill();
        g.fillStyle = '#fff'; g.font = 'bold 19px sans-serif'; g.fillText(String(i+1),x-59,496);
        if (chosen >= 0 && (val === q.total || i === chosen)) {
          g.font = 'bold 26px sans-serif'; g.fillText(val === q.total ? '✓' : '×',x+60,496);
        }
      });
    };
    question();
  };
  function fit(c,el,w,h,portrait) {
    c.resize = () => {
      const {clientWidth:x,clientHeight:y} = c.stage;
      const tall = portrait && x/y < 1.03;
      el.classList.toggle('tall',Boolean(tall));
      const [width,height] = tall ? portrait : [w,h];
      el.style.width = width+'em'; el.style.height = height+'em';
      el.style.fontSize = Math.min(x/width,y/height)*.987+'px';
    };
  }
  function panel(c,css) {
    const el = document.createElement('div');
    el.className = css; c.stage.appendChild(el);
    return el;
  }
  function addButton(el,css,label,value) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = css; b.tabIndex = -1;
    b.setAttribute('aria-label',label);
    b.textContent = value;
    el.appendChild(b);
    return b;
  }

  R.games.four = c => {
    const el = panel(c,'reef-four');
    fit(c,el,10.6,10);
    const board = Array(42).fill(0), columns = [], tiles = [];
    let cursor = 3, current = 1, placed = 0, last = -1;
    function focus(i) {
      if (columns[cursor]) columns[cursor].classList.remove('selected');
      cursor = i; columns[i].classList.add('selected');
    }
    function status() {
      el.dataset.turn = String(current);
      const side = c.side(current-1);
      const text = current === 2 && c.mode === 1 ? t('电脑思考中…','CPU thinking…') :
        t(`轮到${side}落子`,`${side} to play`);
      c.hud(current === 1 ? text : '', '', current === 2 ? text : '');
    }
    function drop(p) {
      if (p < 0) { c.tone('bad'); return; }
      if (last >= 0) tiles[last].classList.remove('recent');
      board[p] = current; last = p; placed++;
      const tile = tiles[p];
      tile.style.setProperty('--fall',-Math.floor(p/7)*111+'%');
      tile.classList.add('occupied',current === 1 ? 'sapphire' : 'coral','recent');
      c.tone('tap');
      const line = R.fourWin(board,p);
      if (line || placed === 42) {
        if (line) line.forEach(i => tiles[i].classList.add('winning'));
        const a = line && current === 1 ? 1 : 0, b = line && current === 2 ? 1 : 0;
        c.hud('',R.resultText(c.meta,c.mode,a,b),'');
        el.classList.add('finished'); c.end(a,b); return;
      }
      current = 3-current; status();
      if (current === 2 && c.mode === 1) c.later(.42, () => drop(R.fourMove(board,c.level)));
    }
    function pick(i) {
      if (current === 2 && c.mode === 1) return;
      focus(i); drop(R.landing(board,i));
    }
    for (let i = 0; i < 7; i++) {
      const col = addButton(el,'reef-col',t(`第 ${i+1} 列`,`Column ${i+1}`),'');
      col.innerHTML = `<b>${i+1}</b>`;
      columns.push(col);
      for (let j = 0; j < 6; j++) {
        const slot = document.createElement('span');
        slot.innerHTML = '<i></i>'; col.appendChild(slot); tiles[j*7+i] = slot;
      }
      c.tap(col,() => pick(i));
      c.on(col,'pointerenter',e => {
        if (c.active() && e.pointerType === 'mouse') focus(i);
      });
    }
    c.keydown = key => {
      if (key === 'ArrowLeft' || key === 'ArrowRight') focus((cursor+(key === 'ArrowLeft' ? 6 : 1))%7);
      if (key === 'Space' || key === 'Enter') pick(cursor);
      if (digit(key)>=1 && digit(key)<=7) pick(digit(key)-1);
    };
    focus(3); status();
  };

  R.games.sudoku = c => {
    const {n,h,w,board,solution} = R.sudoku(c.level);
    const el = panel(c,'puzzle-frame sudoku');
    fit(c,el,15.15,10,[10,14.8]);
    el.innerHTML = '<div class="sudoku-grid"></div><div class="puzzle-pad sudoku-pad"><div class="sudoku-keys"></div></div>';
    const [grid,pad] = el.children, keys = pad.firstElementChild;
    grid.style.setProperty('--n',n);
    keys.style.setProperty('--cols',n === 4 ? '2' : '3');
    keys.style.setProperty('--rows',Math.ceil(n/3));
    const cells = [], base = board.slice();
    let cursor = board.indexOf(0), missing = board.filter(b => !b).length;
    let penalty = 0, last = -1, note = '', until = 0;
    function paint() {
      cells.forEach((cell,i) => {
        cell.textContent = board[i] || '';
        cell.classList.toggle('row-col',Math.floor(i/n) === Math.floor(cursor/n) || i%n === cursor%n ||
          R.boxIndex(i,n) === R.boxIndex(cursor,n));
        cell.classList.toggle('same-number',Boolean(board[i]) && board[i] === board[cursor]);
        cell.classList.toggle('active',i === cursor);
        cell.classList.toggle('solved',!base[i] && !!board[i]);
      });
    }
    function select(i) { cursor = i; paint(); }
    const clock = () => Math.max(1,Math.round(c.time*10)+penalty);
    function status() {
      const now = clock();
      if (now === last) return;
      last = now;
      c.hud(R.points(c.meta,now),t(`剩 ${missing} 格`,`${missing} left`),c.time < until ? note : '');
    }
    function fill(number,hint=false) {
      if (board[cursor]) return;
      const i = cursor;
      if (hint || solution[i] !== number) {
        const sec = hint ? 30 : 5;
        penalty += sec*10; note = '+'+sec+t(' 秒',' s'); until = c.time+1.2;
        if (!hint) {
          c.tone('bad'); status();
          cells[i].classList.add('error');
          c.later(.31, () => cells[i].classList.remove('error'));
          return;
        }
      }
      board[i] = solution[i]; missing--; last = -1;
      c.tone('good'); status();
      cells[i].classList.remove('error');
      if (!missing) { paint(); c.end(clock()); return; }
      for (let j = 1; j <= board.length; j++) {
        const k = (i+j)%board.length;
        if (!board[k]) { select(k); break; }
      }
    }
    board.forEach((value,i) => {
      const row = Math.floor(i/n), column = i%n;
      const cell = addButton(grid,'sudoku-cell',t(`第 ${row+1} 行，第 ${column+1} 列`,`Row ${row+1}, column ${column+1}`),value||'');
      cell.dataset.cell = i;
      if (value) cell.classList.add('given');
      if (column && !(column%w)) cell.classList.add('box-left');
      if (row && !(row%h)) cell.classList.add('box-top');
      cells.push(cell);
      c.tap(cell,() => select(i));
    });
    for (let number = 1; number <= n; number++) {
      const button = addButton(keys,'num-key',String(number),number);
      c.tap(button,() => fill(number));
    }
    const help = addButton(pad,'sudoku-help',t('提示，加 30 秒','Hint, add 30 seconds'),t('提示  +30 秒','Hint  +30 s'));
    c.tap(help,() => {
      if (board[cursor]) select(board.indexOf(0));
      fill(0,true);
    });
    c.keydown = key => {
      if (arrows.includes(key) || wasd.includes(key)) select(turn(cursor,key,n));
      if (digit(key) > 0 && digit(key) <= n) fill(digit(key));
    };
    c.update = status;
    paint(); status();
  };

  R.games.numbers = c => {
    const n = 3+c.level, size = n*n, layout = [], players = [];
    const el = panel(c,'rush');
    fit(c,el,c.mode === 2 ? 19.15 : 9.28,10,c.mode === 2 ? [9.28,20.44] : null);
    function status() {
      c.score(players[0].score,Math.max(0,Math.ceil(30-c.time))+t(' 秒',' s'),players[1]?.score || 0);
    }
    function mark(p) {
      const v = p.score%size+1;
      p.target.textContent = t(`下一个   ${v}`,`Next   ${v}`);
      p.buttons.forEach((b,i) => {
        b.textContent = p.grid[i];
        b.classList.toggle('found',p.grid[i]<v);
        b.classList.toggle('cursor',p.key && i === p.pos);
      });
    }
    function fresh(p) {
      const i = Math.floor(p.score/size);
      if (!layout[i]) layout[i] = shuffled(Array.from({length:size},(_,j)=>j+1));
      p.grid = layout[i]; p.pos = 0;
    }
    function pick(p,i) {
      if (p.locked || p.grid[i] <= p.score%size) return;
      if (p.grid[i] !== p.score%size+1) {
        p.locked = true; c.tone('bad');
        p.buttons[i].classList.add('error'); p.lane.classList.add('locked');
        c.later(.47,() => {
          p.locked = false; p.buttons[i].classList.remove('error'); p.lane.classList.remove('locked');
        });
      } else {
        p.score++; c.tone('tap');
        if (p.score%size === 0) fresh(p);
        mark(p); status();
      }
    }
    for (let k = 0; k < c.mode; k++) {
      const lane = document.createElement('div');
      lane.className = 'rush-lane';
      lane.innerHTML = '<div class="rush-target"></div><div class="rush-grid"></div>';
      const [target,grid] = lane.children;
      const p = {lane,target,buttons:[],score:0,pos:0,key:false,locked:false};
      fresh(p);
      grid.style.setProperty('--n',n);
      for (let i = 0; i < size; i++) {
        const b = addButton(grid,'rush-num',String(p.grid[i]),p.grid[i]);
        // The value changes when this player advances to the next grid.
        b.removeAttribute('aria-label');
        c.tap(b,() => { p.key = false; pick(p,i); });
        p.buttons.push(b);
      }
      el.appendChild(lane); players.push(p); mark(p);
    }
    c.keydown = key => {
      const p = players[c.mode === 2 && (arrows.includes(key) || key === 'Enter') ? 1 : 0];
      if (arrows.includes(key) || wasd.includes(key)) {
        p.key = true; p.pos = turn(p.pos,key,n); mark(p);
      }
      if ((c.mode === 1 && key === 'Space') || key === 'Enter' || key === 'KeyF') {
        p.key = true; pick(p,p.pos); mark(p);
      }
    };
    let last = 0;
    c.update = () => {
      if (Math.floor(c.time) !== last) { last = Math.floor(c.time); status(); }
      if (c.time+1e-8 >= 30) c.end(players[0].score,players[1]?.score || 0);
    };
    status();
  };

  const sailor = `<svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="#173354" stroke-width="5" stroke-linejoin="round">
    <path d="M18 81Q4 57 22 37Q21 12 50 18Q79 12 78 37Q97 57 82 81Q50 96 18 81Z" fill="#fffbe7"/>
    <path d="M24 36L15 17Q51 -3 85 17L76 36Z" fill="#fff"/>
    <path d="M20 32Q50 22 80 32L74 42Q50 33 26 42Z" fill="#2374e7"/>
    <circle cx="35" cy="55" r="4.5" fill="#173354" stroke="none"/><circle cx="65" cy="55" r="4.5" fill="#173354" stroke="none"/>
    <path d="M34 65Q50 54 66 65Q50 88 34 65Z" fill="#ffae24" stroke="#9d532a" stroke-width="3.2"/>
  </svg>`;
  R.games.dock = c => {
    const el = panel(c,'puzzle-frame dock'), history = [];
    let state = R.dock(c.level);
    const {cols,rows,targets,walls} = state;
    const width = 10*cols/rows;
    fit(c,el,width+5.13,10,[width,15.1]);
    el.innerHTML = '<div class="warehouse"></div><div class="puzzle-pad dock-pad"><div class="dock-dpad"></div><div class="dock-actions"></div></div>';
    const [grid,pad] = el.children;
    grid.style.width = width+'em';
    grid.style.setProperty('--cols',cols);
    grid.style.setProperty('--rows',rows);
    const cells = [];
    for (let i = 0; i < rows*cols; i++) {
      const block = document.createElement('div');
      block.className = walls.includes(i) ? 'dock-wall' : 'dock-floor';
      block.dataset.cell = i;
      if (targets.includes(i)) block.classList.add('dock-goal');
      cells.push(block); grid.appendChild(block);
    }
    function paint() {
      let placed = 0;
      cells.forEach((cell,i) => {
        const crate = state.crates.includes(i), player = i === state.player;
        if (crate && targets.includes(i)) placed++;
        if (cell.classList.contains('player') !== player) {
          cell.classList.toggle('player',player); cell.innerHTML = player ? sailor : '';
        }
        cell.classList.toggle('crate',crate);
      });
      c.hud(R.points(c.meta,history.length),t(`归位 ${placed} / ${targets.length}`,`${placed} / ${targets.length} docked`));
      undo.disabled = !history.length; reset.disabled = !history.length;
    }
    function move(dir) {
      const result = R.dockMove(state,dir);
      if (!result) return false;
      history.push(state);
      c.tone(result.crates === state.crates ? 'tap' : 'bounce');
      state = result; paint();
      if (R.dockDone(state)) c.end(history.length);
      return true;
    }
    const undo = addButton(pad.lastElementChild,'dock-action',t('撤销','Undo'),t('撤销','Undo'));
    const reset = addButton(pad.lastElementChild,'dock-action',t('重置','Reset'),t('重置','Reset'));
    function back() { if (history.length) { state = history.pop(); paint(); } }
    function startOver() { state = R.dock(c.level); history.length = 0; paint(); }
    c.tap(undo,back); c.tap(reset,startOver);
    for (let d = 0; d < 4; d++) {
      const button = addButton(pad.firstElementChild,'dock-arrow',t(['上','右','下','左'],['Up','Right','Down','Left'])[d],'');
      button.innerHTML = R.icon('next',26);
      button.firstElementChild.style.transform = `rotate(${90*(d-1)}deg)`;
      c.tap(button,() => move(d));
    }
    c.drag(grid,(p,e,held) => held.size ? false : {...p,cell:Number(e.target.closest('[data-cell]')?.dataset.cell)},
      null,(start,cancel,e) => {
        if (cancel) return;
        const dx = e.clientX-start.x, dy = e.clientY-start.y;
        const min = Math.min(34,grid.clientWidth/cols*.43);
        if (Math.max(Math.abs(dx),Math.abs(dy)) >= min) {
          move(Math.abs(dx)>Math.abs(dy) ? dx>0 ? 1 : 3 : dy>0 ? 2 : 0);
        } else {
          const dir = [0,1,2,3].find(d => nextCell(state.player,d,cols,rows) === start.cell);
          if (dir !== undefined) move(dir);
        }
      });
    c.keydown = key => {
      if (arrows.includes(key)) move(arrows.indexOf(key));
      if (wasd.includes(key)) move(wasd.indexOf(key));
      if (key === 'KeyZ' || key === 'Backspace') back();
      if (key === 'KeyR') startOver();
    };
    paint();
  };

  R.games.echo = c => {
    const el = panel(c,'echo');
    fit(c,el,13.5,10,[10,11.6]);
    const prompt = document.createElement('div'), keys = document.createElement('div');
    prompt.className = 'echo-prompt'; prompt.setAttribute('aria-live','polite');
    keys.className = 'echo-keys'; el.append(prompt,keys);
    const symbols = ['●','▲','◆','★'], buttons = [], pattern = [];
    const interval = [.84,.63,.47][c.level];
    let listening = true, index = 0, points = 0;
    function promptText() {
      prompt.textContent = listening ? t('看一看，记住顺序','Watch and remember') :
        t(`轮到你  ·  ${index} / ${pattern.length}`,`Your turn  ·  ${index} / ${pattern.length}`);
      el.classList.toggle('waiting',listening);
      c.score(points,t(`第 ${Math.max(1,pattern.length)} / 15 轮`,`Round ${Math.max(1,pattern.length)} / 15`));
    }
    function light(i,duration) {
      const b = buttons[i], serial = (Number(b.dataset.serial)||0)+1;
      b.dataset.serial = serial;
      b.classList.add('lit'); c.tone('note'+i);
      c.later(duration,() => {
        if (Number(b.dataset.serial) === serial) b.classList.remove('lit');
      });
    }
    function play(i) {
      if (i === pattern.length) {
        listening = false; index = 0; promptText(); return;
      }
      light(pattern[i],interval*.69); c.later(interval,() => play(i+1));
    }
    function round() {
      pattern.push(rand(4)); promptText(); c.later(.57,() => play(0));
    }
    function pick(i) {
      if (listening) return;
      if (pattern[index] !== i) {
        listening = true;
        buttons[i].classList.add('miss'); buttons[pattern[index]].classList.add('lit');
        prompt.textContent = t(`这一拍是 ${symbols[pattern[index]]}`,`Next was ${symbols[pattern[index]]}`);
        c.tone('bad'); c.later(.92,() => c.end(points)); return;
      }
      light(i,.19); index++; promptText();
      if (index === pattern.length) {
        listening = true; points += 10; promptText();
        prompt.textContent = t('答对了！ +10','Correct! +10');
        c.later(.69,() => { if (pattern.length === 15) c.end(points); else round(); });
      }
    }
    for (let i = 0; i < 4; i++) {
      const label = t(['圆形','三角形','菱形','星星'],['Circle','Triangle','Diamond','Star'])[i];
      const b = addButton(keys,'echo-key',i+1+' '+label,'');
      b.innerHTML = `<span>${symbols[i]}</span><b>${i+1}</b>`;
      c.tap(b,() => pick(i)); buttons.push(b);
    }
    c.keydown = key => { if (digit(key)>=1 && digit(key)<=4) pick(digit(key)-1); };
    round();
  };

})(window.Island);
