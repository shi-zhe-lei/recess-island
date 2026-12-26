/* Shared original low-poly props, in world units. */
(function (R) {
  'use strict';
  const { PI, cos, sin } = Math;
  const skyDay = 'radial-gradient(circle at 78% 15%,#fffec8 0 5%,#ffef93aa 5.3%,#fff7ce00 11%),linear-gradient(#45bafa,#a4edff 29%,#fff9d6 47%,#6adbd8 78%)';
  const starField = Array.from({ length: 45 }, (_, i) =>
    `radial-gradient(circle at ${(i * 91 + 3) % 100}% ${(i*i*7+i*13) % 58}%,#fffbcd 0 1px,transparent 2px)`).join(',');
  const skyNight = starField + ',radial-gradient(circle at 78% 15%,#ffffd9 0 4.2%,#fffbe52b 4.4%,#fffce000 10%),linear-gradient(#161c49,#544384 30%,#bc83a6 52%,#22518c 90%)';
  function sky() { return R.dark ? skyNight : skyDay; }
  const haze = () => R.dark ? 0x836da0 : 0xb7edf4;
  const water = () => R.dark ? 0x165480 : 0x26caca;
  function palm(s, x, y, z, scale = 1, phase = 0) {
    s.push(x, y, z, phase, 0, 0, scale);
    s.push(0,0,0,0,0,.14);
    s.cyl(0,1.38,0,.21,.115,2.83,0xa95d3f,6);
    if (s.detail() >= 2) for (let i = 0; i < 4; i++) s.cyl(0,.36 + i*.55,0,.216-i*.017,.21-i*.017,.08,0xdf9455,6);
    for (let j = 0; j < 7; j++) {
      s.push(0,2.74,0,2*PI*j/7, .1 + .21*(j%3));
      const tint = [0x159a68,0x41b444,0x8ed549,0x20b877][j%4];
      s.quad([0,0,0],[-.39,.11,.9],[0,.29,.98],[.39,.11,.9],tint,1.04);
      s.quad([-.39,.11,.9],[0,-.5,1.91],[0,.29,.98],[0,.29,.98],tint,.87);
      s.quad([.39,.11,.9],[0,-.5,1.91],[0,.29,.98],[0,.29,.98],tint,1.1);
      s.pop();
    }
    if (s.detail() >= 2) {
      s.ball(.15,2.58,-.14,.185,.2,.185,0x8c5531,6);
      s.ball(-.13,2.66,-.17,.165,.18,.165,0xd38e35,6);
    }
    s.pop(); s.pop();
  }
  function pine(s, x, y, z, scale = 1) {
    s.push(x,y,z,0,0,0,scale);
    s.cyl(0,.5,0,.19,.14,1,0x80503d,6);
    s.cyl(0,1.4,0,.99,0,1.75,0x168874,7);
    s.cyl(0,2.07,0,.77,0,1.74,0x30ad72,7);
    s.cyl(0,2.82,0,.58,0,1.41,0x66c862,7);
    s.pop();
  }
  function lighthouse(s, x, y, z, scale = 1) {
    s.push(x,y,z,0,0,0,scale);
    s.cyl(0,.18,0,1.21,1.16,.36,0x676788,10);
    for (let i = 0; i < 5; i++) {
      s.cyl(0,.83 + i,0,1-i*.08,.92-i*.08,1.01,i%2 ? 0xff5144 : 0xfff7dc,10);
      if (i%2 === 0) s.box(0,.9+i,-.92+i*.08,.23,.42,.12,0x204966);
    }
    s.cyl(0,5.37,0,.85,.94,.21,0x374865,10);
    s.cyl(0,5.95,0,.53,.53,.98,0xffdd58,8,1.2);
    for (let i = 0; i < 6; i++) s.cyl(.53*cos(i*PI/3),6,.53*sin(i*PI/3),.055,.055,1,0x315470,5);
    s.cyl(0,6.81,0,.9,.05,.83,0xeb4f3b,10);
    s.ball(0,7.27,0,.11,.17,.11,0x303c58,6);
    s.pop();
  }
  function island(s, x, y, z, scale = 1, beacon = false) {
    s.push(x,y,z,0,0,0,scale);
    s.cyl(0,-1,0,4.35,3.65,1.75,0xebae5b,9);
    s.cyl(0,-.04,0,3.67,3.21,.38,0xfed685,9);
    s.cyl(.3,.2,.3,2.84,2.39,.33,0x79cb54,8);
    if (beacon) lighthouse(s, .6,.31,.35,.91);
    else s.cyl(-.45,1.1,.4,1.8,.58,1.55,0x38a472,7);
    palm(s,-1.9,.21,-.64,.88,.3);
    if (s.detail() > 1) palm(s,2.2,.18,-.91,.76,-.9);
    s.pop();
  }
  function boat(s, x, y, z, scale = 1, yaw = 0) {
    s.push(x,y,z,yaw,0,0,scale);
    s.cyl(0,.23,0,.62,1,.51,0xee6446,6);
    s.cyl(0,.54,0,1.04,1.08,.14,0xffe997,6);
    s.box(0,1.75,0,.07,2.55,.07,0x41486b);
    s.quad([-.1,.72,0],[-.1,2.85,0],[-1.13,.72,0],[-1.13,.72,0],0xfff7e7);
    s.quad([.09,.72,0],[.09,2.45,0],[1.11,.72,0],[1.11,.72,0],0xffc84e);
    s.pop();
  }
  function cloud(s, x, y, z, scale) {
    const white = R.dark ? 0x716fa4 : 0xfffdf5;
    s.push(x,y,z,0,0,0,scale);
    s.ball(0,.4,0,3.4,.81,1.49,white,7,.93);
    s.ball(-.35,1,0,1.42,1.44,1.52,white,7,1);
    s.ball(-1.92,.68,0,1.16,.96,1.02,white,7,.98);
    s.pop();
  }
  function balloon(s, x, y, z, scale, alt = false) {
    s.push(x,y,z,0,0,0,scale);
    const primary = alt ? 0x925aeb : 0xeb5040, trim = alt ? 0xffcd43 : 0xffeeac;
    s.cyl(0,-1.36,0,.45,1.55,1.72,primary,10);
    s.cyl(0,-.34,0,1.55,1.64,.34,trim,10);
    s.cyl(0,.27,0,1.64,1.55,.89,primary,10);
    s.cyl(0,1.03,0,1.55,1,.66,trim,10);
    s.cyl(0,1.49,0,1,.35,.28,primary,10);
    for (const i of [-1,1]) s.box(.33*i,-2.57,0,.055,1.12,.055,0x603d3d);
    s.box(0,-3.15,0,.95,.67,.8,0xac5937);
    s.box(0,-2.91,0,1.08,.13,.92,0xffbd56);
    s.pop();
  }
  function flag(s, x, y, z, scale, color = 0xff4a42) {
    s.push(x,y,z,0,0,0,scale);
    s.cyl(0,.9,0,.038,.038,1.83,0xfffcdf,7);
    s.ball(0,1.85,0,.075,.075,.075,0xffb84b,6);
    s.quad([0,1.8,0],[.89,1.54,.05],[0,1.26,0],[0,1.26,0],color,1.07);
    s.pop();
  }
  function gem(s, x, y, z, angle = 0, scale = 1) {
    s.push(x,y,z,angle,0,0,scale);
    s.cyl(0,-.1,0,.025,.38,.58,0x158ccd,6);
    s.cyl(0,.295,0,.38,.23,.21,0x43e9fb,6);
    s.pop();
  }
  function windmill(s,x,y,z,scale,angle) {
    s.push(x,y,z,-.36,0,0,scale);
    s.cyl(0,1.11,0,.86,.53,2.22,0xffe7a4,9);
    s.cyl(0,2.69,0,.88,.02,1.07,0xe8504d,9);
    s.box(0,.42,-.76,.39,.83,.18,0x995137);
    s.push(0,2.11,-.93,0,0,angle);
    for (let i = 0; i < 4; i++) {
      s.push(0,0,0,0,0,i*PI/2);
      s.box(0,.88,0,.11,1.78,.09,0x774842);
      s.box(.13,1.23,0,.34,1.05,.11,0xfff6ce);
      s.box(.13,1.67,0,.34,.17,.12,0xff5843);
      s.pop();
    }
    s.ball(0,0,-.13,.16,.16,.16,0xee5341,7);
    s.pop(); s.pop();
  }
  R.scenery = { sky, haze, water, palm, pine, lighthouse, island, boat, cloud, balloon, flag, gem, windmill };
})(window.Island);
