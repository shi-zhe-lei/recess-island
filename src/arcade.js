(function (R) {
  'use strict';
  const { clamp, rand, t } = R;
  const pi = Math.PI, tau = pi * 2;
  const height = 560;
  function rect(g, x, y, w, h, r, color, stroke, border = 0) {
    const k = Math.min(r, w * .5, h * .5);
    g.beginPath();
    g.moveTo(x + k, y);
    g.arcTo(x + w, y, x + w, y + h, k);
    g.arcTo(x + w, y + h, x, y + h, k);
    g.arcTo(x, y + h, x, y, k);
    g.arcTo(x, y, x + w, y, k);
    g.closePath();
    if (color) { g.fillStyle = color; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = border; g.stroke(); }
  }
  function oval(g, x, y, rx, ry, color, stroke, border = 0) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, tau);
    if (color) { g.fillStyle = color; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = border; g.stroke(); }
  }
  function dot(g, x, y, r, color, stroke, border) {
    oval(g, x, y, r, r, color, stroke, border);
  }
  function line(g, x, y, xx, yy, color, w) {
    g.beginPath(); g.moveTo(x, y); g.lineTo(xx, yy);
    g.lineWidth = w; g.strokeStyle = color; g.stroke();
  }
  function poly(g, points, color, stroke, border = 0) {
    g.beginPath(); g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.closePath();
    if (color) { g.fillStyle = color; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = border; g.stroke(); }
  }
  function star(g, x, y, outer, inner, n, color, stroke, w) {
    const p = [];
    for (let i = 0; i < n * 2; i++) {
      const angle = pi * i / n - pi * .5, r = i % 2 ? inner : outer;
      p.push(x + r * Math.cos(angle), y + r * Math.sin(angle));
    }
    poly(g, p, color, stroke, w);
  }
  function gradient(g, y, bottom, top, base) {
    const color = g.createLinearGradient(0, y, 0, bottom);
    color.addColorStop(0, top); color.addColorStop(1, base);
    return color;
  }
  function text(g, value, x, y, size, fill = '#fff') {
    g.font = `800 ${size}px "Segoe UI", "Microsoft YaHei", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fill;
    g.fillText(value, x, y);
  }
  function setup(c, width) {
    const { g, canvas } = c.surface(width, height);
    const bits = [];
    let serial = 0;
    function start(a, b) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.fillStyle = gradient(g, 0, height, a, b); g.fillRect(0, 0, width, height);
    }
    // Decorative particles don't advance the sequence used for gameplay.
    function burst(x, y, palette, count = 12) {
      for (let i = 0; i < count * c.effects() / 2 && bits.length < 170; i++) {
        const k = ++serial, angle = k * 2.39996;
        const speed = 80 + (k * 71) % 230;
        bits.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 45,
          age: 0, life: .28 + (k % 11) * .028, size: 3 + k % 5, color: palette[k % palette.length] });
      }
    }
    function tick(dt) {
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.age += dt;
        if (b.age >= b.life) { bits.splice(i, 1); continue; }
        b.x += b.vx * dt; b.y += b.vy * dt; b.vy += dt * 480;
      }
    }
    function finish() {
      for (const b of bits) {
        g.globalAlpha = 1 - b.age / b.life;
        dot(g, b.x, b.y, b.size, b.color);
      }
      g.globalAlpha = 1;
    }
    function badge(value, x, y, w = 220) {
      rect(g, x - w / 2, y - 28, w, 56, 22, '#122748d9', '#ffffff50', 2);
      text(g, value, x, y, 26);
    }
    c.continuous = true;
    return { g, canvas, start, burst, tick, finish, badge };
  }
  function drive(c, player, axis, count) {
    const dir = axis === 'x' ? ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'] : ['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'];
    const left = (player === 0 && c.keys(dir[0])) || ((player || count === 1) && c.keys(dir[2]));
    const right = (player === 0 && c.keys(dir[1])) || ((player || count === 1) && c.keys(dir[3]));
    return Number(Boolean(right)) - Number(Boolean(left));
  }
  function steer(c, canvas, targets, lane) {
    const set = (p, i) => { targets[i].target = clamp(p.x - lane * i, 0, lane); };
    c.drag(canvas, (p, e, held) => {
      const i = clamp(Math.floor(p.x / lane), 0, targets.length - 1);
      if (Array.from(held.values()).includes(i)) return false;
      set(p, i); return i;
    }, set, i => { targets[i].target = null; });
  }
  function slide(c, obj, i, count, bound, half, speed, dt) {
    const control = drive(c, i, 'x', count);
    const movement = obj.target === null ? control * speed * dt :
      clamp(obj.target - obj.x, -speed * 1.7 * dt, speed * 1.7 * dt);
    obj.x = clamp(obj.x + movement, half, bound - half);
  }
  function clouds(g, w, phase) {
    const shade = R.dark ? '#c2d7ff24' : '#ffffffa6';
    for (let i = 0; i < 6; i++) {
      const x = (i * 243 + phase * (7 + i * 3)) % (w + 300) - 140;
      const y = 57 + (i * 139) % 199;
      g.beginPath();
      g.moveTo(x - 95, y); g.quadraticCurveTo(x - 85, y - 45, x - 40, y - 28);
      g.bezierCurveTo(x - 34, y - 85, x + 40, y - 79, x + 49, y - 27);
      g.quadraticCurveTo(x + 87, y - 31, x + 97, y);
      g.closePath(); g.fillStyle = shade; g.fill();
    }
  }

  R.games.hockey = c => {
    const width = 1040, center = width / 2, middle = height / 2;
    const kit = setup(c, width), { g, canvas, start, burst, finish, tick, badge } = kit;
    const radius = 23, padR = 44, rim = 15, gap = 116;
    const pads = [0, 1].map(i => ({ x: i ? 881 : 159, y: middle, tx: null, ty: null, vx: 0, vy: 0 }));
    const ball = { x: center, y: middle, vx: 0, vy: 0 };
    const maxSpeed = 1110, score = [0, 0], trail = [];
    let serveAt = .68, aim = 1, callout = '', lastHit = 0, trailTime = 0, lastContact = 0;
    const blue = ['#a6eaff', '#36b5ff', '#2462d7', '#143f80'];
    const red = ['#ffd9a7', '#ff8d6b', '#f44c4a', '#882d42'];
    function target(p, i) { pads[i].tx = p.x; pads[i].ty = p.y; }
    c.drag(canvas, (p, e, held) => {
      const i = p.x < center ? 0 : 1;
      if (i >= c.mode || Array.from(held.values()).includes(i)) return false;
      target(p, i); return i;
    }, target, i => { pads[i].tx = null; pads[i].ty = null; });
    function move(pad, i, dt) {
      let { tx, ty } = pad, limit = 1710;
      if (i === 1 && c.mode === 1) {
        const error = [66, 34, 13][c.level];
        const forward = ball.x > center - 40;
        const forecast = ball.y + (ball.vx > 0 ? ball.vy * [.035, .09, .14][c.level] : 0);
        const defend = clamp(forecast, 72, height - 72);
        tx = forward ? clamp(ball.x + (ball.vx < 0 ? -20 : 50), center + 60, 921) : 866;
        ty = (forward ? defend : middle * .64 + ball.y * .36) + Math.sin(c.time * 4.6) * error;
        if (forward && Math.abs(ball.y - pad.y) < 74 && ball.x < pad.x) tx = ball.x - 38;
        limit = [320, 469, 618][c.level];
      } else if (tx === null) {
        const speed = 688;
        tx = pad.x + drive(c, i, 'x', c.mode) * speed * dt;
        ty = pad.y + drive(c, i, 'y', c.mode) * speed * dt;
        limit = speed;
      }
      const dx = tx - pad.x, dy = ty - pad.y;
      const factor = Math.min(1, limit * dt / Math.max(.001, Math.hypot(dx, dy)));
      const inset = padR + rim;
      const nx = clamp(pad.x + dx * factor, i ? center + padR : inset, i ? width - inset : center - padR);
      const ny = clamp(pad.y + dy * factor, inset, height - inset);
      pad.vx = (nx - pad.x) / dt; pad.vy = (ny - pad.y) / dt;
      pad.x = nx; pad.y = ny;
    }
    function bounce(x, y, vx, vy, radiusOther) {
      const dx = ball.x - x, dy = ball.y - y, d = Math.hypot(dx, dy);
      if (d >= radius + radiusOther || d < .001) return;
      const nx = dx / d, ny = dy / d;
      ball.x = x + (radius + radiusOther + .1) * nx;
      ball.y = y + (radius + radiusOther + .1) * ny;
      const relative = (ball.vx - vx) * nx + (ball.vy - vy) * ny;
      if (relative >= 0) return;
      ball.vx -= relative * nx * 1.91;
      ball.vy -= relative * ny * 1.91;
      const speed = Math.hypot(ball.vx, ball.vy) || 1;
      const scale = clamp(speed, 330, maxSpeed) / speed;
      ball.vx *= scale; ball.vy *= scale;
      if (c.time - lastHit > .07) {
        c.tone('bounce');
        burst(ball.x - radius * nx, ball.y - radius * ny, ['#fff', '#ffe370', '#9fffff'], 9);
        lastHit = c.time;
      }
      lastContact = c.time;
    }
    function status() { c.score(score[0], t('先得 5 分', 'First to 5'), score[1]); }
    function goal(i) {
      score[i]++; status();
      if (score[i] === 5) { c.end(score[0], score[1]); return; }
      c.tone('good');
      burst(ball.x, ball.y, ['#ffca48', '#fff', '#60d9fc'], 40);
      callout = c.side(i) + t('得分！', ' scores!');
      aim = i ? -1 : 1;
      serveAt = c.time + 1.22;
      Object.assign(ball, { x: center, y: middle, vx: 0, vy: 0 });
      pads.forEach((pad, i) => { pad.x = i ? 881 : 159; pad.y = middle; });
      trail.length = 0;
    }
    c.update = dt => {
      tick(dt);
      pads.forEach((p, i) => move(p, i, dt));
      if (serveAt) {
        if (c.time < serveAt) return;
        ball.vx = aim * 385;
        ball.vy = (rand(2) ? 1 : -1) * (90 + rand(128));
        serveAt = 0; lastContact = c.time;
      }
      const b = ball;
      b.x += b.vx * dt; b.y += b.vy * dt;
      for (const p of pads) bounce(p.x, p.y, p.vx, p.vy, padR);
      const edge = rim + radius;
      if (b.y < edge || b.y > height - edge) {
        b.vy = Math.abs(b.vy) * (b.y < edge ? 1 : -1);
        b.y = clamp(b.y, edge, height - edge);
      }
      if (Math.abs(b.y - middle) >= gap) {
        if (b.x < edge || b.x > width - edge) {
          b.vx = Math.abs(b.vx) * (b.x < edge ? 1 : -1);
          b.x = clamp(b.x, edge, width - edge);
        }
      } else {
        for (const x of [rim, width - rim]) {
          bounce(x, middle - gap, 0, 0, 8);
          bounce(x, middle + gap, 0, 0, 8);
        }
        if (b.x < 0 || b.x > width) { goal(b.x < 0 ? 1 : 0); return; }
      }
      if (c.time - lastContact > 2.8 && Math.abs(b.vx) < 150) b.vx = (b.vx >= 0 ? 1 : -1) * 255;
      if (c.time > trailTime) {
        trailTime = c.time + .018;
        trail.unshift({ x: b.x, y: b.y });
        if (trail.length > 9) trail.pop();
      }
    };
    function paddle(pad, colors) {
      const { x, y } = pad;
      dot(g, x + 2, y + 8, padR, '#052f486b');
      dot(g, x, y + 3, padR, colors[2], colors[3], 4);
      dot(g, x, y - 2, padR - 2, colors[1], colors[3], 4);
      dot(g, x, y, padR - 10, null, colors[0], 3);
      dot(g, x, y - 2, 23, colors[2], colors[3], 3);
      dot(g, x, y - 7, 21, gradient(g, y - 26, y + 9, colors[0], colors[1]), colors[3], 3);
    }
    c.draw = () => {
      start(R.dark ? '#16445c' : '#18c2bb', R.dark ? '#152f4c' : '#078eaa');
      g.fillStyle = '#ffffff0b';
      for (let i = -4; i < 14; i += 2) poly(g, [i * 84, 0, i * 84 + 84, 0, i * 84 + 320, height, i * 84 + 236, height], '#ffffff09');
      const ice = '#d7ffffab';
      line(g, center, rim, center, height - rim, ice, 4);
      dot(g, center, middle, 104, null, ice, 5);
      dot(g, center, middle, 84, null, '#dcfffee0', 2);
      dot(g, center, middle, 13, ice);
      for (const sign of [-1, 1]) {
        const x = sign < 0 ? rim : width - rim;
        dot(g, x, middle, 163, sign < 0 ? '#2061bf32' : '#f9575725', ice, 4);
        for (const cy of [128, height - 128]) dot(g, x - sign * 252, cy, 28, null, '#b7ffff73', 4);
        const color = sign < 0 ? '#72caff' : '#ff9982';
        line(g, x, middle - gap, x, middle + gap, color, 26);
        line(g, x, middle - gap, x, middle + gap, '#ffffffc9', 5);
      }
      rect(g, 6, 6, width - 12, height - 12, 33, null, '#163e59', 12);
      rect(g, rim, rim, width - rim * 2, height - rim * 2, 21, null, '#ceffff70', 3);
      for (const x of [rim, width - rim]) for (const y of [middle - gap, middle + gap]) dot(g, x, y, 10, '#ffffee', '#284964', 3);
      if (c.effects()) {
        for (let i = trail.length - 1; i >= 0; i--) {
          const q = trail[i];
          dot(g, q.x, q.y, 21 - i * 1.8, '#f3ffff3d');
        }
      }
      paddle(pads[0], blue); paddle(pads[1], red);
      const { x, y } = ball;
      dot(g, x, y + 4, radius, '#142840');
      dot(g, x, y - 2, radius, '#303e60', '#12223d', 4);
      dot(g, x, y - 2, 15, '#243558', '#627b9f', 3);
      finish();
      if (serveAt && callout) badge(callout, center, 111, 280);
    };
    status();
  };

  R.games.orbit = c => {
    const w = 970, kit = setup(c, w);
    const { g, canvas, start, burst, tick, finish, badge } = kit;
    const ship = { x: w / 2, y: height - 74, target: null, lean: 0 };
    const sky = Array.from({ length: 135 }, (_, i) => ({ x: (i * 137.1 + i * i * 17.9) % w, y: (i * 71 + i * i * 3.7) % height, size: 1 + i % 3 }));
    const rocks = [];
    let hearts = 3, stars = 0, last = -1, next = .15, immune = 0, missed = 0;
    const score = () => Math.floor(c.time) + stars * 10;
    function status() {
      last = score();
      c.hud(R.points(c.meta, last), '★ ' + stars, '♥ '.repeat(hearts).trim() || '0');
    }
    steer(c, canvas, [ship], w);
    function fall() {
      const level = c.level;
      const ramp = Math.min(1, c.time / 100);
      const n = 1 + (rand(10) < level * 2 + ramp * 3 ? 1 : 0);
      const lanes = R.shuffled([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      // Keep an open lane around a freshly spawned collectible.
      if (missed > 2 || rand(3) === 0) {
        const x = clamp(ship.x + rand(561) - 280, 42, w - 42);
        rocks.push({ x, y: -32, r: 23, v: 173 + level * 36 + ramp * 100, star: true });
        missed = 0;
        for (let i = lanes.length - 1; i >= 0; i--) if (Math.abs(x - (lanes[i] + .5) * w / 10) < 98) lanes.splice(i, 1);
      } else missed++;
      for (let i = 0; i < n; i++) {
        const x = (lanes[i] + .5) * w / 10;
        rocks.push({ x, y: -48, r: 24 + rand(15), v: 175 + level * 52 + rand(76) + ramp * 128, spin: rand(10) * .1 + .4 });
      }
      next = c.time + [.56, .46, .38][level] - ramp * .125;
    }
    c.update = dt => {
      tick(dt);
      const old = ship.x;
      slide(c, ship, 0, 1, w, 29, 590, dt);
      ship.lean += ((ship.x - old) * .035 - ship.lean) * .13;
      if (c.time >= next) fall();
      for (let i = rocks.length - 1; i >= 0; i--) {
        const rock = rocks[i]; rock.y += rock.v * dt;
        if (rock.y > height + rock.r) { rocks.splice(i, 1); continue; }
        if (Math.hypot(rock.x - ship.x, rock.y - ship.y) > rock.r + 23) continue;
        if (rock.star) {
          stars++; burst(rock.x, rock.y, ['#fffdb8', '#ffd645', '#ff8d36'], 18); c.tone('good');
        } else if (c.time >= immune) {
          hearts--; immune = c.time + 1.35;
          burst(ship.x, ship.y, ['#ffb951', '#ff6d79', '#ffc6b0'], 24);
          c.tone('bad');
          if (!hearts) { status(); c.end(score()); return; }
        }
        rocks.splice(i, 1);
      }
      if (last !== score()) status();
    };
    function rocket() {
      g.save(); g.translate(ship.x, ship.y);
      if (c.effects()) g.rotate(ship.lean);
      const flame = c.effects() ? Math.sin(c.time * 36) * 6 : 0;
      if (c.time < immune) dot(g, 0, 0, 52, '#85e9ff40', '#66eeff', 4);
      poly(g, [-17, 22, 0, 65 + flame, 17, 22], '#ff763d');
      poly(g, [-11, 27, 0, 52 + flame, 11, 27], '#fff28b');
      poly(g, [-13, -13, -35, 16, -35, 33, -12, 21, 12, 21, 35, 33, 35, 16, 13, -13], '#ff514e', '#291f50', 3);
      rect(g, -17, 16, 34, 17, 5, '#4f89d7', '#241f56', 3);
      g.beginPath(); g.moveTo(-18, 24); g.quadraticCurveTo(-27, -15, 0, -49);
      g.quadraticCurveTo(27, -15, 18, 24); g.closePath();
      g.fillStyle = '#fff9dc'; g.fill(); g.strokeStyle = '#2b2151'; g.lineWidth = 4; g.stroke();
      poly(g, [-14, -26, 0, -48, 14, -26], '#ff6259', '#2b2151', 2);
      dot(g, 0, -6, 13, '#40caff', '#173863', 4);
      dot(g, -3, -10, 4, '#d9faff');
      g.restore();
    }
    c.draw = () => {
      start(R.dark ? '#0b1332' : '#191944', R.dark ? '#2e235e' : '#48419b');
      const speed = c.effects() ? c.time : 0;
      for (let i = 0; i < (c.effects() === 2 ? 135 : 70); i++) {
        const s = sky[i], y = (s.y + speed * s.size * 19) % height;
        line(g, s.x, y, s.x, y + s.size * 1.4, i % 4 ? '#b1beff93' : '#fffde4', s.size);
      }
      g.save(); g.translate(834, 78); g.rotate(-.36);
      oval(g, 0, 0, 108, 19, null, '#ffbc9566', 10);
      dot(g, 0, 0, 64, gradient(g, -65, 64, '#ed957c', '#944e93'));
      g.beginPath(); g.ellipse(0, 0, 108, 19, 0, 0, pi);
      g.strokeStyle = '#ffc27ebb'; g.lineWidth = 10; g.stroke();
      g.restore();
      dot(g, 5, 383, 132, '#5a68cd5e');
      dot(g, 57, 315, 20, '#4448ae66');
      dot(g, 83, 376, 32, '#4448ae66');
      for (const r of rocks) {
        g.save(); g.translate(r.x, r.y);
        if (r.star) {
          if (c.effects()) g.rotate(Math.sin(c.time * 5) * .14);
          dot(g, 0, 0, 32, '#ffeb6540');
          star(g, 0, 0, 24, 13, 5, '#ffd432', '#fff4ad', 4);
        } else {
          if (c.effects()) g.rotate(c.time * r.spin);
          const p = r.r;
          poly(g, [-p, 0, -.71*p, -.74*p, .07*p, -p, .84*p, -.57*p, p, .16*p, .6*p, .81*p, -.17*p, p, -.84*p, .6*p], '#8f8aa7', '#443e6d', 4);
          dot(g, -.31*p, -.23*p, p * .32, '#5e5d7b');
          dot(g, .28*p, .38*p, p * .18, '#636283');
          line(g, -.53*p, -.66*p, .02*p, -.84*p, '#d7cdec', 4);
        }
        g.restore();
      }
      rocket(); finish();
      if (immune > c.time && hearts) badge(t('护盾生效', 'Shield on'), w / 2, 54);
    };
    status();
  };

  R.games.fruit = c => {
    const lane = c.mode === 1 ? 750 : 520, w = lane * c.mode;
    const { g, canvas, start, burst, tick, finish } = setup(c, w);
    const players = Array.from({ length: c.mode }, () => ({ x: lane / 2, target: null, items: [], points: 0, mark: '', until: 0 }));
    const half = lane * [.122, .108, .096][c.level];
    let next = .1, last = -1;
    function status() {
      last = Math.max(0, Math.ceil(45 - c.time));
      c.score(players[0].points, last + t(' 秒', ' s'), c.mode === 2 ? players[1].points : 0);
    }
    steer(c, canvas, players, lane);
    c.update = dt => {
      tick(dt);
      if (c.time >= next) {
        const x = 37 + rand(lane - 74);
        const v = 188 + c.level * 58 + rand(45) + c.time * 1.54;
        const kind = rand(6) < 1 + (c.level === 2 ? 1 : 0) ? -1 : rand(2);
        players.forEach(p => p.items.push({ x, y: -26, kind, v }));
        next = c.time + [.73, .6, .51][c.level];
      }
      players.forEach((p, i) => {
        slide(c, p, i, c.mode, lane, half, lane * 1.03, dt);
        for (let j = p.items.length - 1; j >= 0; j--) {
          const item = p.items[j];
          item.y += dt * item.v;
          if (item.y > height + 30) { p.items.splice(j, 1); continue; }
          if (item.y >= 451 && item.y <= 485 && Math.abs(p.x - item.x) < half + 9) {
            const safe = item.kind !== -1;
            p.points = Math.max(0, p.points + (safe ? 5 : -5));
            p.mark = safe ? '+5' : '−5'; p.until = c.time + .46;
            p.items.splice(j, 1);
            c.tone(safe ? 'good' : 'bad');
            burst(i * lane + item.x, item.y, safe ? ['#fff9bd', '#ffe061', '#ccff69'] : ['#bf4e52', '#49365f']);
            status();
          }
        }
      });
      if (last !== Math.ceil(45 - c.time)) status();
      if (c.time >= 45) c.end(players[0].points, c.mode === 2 ? players[1].points : 0);
    };
    function fruit(item) {
      g.save(); g.translate(item.x, item.y);
      if (item.kind === -1) {
        star(g, 0, 0, 30, 19, 10, '#433959', '#24213c', 3);
        line(g, -10, -4, -5, 0, '#ffefc2', 4);
        line(g, 10, -4, 5, 0, '#ffefc2', 4);
        line(g, -4, 8, 4, 8, '#ffefc2', 3);
      } else {
        if (c.effects()) g.rotate(.18 * Math.sin(item.y / 80));
        line(g, 0, -15, -4, -30, '#814525', 5);
        oval(g, 8, -24, 12, 6, '#61be3d', '#167145', 3);
        dot(g, 0, 0, 22, item.kind ? '#ff5950' : '#ffb520', item.kind ? '#973441' : '#ae5618', 3);
        oval(g, -10, -8, 5, 7, '#fff6b9');
      }
      g.restore();
    }
    function drawLane(p, i) {
      const blue = i === 0;
      g.save(); g.translate(i * lane, 0);
      g.beginPath(); g.rect(0, 0, lane, height); g.clip();
      const x = p.x;
      const bark = '#773e29';
      for (const j of [-1, 1]) {
        const at = j === 1 ? lane + 85 : -85;
        dot(g, at, 293, 150, R.dark ? '#1b6553' : '#67c86b');
        dot(g, at, 394, 176, R.dark ? '#105548' : '#32ac72');
      }
      oval(g, lane * .47, 618, lane * .95, 164, R.dark ? '#296757' : '#88d957');
      oval(g, lane * .57, 634, lane * .93, 117, R.dark ? '#1a5549' : '#45b86a');
      oval(g, x, 529, half + 4, 11, '#163e503c');
      poly(g, [x-half, 481, x+half, 481, x+half-14, 526, x-half+14, 526], '#f99c3b', bark, 4);
      for (let k = -2; k <= 2; k++) line(g, x + k * half * .3, 492, x + k * half * .26, 518, '#ffda64', 7);
      rect(g, x - half - 5, 470, half * 2 + 10, 23, 10, blue ? '#36a9ff' : '#ff6b67', blue ? '#18477d' : '#983748', 4);
      line(g, x - half + 9, 477, x + 8, 477, '#fffbdf', 4);
      p.items.forEach(fruit);
      if (p.until > c.time) {
        const y = 410 + (p.until - c.time) * 56;
        rect(g, x - 36, y - 20, 72, 40, 20, p.mark === '+5' ? '#046547' : '#9f3258');
        text(g, p.mark, x, y, 24);
      }
      g.restore();
    }
    c.draw = () => {
      start(R.dark ? '#192c56' : '#72d9fc', R.dark ? '#383f71' : '#fff9d3');
      dot(g, w * .74, 100, 56, R.dark ? '#ffebbf' : '#ffda60');
      clouds(g, w, c.effects() ? c.time : 0);
      players.forEach(drawLane);
      if (c.mode === 2) line(g, lane, 0, lane, height, '#ffffffbd', 7);
      finish();
    };
    status();
  };

  R.games.tower = c => {
    const width = 890, floorHeight = 43, topWidth = 272;
    const { g, canvas, start, tick, burst, finish, badge } = setup(c, width);
    const blocks = [{ x: (width - topWidth) / 2, w: topWidth, n: 0 }];
    const colors = [
      ['#22aac4', '#156884'], ['#fa9560', '#b85a46'], ['#ffcb4e', '#b97832'],
      ['#a589fb', '#514b9c'], ['#4fd3a4', '#158c76'], ['#ff7486', '#aa425a']
    ];
    let falling = [], active, view = 0, floor = 0, perfectUntil = 0;
    function newBlock() {
      const previous = blocks[blocks.length - 1];
      const speed = [230, 312, 405][c.level] + Math.min(floor * 11, 285);
      active = { n: floor + 1, x: floor % 2 ? width - previous.w : 0, w: previous.w, v: floor % 2 ? -speed : speed };
    }
    function drop() {
      if (!c.active()) return;
      const previous = blocks[blocks.length - 1];
      const delta = active.x - previous.x;
      const precise = Math.abs(delta) <= [13, 9, 6][c.level];
      const overlap = active.w - Math.abs(delta);
      if (overlap <= 0 && !precise) {
        c.end(floor); return;
      }
      if (precise) {
        const gain = Math.min(topWidth - previous.w, 16);
        active.x = clamp(previous.x - gain / 2, 0, width - previous.w - gain);
        active.w = previous.w + gain; perfectUntil = c.time + .69;
        burst(active.x + active.w / 2, atY(active.n), ['#ffcd4d', '#fff', '#b1ffe6'], 20);
        c.tone('good');
      } else {
        const left = delta < 0;
        if (c.effects()) falling.push({ x: left ? active.x : previous.x + previous.w, w: Math.abs(delta),
          y: atY(active.n), vy: 10, vx: left ? -100 : 100, angle: 0, n: active.n });
        active.x = Math.max(active.x, previous.x); active.w = overlap;
        c.tone('tap');
      }
      blocks.push(active); floor++;
      if (blocks.length > 14) blocks.shift();
      c.score(floor);
      newBlock();
    }
    function atY(n) { return 482 - n * floorHeight + view; }
    c.tap(canvas, drop);
    c.keydown = k => { if (k === 'Space' || k === 'Enter') drop(); };
    c.update = dt => {
      tick(dt);
      active.x += active.v * dt;
      if (active.x <= 0 || active.x + active.w >= width) {
        active.x = clamp(active.x, 0, width - active.w);
        active.v *= -1;
      }
      const target = Math.max(0, floor - 7) * floorHeight;
      view += (target - view) * (c.effects() ? .135 : 1);
      for (const f of falling) {
        f.vy += 980 * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.angle += dt * f.vx * .025;
      }
      falling = falling.filter(f => f.y < height + 180);
    };
    function block(x, y, w, n) {
      const [front, edge] = colors[n % colors.length];
      rect(g, x, y, w, floorHeight, 8, edge, '#193f64', 3);
      rect(g, x + 1.5, y + 1.5, Math.max(1, w - 3), floorHeight - 9, 6, front);
      if (w > 25) {
        line(g, x + 8, y + 7, x + w - 8, y + 7, '#ffffff70', 4);
        for (let k = 0; k < 3; k++) dot(g, x + w / 2 + (k - 1) * 7, y + 23, 2.1, '#183f644c');
      }
    }
    c.draw = () => {
      const night = R.dark;
      start(night ? '#1b2b5a' : '#6fcbff', night ? '#584e80' : '#f7f9db');
      dot(g, width - 142, 96, 52, night ? '#fff2be' : '#ffdd64');
      clouds(g, width, c.effects() ? c.time : 0);
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < 13; i++) {
          const k = 150 - j * 42 + Math.sin(i * 81.23 + j) * 62;
          const y = height - k + Math.min(120, view * .18);
          const x = i * 80 - j * 47;
          rect(g, x, y, 70, k + 4, 6, j ? (night ? '#222f51' : '#589bbf') : (night ? '#374266' : '#8cbfd5'));
          for (let r = 0; r < 3; r++) for (let m = 0; m < 3; m++) {
            rect(g, x + m * 18 + 10, y + r * 26 + 12, 11, 15, 2, night ? '#ffdb816e' : '#d2f5ff73');
          }
        }
      }
      if (view < 80) rect(g, width / 2 - 180, 524 + view, 360, 64, 15, '#244768', '#aadcec', 5);
      blocks.forEach(b => block(b.x, atY(b.n), b.w, b.n));
      const y = atY(active.n) - 25;
      block(active.x, y, active.w, active.n);
      for (const f of falling) {
        g.save(); g.translate(f.x + f.w / 2, f.y); g.rotate(f.angle);
        block(-f.w / 2, 0, f.w, f.n); g.restore();
      }
      finish();
      if (c.time < perfectUntil) badge(t('精准对齐！', 'Perfect!'), width / 2, 60);
    };
    c.score(0); newBlock();
  };

  R.games.prism = c => {
    const w = 960;
    const { g, canvas, start, tick, burst, finish, badge } = setup(c, w);
    const palette = [['#fb6587', '#b63562'], ['#ff9b52', '#bf513b'], ['#ffda55', '#cc8633'],
      ['#52dab1', '#168878'], ['#37ccef', '#1969bf'], ['#ad89fc', '#6742c9']];
    const paddle = { x: w / 2, target: null, w: [188, 155, 130][c.level], y: 508 };
    const b = { x: w / 2, y: 485, r: 12, vx: 0, vy: 0 };
    const tail = [];
    let bricks = [], points = 0, lives = 3, wave = 0, speed = 0, readyUntil = 0, tailAt = 0;
    let message = '';
    steer(c, canvas, [paddle], w);
    function status() { c.hud(R.points(c.meta, points), t(`第 ${wave} 关`, `Wave ${wave}`), '♥ '.repeat(lives).trim() || '0'); }
    function reset(label) {
      b.x = paddle.x; b.y = paddle.y - b.r - 3;
      b.vx = b.vy = 0; tail.length = 0;
      readyUntil = c.time + 1.16;
      message = label;
      status();
    }
    function nextWave() {
      wave++;
      bricks = [];
      speed = Math.min(675, [360, 424, 498][c.level] + 34 * (wave - 1));
      const cols = 11, rows = 4 + c.level, margin = 38, step = (w - margin * 2) / cols;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (wave % 3 === 2 && (x + y) % 4 === 1) continue;
          if (wave % 3 === 0 && (x - 5) ** 2 + y * y > 28) continue;
          bricks.push({ x: margin + x * step + 3, y: 41 + y * 36, w: step - 6, h: 30, color: (y + wave - 1) % 6 });
        }
      }
      reset(t(`第 ${wave} 关`, `Wave ${wave}`));
    }
    function strike(brick) {
      const x = clamp(b.x, brick.x, brick.x + brick.w);
      const y = clamp(b.y, brick.y, brick.y + brick.h);
      const dx = b.x - x, dy = b.y - y;
      if (dx * dx + dy * dy > b.r * b.r) return false;
      if (Math.abs(dx) > Math.abs(dy)) {
        b.x = x + Math.sign(dx) * b.r;
        b.vx = Math.abs(b.vx) * Math.sign(dx);
      } else {
        const side = Math.sign(dy) || -Math.sign(b.vy);
        b.y = y + side * b.r; b.vy = Math.abs(b.vy) * side;
      }
      return true;
    }
    c.update = dt => {
      tick(dt);
      slide(c, paddle, 0, 1, w, paddle.w / 2, 670, dt);
      if (readyUntil) {
        b.x = paddle.x;
        if (c.time < readyUntil) return;
        b.vx = speed * (paddle.x > w / 2 ? -.43 : .43);
        b.vy = -Math.sqrt(speed * speed - b.vx * b.vx);
        readyUntil = 0;
      }
      b.x += dt * b.vx; b.y += dt * b.vy;
      if (b.x <= b.r || b.x >= w - b.r) {
        b.vx = Math.abs(b.vx) * (b.x < b.r + 1 ? 1 : -1);
        b.x = clamp(b.x, b.r, w - b.r);
      }
      if (b.y <= b.r) { b.vy = Math.abs(b.vy); b.y = b.r; }
      if (b.vy > 0 && b.y + b.r >= paddle.y && b.y <= paddle.y + 7 &&
          Math.abs(b.x - paddle.x) <= paddle.w / 2 + b.r * .65) {
        const offset = clamp((b.x - paddle.x) / (paddle.w / 2), -1, 1);
        let angle = offset * 1.12;
        if (Math.abs(angle) < .12) angle = (b.vx > 0 ? 1 : -1) * .12;
        b.vx = Math.sin(angle) * speed;
        b.vy = -Math.cos(angle) * speed;
        b.y = paddle.y - b.r;
        c.tone('bounce'); burst(b.x, paddle.y, ['#e4fff9', '#6acdfb'], 7);
      }
      for (let i = bricks.length - 1; i >= 0; i--) {
        const k = bricks[i];
        if (!strike(k)) continue;
        burst(k.x + k.w / 2, k.y + k.h / 2, palette[k.color], 18);
        c.tone('tap'); points += 10; status();
        bricks.splice(i, 1);
        if (!bricks.length) { c.tone('good'); nextWave(); }
        break;
      }
      if (b.y > height + b.r) {
        lives--; status();
        if (lives <= 0) { c.end(points); return; }
        c.tone('bad');
        reset(t('再接一次！', 'Get ready!'));
      }
      if (c.time >= tailAt) {
        tail.unshift([b.x, b.y]);
        if (tail.length > 11) tail.pop();
        tailAt = c.time + .016;
      }
    };
    c.draw = () => {
      start(R.dark ? '#161836' : '#332667', R.dark ? '#101a32' : '#182c56');
      if (c.effects()) {
        for (let i = 0; i < 18; i++) line(g, i * 60, 0, i * 60, height, '#ffffff0a', 2);
        for (let i = 0; i < 10; i++) line(g, 0, i * 60, w, i * 60, '#ffffff0a', 2);
      }
      for (const k of bricks) {
        const [top, base] = palette[k.color];
        rect(g, k.x, k.y + 3, k.w, k.h, 7, base);
        rect(g, k.x, k.y, k.w, k.h - 2, 7, top);
        if (c.quality > 1) line(g, k.x + 8, k.y + 6, k.x + k.w - 8, k.y + 6, '#ffffff7a', 4);
      }
      const px = paddle.x - paddle.w / 2;
      rect(g, px, paddle.y, paddle.w, 25, 13, '#3794e3', '#9ceaf9', 3);
      line(g, px + 12, paddle.y + 6, px + paddle.w - 12, paddle.y + 6, '#f2fff9', 5);
      if (c.effects()) tail.forEach(([x, y], i) => dot(g, x, y, 11 - .75 * i, '#ffe97f39'));
      dot(g, b.x, b.y, b.r, '#fffacc', '#ffce58', 3);
      finish();
      if (readyUntil) badge(message, w / 2, 351);
    };
    nextWave();
  };
  function gull(g,x,y,phase,airborne,stun,red) {
    const ink = '#163955', scarf = red ? '#f24264' : '#186fe5';
    g.save(); g.translate(x,y);
    const stride = airborne ? 1 : stun ? 0 : Math.sin(phase);
    for (const k of [1,-1]) {
      const foot = k*(12+stride*12), lift = airborne ? 13 : Math.max(0,k*Math.cos(phase))*10;
      line(g,7*k,-29,foot,-8-lift,ink,9); line(g,7*k,-29,foot,-8-lift,'#ffb840',4.5);
      oval(g,foot+3,-5-lift,11,5,'#ff9a33',ink,3.4);
    }
    g.translate(0,-41-Math.abs(stride)*2.1);
    g.rotate(stun ? -.36 : airborne ? -.1 : .05);
    poly(g,[-23,-9,-53,-17,-44,-2,-50,4,-23,14],'#e7f5fb',ink,4);
    oval(g,-3,0,35,26,'#f7fcfd',ink,4.3);
    poly(g,[-6,-29,-44,-27,-62,-36,-57,-19,-36,-15,-10,-18],scarf,ink,3.7);
    g.save(); g.translate(-7,-4);
    g.rotate(airborne ? .72 : .22*stride);
    oval(g,-12,5,19,11,'#b7dcf0',ink,3.5);
    line(g,-26,2,-17,5,'#fff',3.2); g.restore();
    dot(g,10,-31,29,'#fffefa',ink,4);
    oval(g,5,-9,26,6,scarf,ink,3.4);
    poly(g,[34,-37,56,-29,34,-20],'#ffba29',ink,3.8);
    if (stun) {
      line(g,16,-39,26,-31,ink,4); line(g,16,-31,26,-39,ink,4);
      star(g,-20,-69,11,5,5,'#ffcd39',ink,2);
      star(g,17,-82,15,6,5,'#ffcd39',ink,2);
    } else {
      oval(g,21,-35,4.8,6.6,ink); dot(g,22,-38,1.8,'#fff');
    }
    oval(g,2,-26,7,4,'#ff9e84');
    oval(g,1,-55,26,11,scarf,ink,3.9);
    oval(g,20,-52,23,5,scarf,ink,3.3);
    line(g,-13,-56,-6,-59,'#fff6d3',3.5);
    g.restore();
  }
  R.games.dash = c => {
    const w = c.mode === 2 ? 637 : 1000, x = c.mode === 2 ? 131 : 209, y = 436;
    const {g,canvas,start,burst,tick,finish} = setup(c,w*c.mode);
    const speed = [277,344,415][c.level];
    const players = Array.from({length:c.mode},() => ({height:0,vy:0,next:0,stun:0,score:0,feedback:0,hit:false}));
    const hurdles = [];
    for (let d = speed*1.96; d < speed*41; d += speed*([1.64,1.35,1.09][c.level]+rand(72)/100)) {
      hurdles.push({d,h:52+rand(21)+c.level*4});
    }
    function jump(i) {
      const p = players[i];
      if (p && p.stun <= 0 && !p.height && !p.vy) { p.vy = 747; c.tone('tap'); }
    }
    c.drag(canvas,p => { jump(c.mode === 2 && p.x >= w ? 1 : 0); return false; });
    c.keydown = key => {
      if (c.mode === 1) { if (key === 'Space' || key === 'ArrowUp' || key === 'KeyF') jump(0); }
      else if (key === 'KeyF' || key === 'KeyJ') jump(key === 'KeyJ' ? 1 : 0);
    };
    function status() {
      c.score(players[0].score,Math.max(0,Math.ceil(40-c.time))+t(' 秒',' s'),players[1]?.score || 0);
    }
    let second = 0;
    c.update = dt => {
      tick(dt);
      if (Math.floor(c.time) !== second) { second = Math.floor(c.time); status(); }
      players.forEach((p,i) => {
        p.stun = Math.max(0,p.stun-dt); p.feedback = Math.max(0,p.feedback-dt);
        p.vy -= 1700*dt; p.height = Math.max(0,p.height+p.vy*dt);
        if (!p.height) p.vy = 0;
        const gate = hurdles[p.next];
        if (!gate) return;
        const diff = gate.d-c.time*speed;
        if (Math.abs(diff) <= 28 && p.height < gate.h-5) {
          p.stun = .49; p.next++; p.hit = true; p.feedback = .59;
          c.tone('bad');
        } else if (diff < -28) {
          p.score += 5; p.next++; p.hit = false; p.feedback = .62;
          c.tone('good'); status();
          burst(x+w*i,y-p.height-35,['#ffda3e','#fff4bf','#fff'],10);
        }
      });
      if (c.time+1e-8 >= 40) c.end(players[0].score,players[1]?.score || 0);
    };
    function landscape(d) {
      const night = R.dark, detail = c.effects();
      dot(g,w*.78,96,47,night ? '#fffbbb' : '#fff7b4');
      if (night) for (let k = 0; k < 28; k++) dot(g,k*79%w,27+k*k*173%173,k%3+1,'#fffdebd1');
      for (let i = 0; i < 4; i++) {
        const x = (i*439-(detail ? d*.054 : 0))%(w+327);
        const xx = x < -164 ? x+w+327 : x;
        const yy = 73+(i*57%128), white = night ? '#787db5' : '#fffff7';
        oval(g,xx,yy,75,16,white); dot(g,xx-32,yy-12,23,white); dot(g,xx+5,yy-22,29,white);
      }
      rect(g,0,278,w,113,0,night ? '#155385' : '#1fbcd2');
      rect(g,0,277,w,4,0,night ? '#70c7db' : '#e4fcf9');
      for (let k = 0; k < 28; k++) {
        const x = (k*311-(detail ? d*.15 : 0))%(w+100), yy = 293+(k*101)%76;
        line(g,x,yy,x+15+k%5*8,yy,night ? '#53aad3' : '#93eeee',3);
      }
      const island = w*.33;
      oval(g,island,284,107,13,night ? '#41668a' : '#f3c376');
      oval(g,island-22,275,63,17,night ? '#219798' : '#37be79');
      if (detail) {
        poly(g,[island,280,island+8,209,island+30,209,island+38,280],night ? '#aeb4d0' : '#fff4da');
        rect(g,island+6,225,25,16,0,'#ef5753');
        rect(g,island+4,204,31,10,1,'#174b65');
        rect(g,island+9,187,21,18,0,'#ffcf4e');
        poly(g,[island+1,189,island+19,174,island+38,189],'#f25445');
      }
      for (let k = 0; k < 4; k++) {
        const x = (k*402+137-(detail ? d*.28 : 0))%1608;
        const xx = x < -109 ? x+1608 : x;
        if (xx > w+102) continue;
        const yy = 211+(k%3)*29;
        line(g,xx-17,391,xx,yy,'#955146',19);
        for (let n = 0; n < 5; n++) {
          g.save(); g.translate(xx,yy); g.rotate(-.38+n*.94+pi);
          g.beginPath(); g.moveTo(0,0);
          g.quadraticCurveTo(51,-50,98,13); g.quadraticCurveTo(56,-6,0,8);
          g.fillStyle = night ? '#147370' : (n%2 ? '#21a979' : '#50c757'); g.fill(); g.restore();
        }
        dot(g,xx-4,yy+8,10,'#9a5939'); dot(g,xx+11,yy+4,9,'#bf7c38');
      }
      rect(g,0,374,w,190,0,night ? '#9f7056' : '#ffce7c');
      rect(g,0,385,w,119,0,night ? '#b28161' : '#ffd891');
      for (let i = 0; i < 2; i++) {
        const yy = 399+i*84;
        line(g,0,yy,w,yy,night ? '#f1b483' : '#fffcdf',5);
        for (let x = -(d%121); x <= w; x+=121) line(g,x,yy+14,x+25,yy+14,night ? '#9b665d' : '#f8b564',5);
      }
    }
    c.draw = () => {
      start(R.dark?'#222054':'#4cb8f4',R.dark?'#97648e':'#c5ffef');
      const distance = c.time*speed;
      players.forEach((p,i) => {
        g.save(); g.translate(i*w,0); g.beginPath(); g.rect(0,0,w,560); g.clip();
        landscape(distance);
        for (let k = Math.max(0,p.next-1); k < hurdles.length; k++) {
          const a = hurdles[k], xx = x+a.d-distance;
          if (xx > w+92) break;
          g.save(); g.translate(xx,y);
          if (k === p.next-1 && p.hit) g.rotate(clamp((x-xx+28)/64,0,1)*pi*.49);
          rect(g,-24,0,48,9,4,'#233953');
          rect(g,-7,-a.h,14,a.h,2,'#fffbe8','#233953',4);
          rect(g,-21,-a.h-3,42,25,5,'#ff523d','#233953',4);
          poly(g,[-18,-a.h+1,0,-a.h+1,14,-a.h+18,-4,-a.h+18],'#fff2c9');
          g.restore();
        }
        const stride = p.stun ? 0 : distance*.079;
        const light = p.height/162;
        oval(g,x,y+4,49-light*19,10-light*5,'#88452b4a');
        gull(g,x,y-p.height,stride,p.height>0,p.stun,i===1);
        if (c.mode === 2) {
          rect(g,18,19,134,48,16,i ? '#ad204c' : '#125abe');
          text(g,c.side(i)+'  '+(i?'J':'F'),85,44,24);
        }
        if (p.feedback) {
          const yy = y-155-p.height*.71;
          rect(g,x-41,yy-25,82,46,16,p.hit ? '#9f2742' : '#087264');
          text(g,p.hit?'×':'+5',x,yy,28);
        }
        g.restore();
      });
      if (c.mode === 2) line(g,w,0,w,560,'#183550',8);
      finish();
    };
    status();
  };

})(window.Island);
