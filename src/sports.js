/* The same three holes or frames for each player on a shared board. */
(function (R) {
  'use strict';
  const { t, clamp, scenery: art } = R;
  const { sin, cos, hypot, PI, sqrt } = Math;
  const team = ['#175dc9ef','#c13253ef'];
  function match(c, s, golf) {
    const m = { player: 0, round: 0, points: [0,0], result: '' };
    m.show = (shot, max) => {
      const n = m.round+1;
      const label = golf ? t(`第 ${n} 洞`,`Hole ${n}`) : t(`第 ${n} 轮`,`Frame ${n}`);
      c.score(m.points[0], label+' / 3', m.points[1]);
      m.shot = golf ? t(`第 ${shot} / ${max} 杆`,`Shot ${shot} / ${max}`) : t(`第 ${shot} / ${max} 球`,`Roll ${shot} / ${max}`);
    };
    m.draw = () => {
      const label = (c.mode === 2 ? c.side(m.player)+'  ·  ' : '') + m.shot;
      s.label(label,142,38,189,c.mode === 2 ? team[m.player] : undefined);
      if (m.result) {
        s.label(m.result,500,248,225,'#192d4cf5',34);
        if (c.mode === 2 && (m.round < 2 || !m.player)) {
          const next = 1-m.player;
          s.label(t(`下一位 · ${c.side(next)}`,`Next · ${c.side(next)}`),500,312,190,team[next]);
        }
      }
    };
    m.next = (message,reset) => {
      m.result = message;
      c.later(1.14, () => {
        if (m.round === 2 && m.player === c.mode-1) { c.end(...m.points); return; }
        if (++m.player >= c.mode) { m.player = 0; m.round++; }
        m.result = ''; reset();
      });
    };
    return m;
  }

  // Course coordinates are independent of screen resolution. Walls use
  // [center x, center z, width, depth] for both physics and rendering.
  const holes = [
    { tee:[-5,-1.7], cup:[5,1.7], walls:[[],[[0,-1.8,.46,4.1]],[[0,-.94,.46,5.82]]] },
    { tee:[-5.2,-2], cup:[5.1,-1.5], walls:[
      [[0,-1.98,.52,3.74]],
      [[-.8,-1.4,.48,4.9],[2.76,1.84,.48,4.02]],
      [[-2.65,-.9,.48,5.9],[2.35,1.06,.48,5.6]]
    ] },
    { tee:[-5.2,1.8], cup:[5.12,1.45], walls:[
      [[0,1.94,.5,3.82],[0,-2.92,.5,1.86]],
      [[-2.42,1.36,.5,4.98],[2.37,-1.36,.5,4.98]],
      [[-3.3,.9,.48,5.9],[.1,-1.26,.48,5.18],[3.37,1.36,.48,4.98]]
    ] }
  ];
  const ballR = .202, range = 19.2, drag = 5, halfX = 6.72, halfZ = 3.85;
  // Same fixed-step integrator for the dotted aiming line and the ball.
  function roll(ball, walls, dt) {
    let bounce = false;
    const reflect = (nx,nz,d) => {
      ball.x += nx*d; ball.z += nz*d;
      const k = (ball.vx*nx + ball.vz*nz);
      if (k >= 0) return;
      ball.vx -= 1.72*k*nx; ball.vz -= 1.72*k*nz;
      bounce = true;
    };
    ball.x += ball.vx*dt; ball.z += ball.vz*dt;
    const dx = Math.abs(ball.x)+ballR-halfX, dz = Math.abs(ball.z)+ballR-halfZ;
    if (dx > 0) reflect(-Math.sign(ball.x),0,dx);
    if (dz > 0) reflect(0,-Math.sign(ball.z),dz);
    for (const [x,z,w,d] of walls) {
      const ax = ball.x-clamp(ball.x,x-w/2,x+w/2);
      const az = ball.z-clamp(ball.z,z-d/2,z+d/2);
      const dist = hypot(ax,az);
      if (dist > 0 && dist < ballR) reflect(ax/dist,az/dist,ballR-dist);
    }
    const speed = hypot(ball.vx,ball.vz);
    const k = speed ? Math.max(0,1-drag*dt/speed) : 0;
    ball.vx *= k; ball.vz *= k;
    return bounce;
  }

  R.games.golf = c => {
    const s = R.scene(c), m = match(c,s,true), g = s.g;
    const radius = [.47,.422,.373][c.level];
    let course, walls, ball, shots, moving, angle, power, aiming, holed;
    function orient() {
      const dx = course.cup[0]-ball.x, dz = course.cup[1]-ball.z;
      angle = shots ? Math.atan2(dx,dz) : PI/2;
      power = shots ? clamp(sqrt(hypot(dx,dz)/range)*.87,.16,.78) : .56;
    }
    function reset() {
      course = holes[m.round]; walls = course.walls[c.level];
      ball = { x: course.tee[0], z: course.tee[1], vx: 0, vz: 0 };
      shots = 0; moving = aiming = holed = false;
      orient(); m.show(1,7); c.invalidate();
    }
    function launch(p) {
      const speed = power*sqrt(2*range*drag);
      p.vx = sin(angle)*speed; p.vz = cos(angle)*speed;
    }
    const ready = () => !moving && !m.result;
    function fire() {
      if (!ready()) return;
      c.tone('tap'); moving = true; shots++; c.continuous = true;
      launch(ball);
    }
    function aim(p, start) {
      const dx = p.x-start.x, dy = p.y-start.y;
      if (hypot(dx,dy) < 9) { aiming = false; return; }
      const origin = s.project(ball.x,ballR,ball.z);
      const dest = s.ground(origin.x+dx,origin.y+dy,ballR);
      if (!dest) return;
      angle = Math.atan2(dest.x-ball.x,dest.z-ball.z);
      power = clamp(hypot(dx,dy)/225,.065,1);
      aiming = true; c.invalidate();
    }
    let held = false;
    c.drag(s.canvas,(p,e,touches) => {
      if (!ready() || touches.size) return false;
      held = true; aiming = false;
      return p;
    }, aim, (start,cancel,e) => {
      held = false;
      if (!cancel) {
        aim(s.point(e),start);
        if (aiming) fire();
      }
      aiming = false;
    });
    c.keydown = key => {
      if (held || !ready()) return;
      c.invalidate();
      if (key === 'Space' || key === 'Enter') fire();
      if (key === 'ArrowLeft' || key === 'ArrowRight') angle += key === 'ArrowLeft' ? -.022 : .022;
      if (key === 'ArrowUp' || key === 'ArrowDown') power = clamp(power+(key === 'ArrowUp' ? .015 : -.015),.065,1);
    };
    const sinks = p => hypot(p.x-course.cup[0],p.z-course.cup[1]) < radius*.89 &&
      hypot(p.vx,p.vz) < [8.4,7.1,6.5][c.level];
    c.update = dt => {
      if (m.result) return;
      if (!moving) {
        // On Low or reduced motion, a stationary course needs no redraws.
        c.continuous = !!c.effects();
        if (held) return;
        if (c.keys('ArrowLeft','ArrowRight','ArrowUp','ArrowDown')) c.invalidate();
        angle += (Number(c.keys('ArrowRight'))-Number(c.keys('ArrowLeft')))*dt*1.78;
        power = clamp(power+(Number(c.keys('ArrowUp'))-Number(c.keys('ArrowDown')))*dt*.56,.065,1);
        return;
      }
      if (roll(ball,walls,dt)) c.tone('bounce');
      if (sinks(ball)) {
        holed = true; c.tone('good');
        m.points[m.player] += 8-shots; m.show(shots,7);
        m.next((shots === 1 ? t('一杆进洞！','Hole in one! ') : t('进洞！','In! '))+' +'+(8-shots),reset);
      } else if (ball.vx === 0 && ball.vz === 0) {
        if (shots === 7) { c.tone('bad'); m.next(t('本洞结束','Out of shots'),reset); }
        else { moving = false; orient(); m.show(shots+1,7); c.invalidate(); }
      }
    };
    function guide() {
      const ghost = {...ball};
      let lastX = ball.x, lastZ = ball.z;
      launch(ghost);
      const limit = [40,29,20][c.level];
      for (let i = 0, j = 0; i < 350 && j < limit; i++) {
        roll(ghost,walls,1/120);
        const done = sinks(ghost) || (!ghost.vx && !ghost.vz);
        if (hypot(ghost.x-lastX,ghost.z-lastZ) > .288 || done) {
          const p = s.project(ghost.x,ballR,ghost.z);
          g.beginPath(); g.arc(p.x,p.y,done ? 6 : 3.6,0,PI*2);
          g.strokeStyle = '#14564bbf'; g.lineWidth = 2.3; g.stroke();
          g.fillStyle = done ? '#ffcf30' : '#fffad8'; g.fill();
          lastX = ghost.x; lastZ = ghost.z; j++;
        }
        if (done) break;
      }
      s.label(t('力度  ','Power  ')+Math.round(power*100)+'%',868,38,174);
      g.fillStyle = '#112d4cbb'; g.fillRect(791,54,154,7);
      g.fillStyle = '#ffca3f'; g.fillRect(791,54,154*power,7);
    }
    c.draw = () => {
      s.begin([0,12.7,-10.8],[0,0,-.49],36.8,art.sky(),art.haze(),32,65);
      const night = R.dark;
      s.quad([-33,-2,-12],[33,-2,-12],[33,-2,31],[-33,-2,31],art.water());
      for (let i = 0; i < 37; i++) {
        const x = (i*11.41)%26-13, z = (i*4.7)%17-6.3;
        s.box(x,-1.97,z,.39+(i%3)*.54,.02,.067,night ? 0x39809c : 0xa4faff);
      }
      s.box(0,-1.25,0,14.95,1.89,8.82,0xd58c45);
      s.box(0,-.49,0,14.73,.65,8.63,0xffcf72);
      for (let i = 0; i < 12; i++) {
        const tilt = i%2;
        const green = night ? (tilt ? 0x298664 : 0x2a9169) : (tilt ? 0x76cc5c : 0x83d961);
        s.box(((i+.5)/6-1)*halfX,-.11,0,halfX/6+.001,.22,halfZ*2,green);
      }
      for (const k of [-1,1]) {
        s.box((halfX+.14)*k,.052,0,.28,.48,8.26,0xfff4cc);
        s.box(0,.052,(halfZ+.14)*k,13.44,.48,.28,0xfff4cc);
        s.box(0,.08,(halfZ+.285)*k,13.94,.12,.032,0xe87639);
      }
      for (const [x,z,w,d] of walls) {
        s.box(x+.06,.012,z-.07,w+.09,.025,d+.11,0x41874c);
        s.box(x,.225,z,w,.45,d,0xd25b32);
        s.box(x,.464,z,w+.015,.075,d+.012,0xffb141);
        s.box(x,.505,z,w*.46,.01,d*.92,0xffffbf);
      }
      for (let i = -5; i <= 5; i++) {
        for (const k of [-1,1]) s.box(i*1.25,.298,k*3.99,.186,.012,.183,0xffbf61);
      }
      for (const x of [-6.86,6.86]) for (const z of [-3.99,3.99]) {
        s.box(x,.079,z,.445,.62,.445,0xed943c);
        s.box(x,.4,z,.46,.054,.46,0xffde95);
      }
      const [tx,tz] = course.tee;
      s.cyl(tx,.006,tz,.43,.43,.011,0xc5ef85,16);
      s.cyl(tx,.016,tz,.35,.35,.011,0x4cac68,16);
      const [x,z] = course.cup;
      s.cyl(x,.006,z,radius+.068,radius+.068,.015,0xfaffdf,20);
      s.cyl(x,.021,z,radius,radius,.021,0x163a40,20);
      art.flag(s,x,.03,z,1.1);
      if (!holed) {
        s.cyl(ball.x+.067,.028,ball.z-.08,.222,.222,.045,0x387747,12);
        s.ball(ball.x,ballR,ball.z,ballR,ballR,ballR,0xffffff,14);
      }
      art.windmill(s,-8.86,-1.8,3.14,.958,c.effects() ? c.time*.79 : .61);
      s.cyl(-8.86,-1.96,3.14,2.18,1.84,.47,0xffd569,12);
      art.palm(s,8.15,-1.6,4.9,1.21,-.67);
      art.palm(s,9,-1.62,4,.78,.3);
      s.cyl(8.84,-1.92,4.76,2.3,2,.61,0xffd569,9);
      if (s.detail() > 1) art.boat(s,8.8,-1.93,-.56,.96,.56);
      s.end(); m.draw();
      if (ready()) guide();
    };
    reset();
  };
  const pinR = .308, bowlR = .446, head = 15.25, rail = 2.14;
  function pins() {
    const rack = [];
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i <= row; i++) {
        const x = (i-row/2)*.912, z = head+row*.796;
        rack.push({ x, z, homeX:x, homeZ:z, vx:0, vz:0, fallen:false, hidden:false, age:0, dir:0 });
      }
    }
    return rack;
  }
  function pinModel(s,x,z,p) {
    const angle = Math.min(PI/2,p.age*6);
    s.push(x,Math.sin(angle)*.245,z,p.dir,-angle);
    const white = 0xfffcf0;
    s.cyl(0,.277,0,.184,pinR,.51,white,9);
    s.cyl(0,.655,0,pinR,.173,.25,white,9);
    s.cyl(0,.817,0,.173,.134,.08,0xff383b,9);
    s.cyl(0,.898,0,.134,.124,.09,white,9);
    s.cyl(0,.991,0,.124,.129,.108,0xff383b,9);
    s.cyl(0,1.11,0,.129,.177,.15,white,9);
    s.ball(0,1.22,0,.178,.198,.178,white,10);
    s.pop();
  }
  function alley(s,follow) {
    // Pale maple planks, dark gutters and two neighboring lanes.
    const bright = R.dark ? 0xae623d : 0xec983e;
    const pale = R.dark ? 0xcd8847 : 0xffba56;
    for (const lane of [0,-5.84,5.84]) {
      s.push(lane,0,0);
      s.box(0,-.28,8.6,rail*2,.54,22,bright);
      const n = lane === 0 ? 13 : 7;
      for (let i = 0; i < n; i++) {
        const w = 2*rail/n, x = -rail+(i+.5)*w;
        s.box(x,-.017,8.6,w-.01,.034,22,i%2 ? pale : bright, lane ? .57 : 1);
        if (!lane && s.detail() > 1) for (let k = 0; k < 4; k++) {
          s.box(x,.0007,-1+(i*3.09)%4.8+k*5.08,w,.002,.014,0x96532b);
        }
      }
      for (const k of [-1,1]) {
        s.box(k*2.42,-.36,8.6,.56,.23,22,0x242041);
        s.box(k*2.76,-.114,8.6,.24,.544,22,0x493996);
        s.box(k*2.76,.175,8.6,.131,.034,22,lane ? 0xbf68ff:0x59fcff,1.24);
        s.box(k*2.08,.002,8.6,.032,.006,22,0xfff3ca);
        if (!lane) for (let i = 0; i < 14; i++) {
          s.box(k*2.76,.202,i*1.56-1,.18,.026,.58,0xfff8ff,1.1);
        }
      }
      s.box(0,.011,1.65,4.27,.023,.068,0x543575,1);
      for (let i = -3; i <= 3; i++) {
        const z = 5.93-Math.abs(i)*.39, x = i*.49;
        s.quad([x-.1,.01,z],[x,.01,z+.37],[x+.1,.01,z],[x,.01,z+.067],0x743f39);
        s.cyl(x,.018,2.61,.049,.049,.016,0x70342f,6);
      }
      s.pop();
    }
    s.box(0,-.76,10,40,.1,38,0x1b1837);
    s.box(0,1.68,21,40,5,.43,0x2c2357);
    for (let i = 0; i < 4; i++) {
      s.box(0,1.9+.59*i,20.73,40,.102,.2,[0x8659f5,0xe64fa0,0xff886c,0xffd963][i],1.18);
    }
    for (let i = -3; i <= 3; i++) {
      s.box(2.91+i*5.84,1.72,20.61,.38,4.83,.44,0x514597);
      s.box(2.91+i*5.84,1.82,20.365,.103,4.63,.052,0x39d7ff,1.1);
    }
    for (const k of [-1,1]) {
      s.push(4.93*k,7.31,26,0,.27,.48*k);
      s.ball(0,0,0,2.17,2.17,2.17,k>0?0xfd8458:0x8173fb,12);
      s.push(0,0,0,0,PI/2);
      s.ring(0,0,0,3.4,.132,k>0?0xffd96b:0x52e2ec,24,1.09);
      s.pop(); s.pop();
    }
    const stars = s.detail() > 1 ? 67 : 21;
    for (let i = 0; i < stars; i++) {
      const x = (i*13.01)%57-28, y = 3.5+(i*2.3)%9;
      const size = .08+(i%4)*.064;
      s.box(x,y,27+follow*.4,size,size,.12,0xfff4cf,1.1);
    }
  }

  R.games.bowl = c => {
    const s = R.scene(c), m = match(c,s,false);
    const velocity = [9.65,10.25,11][c.level];
    let rack, ball, target, startX, curve, shot, rolling, gutter, age, held, first, message, count, follow;
    function resetRoll() {
      for (const p of rack) {
        p.hidden = p.fallen;
        if (!p.hidden) { p.x = p.homeX; p.z = p.homeZ; p.vx = p.vz = 0; }
      }
      rolling = gutter = held = false; age = follow = 0; message = '';
      c.continuous = false; c.invalidate();
      startX = [0,-1.06,1.24][m.round];
      curve = [0,.45,.88][c.level]*(m.round%2 ? -1 : 1);
      target = startX;
      first = count;
      ball = { x:startX, z:0, vx:0, vz:velocity };
      m.show(shot,2);
    }
    function reset() { rack = pins(); count = 0; shot = 1; resetRoll(); }
    function line(z) {
      const f = z/(head+1);
      return startX*(1-f) + target*f + curve*4*f*(1-f);
    }
    function fire() {
      if (rolling) return;
      c.tone('tap'); rolling = true; age = 0; c.continuous = true;
    }
    const aim = p => { target = clamp((p.x-500)/146,-2.52,2.52); c.invalidate(); };
    c.drag(s.canvas,(p,e,touches) => {
      if (touches.size || rolling) return false;
      held = true; aim(p); return true;
    },aim,(owner,cancel,e) => {
      held = false;
      if (!cancel) { aim(s.point(e)); fire(); }
    });
    c.keydown = key => {
      if (held || rolling) return;
      c.invalidate();
      if (key === 'Space' || key === 'Enter') fire();
      if (key === 'ArrowLeft' || key === 'ArrowRight') target = clamp(target+(key === 'ArrowLeft' ? -.046 : .046),-2.52,2.52);
    };
    function fall(p) {
      if (p.fallen || hypot(p.vx,p.vz) < 1.13) return;
      p.fallen = true; p.age = 0;
      p.dir = Math.atan2(p.vx,p.vz); count++; m.points[m.player]++;
      if (count === first+1) c.tone('bounce');
      m.show(shot,2);
    }
    function contact(a,b,radius,isBall) {
      const dx = b.x-a.x, dz = b.z-a.z, d = hypot(dx,dz);
      if (d >= radius || !d) return;
      const nx = dx/d, nz = dz/d;
      const speed = (a.vx-b.vx)*nx + (a.vz-b.vz)*nz;
      if (speed <= 0) return;
      const j = (isBall ? 1.26 : .8)*speed;
      b.vx += j*nx; b.vz += j*nz;
      if (!isBall) {
        a.vx -= j*nx; a.vz -= j*nz;
        fall(a);
      } else {
        a.vx -= j*nx*.18; a.vz -= j*nz*.18;
      }
      fall(b);
    }
    c.update = dt => {
      if (m.result || message) return;
      if (!rolling) {
        if (!held && c.keys('ArrowLeft','ArrowRight')) {
          c.invalidate();
          target = clamp(target+dt*2.26*(Number(c.keys('ArrowRight'))-Number(c.keys('ArrowLeft'))),-2.52,2.52);
        }
        return;
      }
      age += dt;
      if (gutter || count > first) {
        ball.z += ball.vz*dt; ball.x += ball.vx*dt;
      } else {
        ball.z += velocity*dt;
        const prev = ball.x;
        ball.x = line(ball.z); ball.vx = (ball.x-prev)/dt;
        if (Math.abs(ball.x) > rail) {
          gutter = true; ball.vx = 0; ball.x = Math.sign(ball.x)*2.42;
        }
      }
      follow = Math.min(11.45,Math.max(0,ball.z-3));
      for (let i = 0; i < rack.length; i++) {
        const p = rack[i];
        if (p.hidden) continue;
        if (!gutter && ball.z < 20) contact(ball,p,bowlR+pinR,true);
        for (let j = 0; j < i; j++) {
          const q = rack[j];
          if (!q.hidden && (p.fallen || q.fallen)) contact(p,q,2*pinR+.041,false);
        }
        p.x += p.vx*dt; p.z += p.vz*dt;
        if (p.fallen) {
          p.age += dt;
          p.vx *= .985; p.vz *= .985;
          if (Math.abs(p.x) > 2.5 || p.z > 20) p.hidden = true;
        } else { p.vx *= .86; p.vz *= .86; }
      }
      if (age >= head/velocity+1.24) {
        message = count === 10 ? (shot === 1 ? t('全中！','Strike!') : t('补中！','Spare!')) :
          count === first ? (gutter ? t('落沟','Gutter') : t('未击中','Miss')) : '+'+(count-first);
        c.tone(count > first ? 'good' : 'bad');
        c.continuous = false; c.invalidate();
        if (count === 10 || shot === 2) m.next(message,reset);
        else c.later(.84, () => { shot++; resetRoll(); });
      }
    };
    c.draw = () => {
      const factor = follow/11.45;
      s.begin([0,4.15-.42*factor,-6.12+follow],[0,.56,9+factor*7.37],47,
        'linear-gradient(#120e38,#633e9e 46%,#e05a9c 87%)',0x4b3b86,36,88);
      alley(s,follow);
      for (const p of rack) if (!p.hidden) {
        s.cyl(p.x+.047,.012,p.z-.061,.265,.265,.023,0x885135,8);
        pinModel(s,p.x,p.z,p);
      }
      if (!rolling) {
        for (let j = 0; j < [24,20,15][c.level]; j++) {
          const z = 1.1+j*.594;
          const radius = j%2 ? .073 : .111;
          s.cyl(line(z),.027,z,radius,radius,.021,Math.abs(line(z))>rail ? 0xff3543 : 0xfffeee,8,1);
        }
        s.cyl(target,.03,head+1,.27,.27,.036,0x0079d1,12);
      }
      if (ball.z < 20 && Math.abs(ball.x) < 2.85) {
        const r = bowlR;
        s.cyl(ball.x+.018,.01,ball.z-.033,.46,.46,.021,0x81442f,12);
        s.push(ball.x,gutter ? r-.26:r,ball.z,0,-ball.z/r);
        s.ball(0,0,0,r,r,r,m.player ? 0xe52946:0x2966ff,18);
        s.ring(0,0,.03,r-.012,.019,m.player ? 0xffad48:0x57eaff,24);
        for (const x of [-.105,.105,0]) s.ball(x,x ? .32 : .16,x ? -.295 : -.405,.052,.06,.062,0x10152e,8);
        s.pop();
        s.ball(ball.x-.185,(gutter ? .18:r)+.29,ball.z-.273,.072,.054,.048,0xe8fbff,8);
      }
      s.end(); m.draw();
      s.label(t(`已击倒 ${count} / 10`,`${count} / 10 pins`),873,38,184);
      if (message && !m.result) s.label(message,500,248,165,'#15294bef',32);
    };
    reset();
  };

})(window.Island);
