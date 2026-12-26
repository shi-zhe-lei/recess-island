(function (R) {
  'use strict';
  const { clamp, t, rand, scenery: art } = R;
  const { PI, sin, cos } = Math;
  const input = (c, left, right) => Number(c.keys(...right)) - Number(c.keys(...left));
  function roadster(s, color, spin) {
    const navy = 0x202940;
    s.box(0,.38,0,1.89,.41,3.42,navy);
    s.box(0,.76,0,2.04,.56,3.65,color);
    s.box(0,.74,1.85,1.93,.31,.22,0xff7048);
    s.box(0,1.14,.17,1.69,.54,1.79,0x183858);
    s.quad([-.88,1.03,-1.26],[.88,1.03,-1.26],[.8,1.49,-.71],[-.8,1.49,-.71],0x274662);
    s.quad([-.86,1.03,1.42],[.86,1.03,1.42],[.8,1.48,.8],[-.8,1.48,.8],0x4483a3);
    s.box(0,1.47,.03,1.73,.14,1.62,color);
    s.box(0,.54,-1.86,1.96,.28,.17,navy);
    s.box(0,.68,-1.965,.51,.17,.045,0xffde72);
    s.box(0,1.3,-1.58,2.25,.105,.32,navy);
    for (const side of [-1,1]) {
      const k = side * .71;
      s.box(k,.81,-1.86,.52,.22,.08,0x911e41);
      s.box(k,.85,-1.916,.41,.09,.035,0xffb16f,1.2);
      s.box(k,1.14,-1.58,.07,.29,.15,navy);
      s.box(.89*side,1.23,-.26,.08,.56,.1,color);
      s.box(1.04*side,1.11,.55,.28,.16,.23,color);
      s.box(1.03*side,.6,.05,.15,.18,1.61,0xffbf40);
      s.box(.22*side,1.55,.03,.18,.014,1.63,0xfff2ce,1);
      s.box(.22*side,1.048,-1.54,.18,.022,.55,0xfff2ce,1);
      for (const z of [-1.12,1.18]) {
        s.push(1.01*side,.395,z,0,spin,PI/2);
        s.cyl(0,0,0,.39,.39,.29,0x172236,10);
        s.cyl(0,-side*.156,0,.22,.22,.05,0xaebfcb,9);
        s.pop();
      }
    }
  }
  function barrier(s, truck) {
    if (truck) {
      s.box(0,.51,0,2.06,.87,3.99,0x222b42);
      s.box(0,1.19,1.24,2.18,1.58,1.63,0xffbd3d);
      s.box(0,1.64,1.39,2.2,.51,1.01,0x254761);
      s.box(0,1.65,-.88,2.27,2.12,2.82,0x3879cb);
      for (const side of [-1,1]) {
        s.box(side*.53,1.72,-2.32,.99,1.77,.07,0x6ea7ed);
        s.box(side*.76,.63,-2.36,.36,.18,.06,0xff5a44);
      }
      s.box(0,1.21,-2.37,2.15,.18,.06,0xffe6a0);
    } else {
      for (const x of [-.85,.85]) {
        s.box(x,.51,0,.24,1.02,.33,0x40516a);
        s.box(x,.11,0,.51,.22,.91,0x1b304b);
        s.cyl(x,1.42,0,.13,.12,.23,0xffbd27,8,1.24);
      }
      s.box(0,.91,0,2.35,.8,.27,0xff682d);
      for (let i = -1; i <= 1; i++) {
        const x = i*.7;
        s.quad([x-.31,.54,-.141],[x+.02,.54,-.141],[x+.34,1.28,-.141],[x,1.28,-.141],0xfff6cc);
      }
    }
  }
  R.games.coast = c => {
    const s = R.scene(c);
    const lane = 3.3, hazards = [], duration = 50;
    let target = 0, x = 0, lives = 3, coins = 0, distance = 0, speed = 0, next = 28, batch = 0;
    let last = '', flash = 0, notice = 0, cooldown = 0, roll = 0;
    const score = () => Math.min(duration, Math.floor(c.time + 1e-6)) * 5 + coins * 20;
    const path = z => 4.6 * sin(z / 32) + 3.2 * sin(z / 57 + 1);
    const center = z => path(distance + z) - path(distance);
    const turn = z => Math.atan((center(z + 1) - center(z - 1)) * .5);
    function status() {
      const clock = Math.max(0, Math.ceil(duration - c.time));
      const change = [score(), clock, lives].join(',');
      if (last === change) return;
      last = change;
      c.hud(R.points(c.meta, score()), clock + t(' 秒',' s'), '♥ '.repeat(lives).trim() || '0');
    }
    function waves() {
      while (next < distance + 94) {
        const safe = batch === 0 ? 0 : rand(3)-1;
        const blocked = [-1,0,1].filter(i => i !== safe);
        const count = batch > 1 && rand(10) < [2,5,7][c.level] ? 2 : 1;
        for (let i = 0; i < count; i++) {
          hazards.push({ x: blocked.splice(rand(blocked.length),1)[0] * lane, z: next, kind: rand(3) === 1 ? 2 : 1 });
        }
        hazards.push({ x: safe * lane, z: next, kind: 0 });
        next += 26 + rand(7); batch++;
      }
    }
    const steer = p => { target = clamp(Math.floor(p.x / (1000 / 3)) - 1, -1, 1); };
    c.drag(s.canvas, (p,e,active) => {
      if (active.size) return false;
      steer(p); return true;
    }, steer);
    c.keydown = key => {
      if (key === 'ArrowLeft' || key === 'KeyA') target = Math.max(-1,target-1);
      if (key === 'ArrowRight' || key === 'KeyD') target = Math.min(1,target+1);
    };
    c.update = dt => {
      speed = [16,20,24][c.level] + c.time * .135;
      distance += speed * dt;
      x += clamp(target*lane - x, -13.3*dt, 13.3*dt);
      roll += (clamp((target*lane - x)*.14,-.19,.19) - roll) * .17;
      waves();
      for (let i = hazards.length-1; i >= 0; i--) {
        const h = hazards[i], z = h.z - distance;
        if (z < -6) { hazards.splice(i,1); continue; }
        if (h.kind === 0 && z < 1.45 && z > -1.55 && Math.abs(x-h.x) < 1.39) {
          coins++; notice = c.time + .52; hazards.splice(i,1); c.tone('good');
        } else if (h.kind && c.time > cooldown && Math.abs(z) < (h.kind === 2 ? 3.43 : 1.68) && Math.abs(x-h.x) < 1.89) {
          lives--; flash = c.time + .32; cooldown = c.time + 1.42; hazards.splice(i,1); c.tone('bad');
        }
      }
      status();
      if (c.time + 1e-7 >= duration || !lives) c.end(score());
    };
    function stretch(z, end, offset, width, y, color) {
      const a = center(z) + offset, b = center(end) + offset, half = width / 2;
      s.quad([a-half,y,z],[a+half,y,z],[b+half,y,end],[b-half,y,end],color);
    }
    function road() {
      const first = Math.floor(distance/4) - 2;
      for (let i = first; i < first + 28; i++) {
        const z = i*4 - distance;
        stretch(z,z+4,0,10.2,0,R.dark ? 0x333b58 : 0x505874);
        stretch(z,z+4,-12,13.65,-.05,i%2 ? 0x67c76c : 0x73cd69);
        stretch(z,z+4,6.9,3.7,-.06,0xffdb8d);
        stretch(z,z+4,27,37,-.65,art.water());
        stretch(z,z+4,-31,25,-.66,art.water());
        for (const side of [-1,1]) {
          stretch(z,z+4,5.26*side,.39,.02,i%2 ? 0xff6352 : 0xfff6dd);
          stretch(z,z+4,4.87*side,.1,.024,0xfff8d1);
          stretch(z,z+2.22,1.65*side,.105,.025,0xf3f5f1);
        }
        s.cyl(center(z)+5.84,.34,z,.086,.086,.78,0xeef6f0,5);
        if (i%2 === 0) s.box(center(z)+5.84,.68,z,.26,.21,.24,0xe17737);
        if (i%3 === 0) {
          const lot = Math.round(i/3), px = center(z);
          if (lot%4 === 0) art.lighthouse(s,px-11,0,z,1.26);
          else art.palm(s,px-7.5,0,z,1.46,lot);
          if (lot%3 === 0) art.palm(s,px+7.52,0,z,1.17,lot*.7);
          if (lot%4 === 3) art.island(s,px+24,-.6,z,1.56,false);
          if (lot%4 === 1) art.boat(s,px+16.4,-.55,z,1.59,-.25);
          s.cyl(px-19,1.35,z,7.2,1.94,6+Math.abs(lot%4),0x2ea488,6);
          if (s.detail() > 1 && z < 60) {
            art.pine(s,px-10.13,-.02,z+4,1.2);
            s.box(px+11.5,-.63,z,3.65,.03,.15,0xa1ffff);
            s.box(px+14,-.63,z+.85,1.12,.03,.12,0xc7ffff);
          }
        }
      }
    }
    c.draw = () => {
      s.begin([x*.3,4.45,-7.5],[center(12)+x*.11,.18,10],51,art.sky(),art.haze(),29,99);
      road();
      for (let i = 0; i < 4; i++) art.cloud(s,(i - 1.58)*20,7 + (i%2)*4,52 + (i%3)*4,2.14);
      if (s.detail() > 1) art.balloon(s,18 + sin(distance*.009)*7,9,56,1.5);
      for (const h of hazards) {
        const z = h.z - distance;
        s.push(center(z)+h.x,0,z,turn(z));
        if (h.kind === 0) {
          s.push(0,1.08,0,c.effects() ? .57*sin(c.time*4) : .2,PI/2);
          s.cyl(0,0,0,.75,.75,.19,0xffbc20,12,1.06);
          s.cyl(0,.11,0,.56,.56,.07,0xffe982,12,1.1);
          s.box(0,.16,0,.18,.05,.66,0xdd8514,1);
          s.pop();
        } else barrier(s,h.kind===2);
        s.pop();
      }
      s.push(x,0,0,turn(0)+roll*.85,0,c.effects() ? -roll*.22 : 0);
      s.box(0,.04,0,2.36,.03,3.87,0x2a3550,1);
      roadster(s,c.time < flash ? 0xffca51 : 0xff3d37,distance*2.5);
      s.pop(); s.end();
      if (c.time < notice) s.label('+20',500,208,96,'#945208e8');
      if (c.time < cooldown) s.label(t('保护中','Shield'),500,40,140,'#a02a3cef');
      const g = s.g;
      for (let i = -1; i <= 1; i++) {
        const centerX = 500 + i*53;
        g.fillStyle = target === i ? '#ffdf61' : '#ffffff8f';
        g.fillRect(centerX-21,533,42,6);
      }
    };
    waves(); status();
  };

  function plane(s, propeller) {
    const red = 0xf74539, cream = 0xfff7d4;
    s.ball(0,0,0,.42,.43,1.61,red,12);
    s.ball(0,.34,.2,.31,.33,.52,0x244767,10);
    s.ball(0,.51,.24,.29,.22,.37,0x62c5eb,8);
    s.box(0,.16,-1.27,1.73,.08,.46,red);
    s.box(0,.44,-1.22,.1,.81,.53,red);
    s.box(0,.57,-1.22,.11,.15,.55,cream);
    for (const side of [-1,1]) {
      s.push(0,0,.18,0,0,side*.066);
      s.box(side*1.25,-.02,0,2.38,.14,.79,0xffbb33);
      s.box(side*2.14,-.01,0,.33,.16,.802,cream);
      s.box(side*2.45,.012,0,.34,.155,.8,red);
      s.box(side*2.58,.062,0,.063,.28,.52,red);
      s.box(side*.85,.07,.02,.55,.05,.12,red);
      s.pop();
    }
    s.push(0,0,1.47,0,0,propeller);
    s.box(0,0,0,.16,2.05,.07,0x343a60);
    for (const y of [-.95,.95]) s.box(0,y,0,.17,.16,.08,cream);
    s.ball(0,0,0,.28,.28,.28,0xffc137,9);
    s.pop();
  }
  R.games.flight = c => {
    const s = R.scene(c), gates = [];
    const radius = [2.44,2.05,1.72][c.level], speed = [12,15,18][c.level];
    const planeY = 9, count = 16, spacing = 31;
    for (let i = 0; i < count; i++) {
      gates.push({ x: i ? rand(13)-6 : 0, y: i ? (rand(13)-6) * .48 : 0, z: 28+i*spacing });
    }
    let x = 0, y = 0, tx = 0, ty = 0, bank = 0, tilt = 0, distance = 0;
    let next = 0, points = 0, streak = 0, last = 0, until = 0;
    const move = (p, start) => {
      tx = clamp(start.x + (p.x - start.px) / 38, -7.6, 7.6);
      ty = clamp(start.y - (p.y - start.py) / 38, -3.55, 3.55);
    };
    c.drag(s.canvas,(p,e,touches) => {
      if (touches.size) return false;
      return { x: tx, y: ty, px: p.x, py: p.y };
    }, move);
    function status() {
      const stage = t(`圆环 ${Math.min(count,next+1)} / ${count}`, `Hoop ${Math.min(count,next+1)} / ${count}`);
      c.hud(R.points(c.meta,points),stage,streak ? t(`${streak} 连击`,`${streak} streak`) : '');
    }
    c.update = dt => {
      if (next === count) return;
      tx = clamp(tx + input(c,['ArrowLeft','KeyA'],['ArrowRight','KeyD'])*dt*10.2, -7.6, 7.6);
      ty = clamp(ty + input(c,['ArrowDown','KeyS'],['ArrowUp','KeyW'])*dt*7.8, -3.55, 3.55);
      x += clamp((tx-x)*.145,-dt*14,dt*14);
      y += clamp((ty-y)*.145,-dt*10,dt*10);
      bank += (clamp((x-tx)*.62,-.56,.56) - bank)*.095;
      tilt += (clamp((ty-y)*.39,-.27,.27) - tilt)*.115;
      distance += speed*dt;
      const ring = gates[next];
      if (distance < ring.z) return;
      if (Math.hypot(x-ring.x,y-ring.y) <= radius) {
        last = 10 + Math.min(streak * 2,10); points += last; streak++; c.tone('good');
      } else {
        last = streak = 0; c.tone('bad');
      }
      until = c.time + .62; next++; status();
      if (next === count) c.later(.55, () => c.end(points));
    };
    c.draw = () => {
      const shiftX = .39*x, shiftY = .33*y;
      s.begin([shiftX,planeY+1.74+shiftY,-9.8],[shiftX,planeY+.27+shiftY,16],52,art.sky(),art.haze(),36,107);
      for (let z = -8; z < 144; z += 5) {
        s.quad([-165,-.1,z],[165,-.1,z],[165,-.1,z+5],[-165,-.1,z+5],art.water());
      }
      for (let k = Math.floor(distance/21)-1; k < Math.floor(distance/21)+6; k++) {
        const z = k*21-distance;
        const side = k%2 === 0 ? 1 : -1;
        art.island(s, side*(12+3*cos(k*2.6)),0,z,1.35+.48*sin(k*1.86),k%3===0);
        if (k%3 === 1) art.balloon(s,-side*17,14 + 2*sin(k),z,1.24,k%2===1);
        if (k%3 === 0) art.boat(s,-side*7,.13,z+4,1.55,-.4);
        if (s.detail() > 1) for (let j = 0; j < 5; j++) {
          s.box(21*cos(k*6.1+j*1.9),-.04,z+4*j,2+j,.04,.12,R.dark?0x3788a6:0x98f4e9,1);
        }
        art.cloud(s,-side*(21+6*sin(k*2)),16+cos(k)*3,z+1,1.4);
        if (s.detail() > 1) art.cloud(s,side*10,20.4,z+8,1.38);
      }
      const goal = gates[next];
      for (let i = next; i < Math.min(count,next+3); i++) {
        const a = gates[i], z = a.z-distance;
        const now = i === next, lock = Math.hypot(x-a.x,y-a.y) <= radius;
        const color = now ? (lock ? 0x3ddd9d : 0xffad25) : 0xffdf8a;
        s.ring(a.x,a.y+planeY,z,radius+.122,.18,color,now && s.detail()>1?30:16);
        if (!now) continue;
        s.ring(a.x,a.y+planeY,z-.145,radius+.053,.048,0xfff6d7,24,1.16);
        for (let j = 0; j < 8; j++) {
          const angle = j*PI/4 + (c.effects() ? c.time*.34 : 0);
          const r = radius + .38;
          s.push(a.x+cos(angle)*r,a.y+planeY+sin(angle)*r,z,0,0,angle);
          s.box(0,0,0,.52,.16,.16,0xfff7d3,1.1);
          s.pop();
        }
      }
      s.push(x,planeY+y,0,0,tilt,c.effects() ? bank : bank*.25);
      plane(s,c.effects() ? c.time*29 : 0);
      s.pop(); s.end();
      const g = s.g;
      if (goal) {
        const dx = goal.x-x, dy = goal.y-y, d = Math.hypot(dx,dy);
        const good = d <= radius, p = s.project(x,planeY+y,0);
        // This aiming guide uses the difference in world coordinates. It stays
        // correct even when a distant hoop appears close to the center line.
        if (good) {
          s.label(t('已对准','On target'),500,40,158,'#087254eb');
        } else {
          const worldAngle = Math.atan2(-dy,dx);
          const q = Math.min(d*31,135);
          g.save();
          g.translate(p.x,p.y);
          g.rotate(worldAngle);
          g.beginPath(); g.moveTo(q+9,0); g.lineTo(q-9,-12); g.lineTo(q-9,12); g.closePath();
          g.strokeStyle = '#825027'; g.lineWidth = 5; g.stroke();
          g.fillStyle = '#ffdd60'; g.fill(); g.restore();
          s.label(t('跟随黄箭头','Follow the arrow'),500,40,192);
        }
        const dest = s.project(goal.x,planeY+goal.y,goal.z-distance);
        g.beginPath(); g.arc(dest.x,dest.y,5,0,PI*2);
        g.fillStyle = '#fff'; g.fill(); g.strokeStyle = good ? '#07725c' : '#af610c'; g.lineWidth = 2; g.stroke();
      }
      if (until > c.time) s.label(last ? '+' + last : t('错过','Miss'),500,103,112,last ? '#09715e' : '#963852');
    };
    status();
  };

  // Each occupied square is solid up to its edge. Empty squares are open sea.
  const courses = [
    ['          .... ', '          ..F. ', '     ...*..... ', '     ......... ', '     ...       ',
     '     ...       ', ' .......       ', ' .S...*.       ', ' .......       '],
    [' ....     .... ', ' .*.........F. ', ' ....    ..    ', '   ..    .*... ', '   ..       .. ',
     '   ....     .. ', '   ..*..    .* ', ' .S........... ', ' ....      ... '],
    [' .*..    ....*.',' .. .    .   ..','  . .  .*.    .','  . .... .  ...','  .      .  .  ',
     '  ..*.   .  .F.','     .   .   ..',' .S...  .*...  ',' ...    ..     ']
  ];
  R.games.marble = c => {
    const s = R.scene(c), grid = courses[c.level], gems = [], tiles = [];
    const radius = .328;
    let start, goal;
    grid.forEach((row,j) => [...row].forEach((ch,i) => {
      if (ch === ' ') return;
      const tile = {x:i-7, z:4-j, light:(i+j)%2};
      tiles.push(tile);
      if (ch === 'S') start = tile;
      if (ch === 'F') goal = tile;
      if (ch === '*') gems.push(tile);
    }));
    let x = start.x, z = start.z, y = radius, safe = start, vx = 0, vz = 0;
    let tilt = 0, roll = 0, lost = false, falls = 0, falling = 0, joystick, respawn = 0;
    let found = 0, notice = '', until = 0, last = -1;
    const dist = p => Math.hypot(p.x-x,p.z-z);
    const clock = () => Math.round((c.time+falls*3)*10);
    const flash = (text,seconds) => { notice = text; until = c.time + seconds; };
    c.drag(s.canvas,(p,e,touches) => {
      if (touches.size || lost) return false;
      joystick = { ...p, ax: 0, az: 0 };
      return joystick;
    }, (p,j) => {
      const dx = p.x-j.x, dz = j.y-p.y;
      const length = Math.max(67,Math.hypot(dx,dz));
      j.ax = dx / length; j.az = dz / length;
    }, () => { joystick = null; });
    function status() {
      const n = clock();
      if (n === last) return;
      last = n;
      c.hud(R.points(c.meta,n),t(`水晶 ${found} / ${gems.length}`,`Gems ${found} / ${gems.length}`),
        falls ? t(`罚时 +${falls*3} 秒`,`+${falls*3} s`) : '');
    }
    c.update = dt => {
      status();
      if (lost) {
        falling += dt;
        y = radius-12*falling*falling; x += vx*dt; z += vz*dt;
        if (falling >= .6) {
          lost = false; x = safe.x; z = safe.z; y = radius;
          vx = vz = 0; respawn = c.time+.25;
        }
        return;
      }
      if (respawn > c.time) return;
      const dx = joystick ? joystick.ax : input(c,['ArrowLeft','KeyA'],['ArrowRight','KeyD']);
      const dz = joystick ? joystick.az : input(c,['ArrowDown','KeyS'],['ArrowUp','KeyW']);
      const speed = [3.4,3.75,4.1][c.level] / Math.max(1,Math.hypot(dx,dz));
      const accel = dx || dz ? 7.9 : 12;
      vx += (dx*speed-vx)*dt*accel; vz += (dz*speed-vz)*dt*accel;
      x += vx*dt; z += vz*dt;
      tilt -= vz*dt/radius; roll -= vx*dt/radius;
      const i = Math.round(x), j = Math.round(z);
      const cell = grid[4-j] && grid[4-j][7+i];
      if (!cell || cell === ' ') {
        lost = true; joystick = null; falls++; falling = 0;
        vx *= .5; vz *= .5;
        c.tone('bad'); flash(t('掉落  +3 秒','Fall  +3 s'),1.14); return;
      }
      // Save centered checkpoints only, so releasing the controls can never
      // put the ball back over the same edge after a fall.
      if (safe.x !== i || safe.z !== j) {
        if (Math.hypot(i-x,j-z) < .38) safe = {x:i,z:j};
      }
      for (const gem of gems) {
        if (!gem.taken && dist(gem) < .54) {
          gem.taken = true; found++; last = -1; c.tone('good');
          if (found === gems.length) flash(t('驶向终点旗！','Reach the flag!'),1.5);
        }
      }
      if (dist(goal) < .55) {
        if (found === gems.length) { status(); c.end(clock()); }
        else flash(t('先收齐水晶','Collect every gem first'),.8);
      }
    };
    c.draw = () => {
      s.begin([0,16,-12.6],[0,0,-.62],29.8,art.sky(),art.haze(),50,80);
      const night = R.dark;
      s.quad([-42,-6,-15],[42,-6,-15],[42,-6,42],[-42,-6,42],art.water());
      for (let k = 0; k < 23; k++) {
        const xx = -14+(k*9.08)%28, zz = -5+(k*3.53)%20;
        s.box(xx,-5.96,zz,.54+(k%3)*.41,.02,.075,night ? 0x21779c:0xbffbff,.91);
      }
      art.island(s,-9.6,-5.92,11.8,1.17,true);
      if (c.level === 0) art.boat(s,8.4,-5.88,.9,1.45,.6);
      if (s.detail() > 1) {
        art.island(s,13.6,-5.99,10.4,1.31,false);
        art.cloud(s,-10.3,-2.3,-.7,1.12);
        art.cloud(s,2.7,-3.3,8.8,.82);
      }
      for (const p of tiles) {
        const color = night ? (p.light ? 0x478f73 : 0x387f69) : (p.light ? 0xb3e450 : 0x8ed940);
        s.box(p.x,-.53,p.z,.997,.91,.997,night ? 0x704954 : 0xbe7742);
        s.box(p.x,-.14,p.z,1,.28,1,p === goal ? 0xffc947 : color);
        if (s.detail() > 1) s.box(p.x,-.36,p.z,.998,.15,.998,0xffbc61);
      }
      s.cyl(start.x,.005,start.z,.44,.44,.01,0x287f6e,18);
      s.cyl(start.x,.013,start.z,.35,.35,.012,0xf9ffcb,18);
      const unlocked = found === gems.length;
      s.cyl(goal.x,.008,goal.z,.489,.489,.017,0xfff9d2,18);
      s.cyl(goal.x,.023,goal.z,.419,.419,.035,unlocked ? 0x128153 : 0x88583a,16);
      art.flag(s,goal.x,.05,goal.z,1.24,unlocked ? 0x31ef87 : 0xfb4532);
      const tick = c.effects() ? c.time : 0;
      for (const p of gems) if (!p.taken) {
        s.cyl(p.x,.017,p.z,.32,.32,.035,0x197383,10);
        art.gem(s,p.x,.65+.08*sin(3.4*tick+p.x),p.z,tick*1.7,1.13);
      }
      if (!lost) s.cyl(x+.048,.021,z-.05,.345,.345,.045,0x486639,14);
      s.push(x,y,z,0,tilt,roll);
      s.ball(0,0,0,radius,radius,radius,0xff393f,14);
      s.ring(0,0,0,.319,.022,0xffe5aa,20);
      s.push(0,0,0,PI/2);
      s.ring(0,0,0,.319,.022,0xffe5aa,20);
      s.pop(); s.pop();
      s.ball(x-.128,y+.254,z-.162,.062,.034,.058,0xfffcdf,7,1);
      s.end();
      if (until > c.time) s.label(notice,500,34,182,lost ? '#9a2649ec' : '#172f50e8');
      if (joystick) {
        const g = s.g, j = joystick;
        g.beginPath(); g.arc(j.x,j.y,67,0,2*PI);
        g.fillStyle = '#10253b55'; g.fill(); g.lineWidth = 4;
        g.strokeStyle = '#ffffffbd'; g.stroke();
        g.beginPath(); g.arc(j.x+67*j.ax,j.y-67*j.az,23,0,2*PI);
        g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#05766c'; g.stroke();
      }
    };
    status();
  };

})(window.Island);
