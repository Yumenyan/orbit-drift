"use strict";

const spatial = (() => {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const normal = (v) => {
    const length = Math.hypot(...v);
    return v.map((n) => n / length);
  };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const colors = new Map();
  function color(hex) {
    if (!colors.has(hex)) colors.set(hex, rgb(hex));
    return colors.get(hex);
  }

  function camera(eye, target, aspect, zoom, shiftX = 0, shiftY = 0) {
    const forward = normal(target.map((n, i) => n - eye[i]));
    const right = normal(cross([0, 1, 0], forward));
    const up = cross(forward, right);
    return { eye, forward, right, up, scaleX: zoom / aspect, scaleY: zoom, shiftX, shiftY };
  }

  function ray(view, x, y) {
    const side = (x - view.shiftX) / view.scaleX;
    const rise = (y - view.shiftY) / view.scaleY;
    return view.forward.map((n, i) => n + side * view.right[i] + rise * view.up[i]);
  }

  function hitBox(origin, direction, min, max) {
    let near = 0, far = Infinity;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(direction[i]) < 1e-8) {
        if (origin[i] < min[i] || origin[i] > max[i]) return Infinity;
        continue;
      }
      const a = (min[i] - origin[i]) / direction[i], b = (max[i] - origin[i]) / direction[i];
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
      if (near > far) return Infinity;
    }
    return near;
  }

  const skyVertex = `
    attribute vec2 point;
    varying vec2 uv;
    void main() { uv = point; gl_Position = vec4(point, 0., 1.); }
  `;
  const skyFragment = `
    precision highp float;
    varying vec2 uv;
    uniform vec3 sky, haze, accent, forward;
    uniform float aspect, time, workshop;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    void main() {
      vec2 p = vec2(uv.x * aspect, uv.y);
      float horizon = workshop > .5 ? -.55 : -.27 + forward.y * .65;
      vec3 col = mix(sky, haze, .58 * exp(-abs(p.y-horizon)*2.25));
      vec2 q = p - vec2(.38*aspect, .35);
      float d = length(q);
      float planet = 1. - smoothstep(.277,.283,d);
      float sweep = sin(q.y * 87. + q.x * 19. + sin(q.x * 16.) * .45);
      float surface = (.43 + .22 * sweep + .32 * smoothstep(-.20,.15,q.y-q.x)) * planet;
      float rim = exp(-abs(d-.283)*104.);
      float atmosphere = exp(-d*5.0);
      vec2 ring = mat2(.94,.342,-.342,.94) * q;
      float ringDist = length(vec2(ring.x,ring.y * 3.7));
      float rings = step(.32,ringDist) * (1.-smoothstep(.55,.56,ringDist)) *
                    (.12 + .17 * sin(ringDist*145.)) * (1. - planet * step(0.,ring.y));
      vec2 coord = p * 111. + forward.xz * 12.;
      vec2 grid = floor(coord);
      float random = hash(grid);
      vec2 offset = vec2(hash(grid + 4.), hash(grid + 19.)) * .7 + .15;
      float star = (1.-smoothstep(.025,.225,length(fract(coord)-offset))) * step(.979,random);
      col += star * (.46 + .3 * sin(time * .55 + random * 140.)) * (1.-planet);
      col += accent * (atmosphere*.39 + surface*.57 + rim*.21 + rings*.43) * (1.-workshop*.80);
      col += haze * .11 * exp(-abs(p.y-horizon)*15.);
      col *= 1. - .30 * smoothstep(.22, 1.7, length(p));
      col += (hash(gl_FragCoord.xy)-.5)/224.;
      gl_FragColor = vec4(col,1.);
    }
  `;
  const meshVertex = `
    attribute vec3 point, normal, color;
    attribute float emission;
    uniform vec3 eye, right, up, forward;
    uniform vec2 scale, shift;
    varying vec3 vNormal, vColor, vView;
    varying float glow, depth;
    void main() {
      vec3 delta = point - eye;
      depth = dot(delta,forward);
      gl_Position = vec4(dot(delta,right)*scale.x + depth*shift.x,
                         dot(delta,up)*scale.y + depth*shift.y,
                         depth*1.00125 - .2, depth);
      vView = -delta;
      vNormal = normal;
      vColor = color;
      glow = emission;
    }
  `;
  const meshFragment = `
    precision mediump float;
    varying vec3 vNormal, vColor, vView;
    varying float glow, depth;
    uniform vec3 haze, accent;
    void main() {
      vec3 n = normalize(vNormal), v = normalize(vView);
      vec3 light = normalize(vec3(-.54,.85,-.36));
      float diffuse = max(dot(n,light),0.);
      float spec = pow(max(dot(n,normalize(light+v)),0.),28.);
      float rim = pow(1. - max(dot(n,v),0.), 3.);
      vec3 lit = vColor * (.39 + .67*diffuse) + vec3(.86,.95,1.) * spec*.23 + accent*rim*.12;
      vec3 col = mix(lit, vColor * 1.18, glow);
      float fog = smoothstep(13.,77.,depth) * .94;
      gl_FragColor = vec4(mix(col,haze,fog),1.);
    }
  `;

  function program(gl, vertex, fragment) {
    function shader(type, source) {
      const object = gl.createShader(type);
      gl.shaderSource(object, source);
      gl.compileShader(object);
      if (!gl.getShaderParameter(object, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(object));
      return object;
    }
    const vertexShader = shader(gl.VERTEX_SHADER, vertex);
    const fragmentShader = shader(gl.FRAGMENT_SHADER, fragment);
    const result = gl.createProgram();
    gl.attachShader(result, vertexShader);
    gl.attachShader(result, fragmentShader);
    gl.linkProgram(result);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result));
    return result;
  }

  const cubeFaces = [
    [[1,0,0], [[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]],
    [[-1,0,0], [[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]]],
    [[0,1,0], [[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]],
    [[0,-1,0], [[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]]],
    [[0,0,1], [[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,1]]],
    [[0,0,-1], [[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]]],
  ];
  const quad = [0,1,2,0,2,3];
  const sphere = [];
  const spherePoint = (i, j) => {
    const a = Math.PI * i / 16, b = Math.PI * 2 * j / 28;
    return [Math.sin(a)*Math.cos(b), Math.cos(a), Math.sin(a)*Math.sin(b)];
  };
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 28; j++) {
      const panel = [spherePoint(i,j), spherePoint(i+1,j), spherePoint(i+1,j+1), spherePoint(i,j+1)];
      const band = j % 7 === 0 ? 2 : i === 7 || i === 8 ? 1 : (i + Math.floor(j/7)) % 2 ? 0 : 3;
      for (const k of quad) sphere.push([panel[k], band]);
    }
  }

  function create(canvas) {
    const gl = canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" });
    if (!gl) return null;
    const sky = program(gl, skyVertex, skyFragment);
    const mesh = program(gl, meshVertex, meshFragment);
    const locate = (object, names) => Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(object, name)]));
    const s = locate(sky, ["sky", "haze", "accent", "forward", "aspect", "time", "workshop"]);
    const m = locate(mesh, ["eye", "right", "up", "forward", "scale", "shift", "haze", "accent"]);
    const skyPoint = gl.getAttribLocation(sky, "point");
    const attributes = ["point", "normal", "color", "emission"].map((name) => gl.getAttribLocation(mesh, name));
    const background = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, background);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const buffer = gl.createBuffer();
    let data = new Float32Array(260000), used = 0;
    let gradient, accent, haze;
    let view;

    function vertex(x, y, z, nx, ny, nz, c, e) {
      if (used + 10 > data.length) {
        const grown = new Float32Array(data.length * 2);
        grown.set(data);
        data = grown;
      }
      data[used++] = x; data[used++] = y; data[used++] = z;
      data[used++] = nx; data[used++] = ny; data[used++] = nz;
      data[used++] = c[0]; data[used++] = c[1]; data[used++] = c[2]; data[used++] = e;
    }

    function box(x,y,z,sx,sy,sz,hex,emission = 0) {
      const c = color(hex);
      for (const [n, points] of cubeFaces) {
        for (const i of quad) {
          const p = points[i];
          vertex(x+p[0]*sx,y+p[1]*sy,z+p[2]*sz,...n,c,emission);
        }
      }
    }

    function triangle(a, b, c, hex, emission = 0) {
      const n = normal(cross(b.map((v,i) => v-a[i]), c.map((v,i) => v-a[i])));
      const paint = color(hex);
      for (const p of [a,b,c]) vertex(...p,...n,paint,emission);
    }

    function diamond(x, y, z, size, angle, hex, emission) {
      const points = Array.from({ length: 4 }, (_, i) => {
        const a = angle + i * Math.PI / 2;
        return [x + Math.cos(a)*size, y, z + Math.sin(a)*size];
      });
      for (let i = 0; i < 4; i++) {
        const a = points[i], b = points[(i+1)%4];
        triangle([x,y+size*1.5,z],b,a,hex,emission);
        triangle([x,y-size*1.5,z],a,b,hex,emission);
      }
    }

    function ball(x, y, z, radius, roll, squash, side, tint) {
      const paint = [color("#e2edf8"), color(tint), color("#21334c"), color("#a4bed3")];
      const sin = Math.sin(roll), cos = Math.cos(roll);
      const tilt = Math.sin(side), lean = Math.cos(side);
      const ry = radius * squash, rx = radius / Math.sqrt(squash);
      for (const [[a,b,c], index] of sphere) {
        const ny = b*cos-c*sin, nz = b*sin+c*cos;
        const px = a*lean-ny*tilt, py = a*tilt+ny*lean;
        vertex(x+px*rx,y+py*ry,z+nz*rx,px,py,nz,paint[index],index === 1 ? .45 : 0);
      }
    }

    function begin(next, palette) {
      view = next;
      gradient = color(palette.sky[0]);
      haze = color(palette.sky[1]);
      accent = color(palette.color);
      used = 0;
    }

    function draw(time, workshop) {
      if (gl.isContextLost() || !canvas.clientWidth || !canvas.clientHeight) return;
      const density = Math.min(devicePixelRatio || 1, 1.65, 1920 / canvas.clientWidth);
      const w = Math.round(canvas.clientWidth * density), h = Math.round(canvas.clientHeight * density);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(sky);
      gl.bindBuffer(gl.ARRAY_BUFFER, background);
      gl.enableVertexAttribArray(skyPoint);
      gl.vertexAttribPointer(skyPoint,2,gl.FLOAT,false,0,0);
      gl.uniform3fv(s.sky,gradient);
      gl.uniform3fv(s.haze,haze);
      gl.uniform3fv(s.accent,accent);
      gl.uniform3fv(s.forward,view.forward);
      gl.uniform1f(s.aspect,w/h);
      gl.uniform1f(s.time,time);
      gl.uniform1f(s.workshop,Number(workshop));
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.disableVertexAttribArray(skyPoint);

      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,used),gl.DYNAMIC_DRAW);
      attributes.forEach((attribute,i) => {
        gl.enableVertexAttribArray(attribute);
        gl.vertexAttribPointer(attribute,i===3?1:3,gl.FLOAT,false,40,i*12);
      });
      for (const name of ["eye","right","up","forward"]) gl.uniform3fv(m[name],view[name]);
      gl.uniform2f(m.scale,view.scaleX,view.scaleY);
      gl.uniform2f(m.shift,view.shiftX,view.shiftY);
      gl.uniform3fv(m.haze,haze);
      gl.uniform3fv(m.accent,accent);
      gl.drawArrays(gl.TRIANGLES,0,used/10);
      for (const attribute of attributes) gl.disableVertexAttribArray(attribute);
    }

    return { begin, draw, box, triangle, ball, diamond };
  }

  return { create, camera, ray, hitBox, dot };
})();
