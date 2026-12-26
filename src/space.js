/* A small, local triangle renderer. Both paths consume the same lit camera-space
   geometry. +Z is forward, +Y is up, and one world unit is one game unit. */
(function (R) {
  'use strict';
  const { sin, cos, PI, sqrt } = Math;
  const tau = 2 * PI, near = .16, far = 330;
  const W = 1000, H = 560;
  const clamp = R.clamp;
  const models = new Map();

  // Orient convex faces once, outside the animation loop. For rings, 'center'
  // is a point inside the tube, rather than the center of the entire ring.
  function mesh(vertices, faces) {
    const triangles = [];
    for (const [face, center = [0, 0, 0]] of faces) {
      const a = vertices[face[0]], b = vertices[face[1]], d = vertices[face[2]];
      const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
      const u = d[0] - a[0], v = d[1] - a[1], w = d[2] - a[2];
      const normal = (y*w - z*v) * (a[0] - center[0]) + (z*u - x*w) * (a[1] - center[1]) +
        (x*v - y*u) * (a[2] - center[2]);
      if (normal < 0) face.reverse();
      for (let j = 2; j < face.length; j++) triangles.push(3 * face[0], 3 * face[j - 1], 3 * face[j]);
    }
    return { points: new Float32Array(vertices.flat()), indices: new Uint16Array(triangles) };
  }
  const cube = mesh([
    [-.5,-.5,-.5], [.5,-.5,-.5], [.5,.5,-.5], [-.5,.5,-.5],
    [-.5,-.5,.5], [.5,-.5,.5], [.5,.5,.5], [-.5,.5,.5]
  ], [[[0,1,2,3]], [[4,5,6,7]], [[0,4,7,3]], [[1,5,6,2]], [[3,2,6,7]], [[0,1,5,4]]]);

  function lathe(name, rings, n) {
    if (models.has(name)) return models.get(name);
    const points = [], faces = [];
    let last = [];
    for (const [y, radius] of rings) {
      const loop = [];
      for (let i = 0; i < (radius === 0 ? 1 : n); i++) {
        const t = tau * i / n;
        loop.push(points.length);
        points.push([radius * cos(t), y, radius * sin(t)]);
      }
      if (!last.length && loop.length > 1) faces.push([loop.slice()]);
      if (last.length) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const f = last.length === 1 ? [last[0], loop[i], loop[j]] : loop.length === 1 ?
          [last[i], last[j], loop[0]] : [last[i], last[j], loop[j], loop[i]];
        faces.push([f]);
      }
      last = loop;
    }
    if (last.length > 1) faces.push([last]);
    const geometry = mesh(points, faces);
    models.set(name, geometry);
    return geometry;
  }
  function sphere(n) {
    const key = 's' + n;
    if (models.has(key)) return models.get(key);
    const bands = Math.max(4, Math.floor(n / 2)), rings = [[-1, 0]];
    for (let i = 1; i < bands; i++) {
      const angle = i * PI / bands;
      rings.push([-cos(angle), sin(angle)]);
    }
    rings.push([1, 0]);
    return lathe(key, rings, n);
  }
  function torus(n, band) {
    const key = 'o' + n + ',' + band;
    if (models.has(key)) return models.get(key);
    const points = [], faces = [], sections = n >= 22 ? 8 : 5;
    for (let i = 0; i < n; i++) {
      const angle = i * tau / n, next = (i + 1) % n;
      const mid = (i + .5) * tau / n, center = [cos(mid), sin(mid), 0];
      for (let j = 0; j < sections; j++) {
        const bend = j * tau / sections, r = 1 + cos(bend) * band;
        points.push([cos(angle) * r, sin(angle) * r, sin(bend) * band]);
        const k = (j + 1) % sections;
        faces.push([[i * sections + j, next * sections + j, next * sections + k, i * sections + k], center]);
      }
    }
    const geometry = mesh(points, faces);
    models.set(key, geometry);
    return geometry;
  }

  function hardware(canvas, quality) {
    const gl = canvas.getContext('webgl', {
      alpha: true, depth: true, stencil: false, antialias: quality > 1,
      premultipliedAlpha: true, preserveDrawingBuffer: false
    });
    if (!gl) return null;
    const program = gl.createProgram();
    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error('Shader unavailable');
      gl.attachShader(program, shader); gl.deleteShader(shader);
    }
    compile(gl.VERTEX_SHADER, `
      attribute vec3 xyz;
      attribute vec3 rgb;
      varying lowp vec3 shade;
      uniform vec4 lens;
      void main() {
        gl_Position = vec4(xyz.x * lens.x, xyz.y * lens.y, xyz.z * lens.z + lens.w, xyz.z);
        shade = rgb;
      }`);
    compile(gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying lowp vec3 shade;
      void main() { gl_FragColor = vec4(shade, 1.0); }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Shader link failed');
    gl.useProgram(program);
    const buffer = gl.createBuffer(), lens = gl.getUniformLocation(program, 'lens');
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [key, offset] of [['xyz', 0], ['rgb', 12]]) {
      const a = gl.getAttribLocation(program, key);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 24, offset);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0,0,0,0);
    return {
      draw(data, size, focus) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform4f(lens, 2 * focus / W, 2 * focus / H, (far + near) / (far - near), -2 * near * far / (far - near));
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, size), gl.STREAM_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, size / 6);
      },
      dispose() {
        gl.deleteBuffer(buffer); gl.deleteProgram(program);
        const ext = gl.getExtension('WEBGL_lose_context');
        if (ext && !gl.isContextLost()) ext.loseContext();
      }
    };
  }

  // CPU path for browsers with disabled WebGL. Scanlines interpolate reciprocal
  // depth. Compare per pixel so a rail, spinning ball or overlapping island is
  // occluded correctly, independent of the order in which it was submitted.
  function software(canvas) {
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, bitmap, pixels, depth, focal = 0;
    function scan(a, b, d, color) {
      if (a[1] > b[1]) { const old = a; a = b; b = old; }
      if (b[1] > d[1]) { const old = b; b = d; d = old; }
      if (a[1] > b[1]) { const old = a; a = b; b = old; }
      const y1 = Math.max(0, Math.ceil(a[1] - .5)), y2 = Math.min(h, Math.ceil(d[1] - .5));
      if (y1 >= y2) return;
      const span = d[1] - a[1];
      for (let y = y1; y < y2; y++) {
        const py = y + .5;
        const lo = py < b[1] ? a : b, hi = py < b[1] ? b : d;
        const s = (py - a[1]) / span, t = (py - lo[1]) / (hi[1] - lo[1]);
        let x1 = a[0] + (d[0] - a[0]) * s, x2 = lo[0] + (hi[0] - lo[0]) * t;
        let z1 = a[2] + (d[2] - a[2]) * s, z2 = lo[2] + (hi[2] - lo[2]) * t;
        if (x2 < x1) {
          const x = x1, z = z1; x1 = x2; x2 = x; z1 = z2; z2 = z;
        }
        const from = Math.max(0, Math.ceil(x1 - .5)), to = Math.min(w, Math.ceil(x2 - .5));
        if (from >= to) continue;
        const dz = (z2 - z1) / (x2 - x1);
        let z = z1 + (from + .5 - x1) * dz, p = y * w + from;
        for (let x = from; x < to; x++, p++, z += dz) {
          if (z >= depth[p]) { depth[p] = z; pixels[p] = color; }
        }
      }
    }
    const corners = Array.from({ length: 4 }, () => [0, 0, 0]);
    function put(n, x, y, z) {
      const pt = corners[n];
      pt[0] = w * .5 + focal * x / z;
      pt[1] = h * .5 - focal * y / z;
      pt[2] = 1 / z;
    }
    function draw(data, size, focus) {
      if (w !== canvas.width || h !== canvas.height) {
        w = canvas.width; h = canvas.height;
        bitmap = ctx.createImageData(w, h);
        pixels = new Uint32Array(bitmap.data.buffer);
        depth = new Float32Array(w * h);
      }
      focal = focus * w / W;
      pixels.fill(0); depth.fill(0);
      for (let i = 0; i < size; i += 18) {
        const color = 0xff000000 | Math.round(255 * data[i+5]) << 16 |
          Math.round(255 * data[i+4]) << 8 | Math.round(255 * data[i+3]);
        let n = 0, prev = i + 12;
        for (let j = i; j < i + 18; j += 6) {
          const z = data[j+2], lastZ = data[prev+2];
          if ((z >= near) !== (lastZ >= near)) {
            const t = (near - lastZ) / (z - lastZ);
            put(n++, data[prev] + t * (data[j] - data[prev]), data[prev+1] + t * (data[j+1] - data[prev+1]), near);
          }
          if (z >= near) put(n++, data[j], data[j+1], z);
          prev = j;
        }
        if (n >= 3) scan(corners[0], corners[1], corners[2], color);
        if (n === 4) scan(corners[0], corners[2], corners[3], color);
      }
      ctx.putImageData(bitmap, 0, 0);
    }
    return { draw, dispose() {} };
  }

  function scene(c) {
    const { canvas, g, point } = c.surface(W, H);
    let surface, renderer, gpu, disposed = false, style = '';
    function connect(preferGL) {
      surface = document.createElement('canvas');
      surface.className = 'world';
      surface.setAttribute('aria-hidden', 'true');
      c.stage.insertBefore(surface, canvas);
      renderer = null;
      if (preferGL) {
        try { renderer = hardware(surface, c.quality); }
        catch (_) {
          // A canvas that has acquired WebGL cannot acquire a 2D context.
          surface.remove(); connect(false); return;
        }
      }
      gpu = Boolean(renderer);
      if (gpu) c.on(surface, 'webglcontextlost', lost);
      else renderer = software(surface);
      surface.dataset.renderer = gpu ? 'webgl' : 'software';
      style = '';
      resize();
    }
    function lost(event) {
      if (disposed || event.target !== surface) return;
      event.preventDefault();
      surface.remove();
      connect(false);
      c.redraw();
    }
    function resize() {
      surface.style.width = canvas.style.width;
      surface.style.height = canvas.style.height;
      const cap = gpu ? [0, 800, 1280, 2240] : [0, 520, 730, 960];
      const width = Math.min(cap[c.quality], canvas.width), height = Math.round(width * H / W);
      if (width !== surface.width || height !== surface.height) {
        surface.width = width; surface.height = height;
      }
    }
    connect(true);
    c.resize = resize;
    c.cleanup(() => { disposed = true; renderer.dispose(); });
    c.continuous = true;
    canvas.classList.add('spatial-hud');

    // 3 × 4 view and model matrices, row-major. Projection happens after
    // clipping, in the selected renderer.
    const transforms = Array.from({ length: 20 }, () => new Float64Array(12));
    let level = 0, m = transforms[0], focus, eye, fogStart, fogEnd, fog, lx, ly, lz;
    let data = new Float32Array(18 * 4096), size = 0;
    const temp = new Float64Array(4096);
    function begin(location, target, fov, background, haze = 0xd2f0fc, from = 26, to = 90) {
      g.clearRect(0, 0, W, H);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineCap = 'round'; g.lineJoin = 'round';
      if (style !== background) { surface.style.background = background; style = background; }
      eye = location; fog = haze; fogStart = from; fogEnd = to;
      size = level = 0; m = transforms[0];
      focus = H * .5 / Math.tan(fov * PI / 360);
      const dx = target[0] - eye[0], dy = target[1] - eye[1], dz = target[2] - eye[2];
      const h = Math.hypot(dx, dz), length = Math.hypot(h, dy);
      m[0] = dz / h; m[1] = 0; m[2] = -dx / h;
      m[8] = dx / length; m[9] = dy / length; m[10] = dz / length;
      m[4] = -dx / h * m[9]; m[5] = h / length; m[6] = -dz / h * m[9];
      for (const j of [0, 4, 8]) m[j+3] = -m[j] * eye[0] - m[j+1] * eye[1] - m[j+2] * eye[2];
      lx = -.43 * m[0] - .31 * m[2];
      ly = -.43 * m[4] + .84 * m[5] - .31 * m[6];
      lz = -.43 * m[8] + .84 * m[9] - .31 * m[10];
    }
    function push(x, y, z, yaw = 0, pitch = 0, roll = 0, scale = 1) {
      const p = m;
      m = transforms[++level];
      const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
      const cr = cos(roll) * scale, sr = sin(roll) * scale;
      for (let i = 0; i < 12; i += 4) {
        const side = cy * p[i] - sy * p[i+2];
        const ahead = sy * p[i] + cy * p[i+2];
        const up = cp * p[i+1] - sp * ahead;
        m[i] = cr * side + sr * up;
        m[i+1] = cr * up - sr * side;
        m[i+2] = scale * (cp * ahead + sp * p[i+1]);
        m[i+3] = p[i] * x + p[i+1] * y + p[i+2] * z + p[i+3];
      }
    }
    function pop() { m = transforms[--level]; }
    function project(x, y, z) {
      const depth = m[8]*x + m[9]*y + m[10]*z + m[11];
      return { x: W*.5 + (m[0]*x + m[1]*y + m[2]*z + m[3]) * focus / depth,
        y: H*.5 - (m[4]*x + m[5]*y + m[6]*z + m[7]) * focus / depth, depth };
    }
    function ground(x, y, plane = 0) {
      const v = transforms[0], side = (x - W*.5) / focus, up = (H*.5 - y) / focus;
      const dy = v[1]*side + v[5]*up + v[9];
      if (Math.abs(dy) < 1e-6) return null;
      const ray = (plane - eye[1]) / dy;
      if (ray <= 0) return null;
      return { x: eye[0] + ray * (v[0]*side + v[4]*up + v[8]), z: eye[2] + ray * (v[2]*side + v[6]*up + v[10]) };
    }
    function face(a, b, d, color, fixedLight) {
      const ax = temp[a], ay = temp[a+1], az = temp[a+2];
      const bx = temp[b], by = temp[b+1], bz = temp[b+2];
      const dx = temp[d], dy = temp[d+1], dz = temp[d+2];
      if ((az < near && bz < near && dz < near) || (az > far && bz > far && dz > far)) return;
      let light = fixedLight;
      if (!light) {
        const ux = bx - ax, uy = by - ay, uz = bz - az;
        const vx = dx - ax, vy = dy - ay, vz = dz - az;
        const nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
        if (ax*nx + ay*ny + az*nz >= 0) return;
        const len = sqrt(nx*nx + ny*ny + nz*nz);
        light = .7 + .38 * Math.max(0, (nx*lx + ny*ly + nz*lz) / len) + .06 * ny / len;
      }
      if (size + 18 > data.length) {
        const next = new Float32Array(data.length * 2); next.set(data); data = next;
      }
      const mist = clamp(((az + bz + dz) / 3 - fogStart) / (fogEnd - fogStart), 0, 1);
      const mix = light * (1 - mist);
      const r = Math.min(1, ((color >> 16) * mix + (fog >> 16) * mist) / 255);
      const green = Math.min(1, (((color >> 8) & 255) * mix + ((fog >> 8) & 255) * mist) / 255);
      const blue = Math.min(1, ((color & 255) * mix + (fog & 255) * mist) / 255);
      data[size++] = ax; data[size++] = ay; data[size++] = az;
      data[size++] = r; data[size++] = green; data[size++] = blue;
      data[size++] = bx; data[size++] = by; data[size++] = bz;
      data[size++] = r; data[size++] = green; data[size++] = blue;
      data[size++] = dx; data[size++] = dy; data[size++] = dz;
      data[size++] = r; data[size++] = green; data[size++] = blue;
    }
    function model(shape, x, y, z, w, h, d, color, fixedLight) {
      const tx = m[0]*x + m[1]*y + m[2]*z + m[3];
      const ty = m[4]*x + m[5]*y + m[6]*z + m[7];
      const tz = m[8]*x + m[9]*y + m[10]*z + m[11];
      const radius = (w+h+d) * Math.hypot(m[0],m[1],m[2]);
      if (tz + radius < near || tz - radius > far || Math.abs(tx) - radius > (tz + radius) * W / (2 * focus) ||
          Math.abs(ty) - radius > (tz + radius) * H / (2 * focus)) return;
      const { points, indices } = shape;
      for (let i = 0; i < points.length; i += 3) {
        const px = points[i]*w, py = points[i+1]*h, pz = points[i+2]*d;
        temp[i] = m[0]*px + m[1]*py + m[2]*pz + tx;
        temp[i+1] = m[4]*px + m[5]*py + m[6]*pz + ty;
        temp[i+2] = m[8]*px + m[9]*py + m[10]*pz + tz;
      }
      for (let i = 0; i < indices.length; i += 3) face(indices[i], indices[i+1], indices[i+2], color, fixedLight);
    }
    function box(x, y, z, w, h, d, color, light) { model(cube, x, y, z, w, h, d, color, light); }
    function cyl(x, y, z, bottom, top, h, color, n = 10, light) {
      const ratio = top / bottom, key = 'c' + n + ',' + ratio;
      const shape = models.get(key) || lathe(key, [[-.5, 1], [.5, ratio]], n);
      model(shape, x, y, z, bottom, h, bottom, color, light);
    }
    function ball(x, y, z, w, h, d, color, n = 10, light) {
      model(sphere(n), x, y, z, w, h, d, color, light);
    }
    function ring(x, y, z, radius, thickness, color, n = 24, light) {
      model(torus(n, thickness / radius), x, y, z, radius, radius, radius, color, light);
    }
    function quad(a, b, d, e, color, brightness = 1) {
      let j = 0;
      for (const p of [a, b, d, e]) {
        for (let i = 0; i < 12; i += 4) temp[j++] = m[i]*p[0] + m[i+1]*p[1] + m[i+2]*p[2] + m[i+3];
      }
      face(0,3,6,color,brightness); face(0,6,9,color,brightness);
    }
    function end() {
      if (level !== 0) throw new Error('Unbalanced scene transforms');
      renderer.draw(data, size, focus);
    }
    function label(value, x, y, width = 186, color = '#172f50ed', size = 22) {
      g.save();
      g.font = `bold ${size}px "Segoe UI", "Microsoft YaHei", sans-serif`;
      const half = Math.max(width, g.measureText(value).width + 42) / 2;
      const h = size + 20;
      g.fillStyle = color;
      g.beginPath(); g.moveTo(x - half + 14, y - h / 2);
      g.arcTo(x + half, y - h/2, x + half, y + h/2, 14);
      g.arcTo(x + half, y + h/2, x - half, y + h/2, 14);
      g.arcTo(x - half, y + h/2, x - half, y - h/2, 14);
      g.arcTo(x - half, y - h/2, x + half, y - h/2, 14);
      g.closePath(); g.fill();
      g.fillStyle = 'white'; g.fillText(value, x, y); g.restore();
    }
    return { begin, end, push, pop, project, ground, box, cyl, ball, ring, quad, label, canvas, g, point,
      detail: () => gpu ? c.quality : Math.min(c.quality, 2), isGL: () => gpu };
  }
  R.scene = scene;
})(window.Island);
