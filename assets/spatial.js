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
  const worldIds = {garden:1,glacier:2,lava:3,deep:4};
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
    uniform float aspect, time, workshop, world;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float softCircle(vec2 p, vec2 center, vec2 stretch, float radius) {
      return 1. - smoothstep(radius-.009,radius+.009,length((p-center)*stretch));
    }
    float cloud(vec2 p) {
      float base = softCircle(p,vec2(.0,-.095),vec2(1.,2.15),.35);
      float lobes = max(softCircle(p,vec2(-.20,-.02),vec2(1.,1.),.15),
                       softCircle(p,vec2(.00,.066),vec2(1.,1.),.20));
      return max(base,max(lobes,softCircle(p,vec2(.205,.003),vec2(1.,1.),.163)));
    }
    void main() {
      vec2 p = vec2(uv.x * aspect, uv.y);
      vec3 col = mix(haze, sky, smoothstep(-.75,.92, p.y)*.88);
      if(world>.5) {
        float shift=forward.x*.32+time*.021;
        if(world>3.5) {
          float surface=p.y+.16*sin(4.*p.x+shift);
          vec3 depth=mix(vec3(.026,.23,.39),sky,smoothstep(-.9,.9,surface));
          float caustic=sin((p.x+p.y*.48)*17.+shift*4.)*sin((p.x-p.y*.68)*12.-shift*5.);
          col=mix(depth,haze,.30*smoothstep(.55,1.,caustic)*smoothstep(-.85,1.,p.y));
        } else {
          vec3 farColor=world<1.5 ? vec3(.50,.72,.46) : world<2.5 ? vec3(.48,.68,.89) : vec3(.57,.35,.42);
          vec3 nearColor=world<1.5 ? vec3(.30,.59,.40) : world<2.5 ? vec3(.65,.83,.96) : vec3(.36,.23,.32);
          float detail=world<1.5 ? .11 : .23;
          float ridge=.04+detail*sin(p.x*4.+shift)+.09*sin(p.x*8.+shift*1.9);
          float base=-.48+detail*sin(p.x*3.3-shift)+.11*sin(p.x*7.+shift);
          col=mix(col,farColor,(1.-smoothstep(-.012,.012,p.y-ridge))*.73);
          col=mix(col,nearColor,(1.-smoothstep(-.013,.013,p.y-base))*.8);
          if(world>2.5) col=mix(col,vec3(1.,.49,.21),.31*exp(-abs(p.y+.25)*3.8));
        }
        vec2 grid=p*6.5+vec2(shift,-time*.44);
        float mote=hash(floor(grid));
        float dist=length(fract(grid)-vec2(.5));
        col=mix(col,world>2.5 && world<3.5 ? vec3(1.,.69,.29) : vec3(.96,1.,1.),
          step(.65,mote)*(1.-smoothstep(.027,.115,dist))*.65);
        gl_FragColor=vec4(col,1.);
        return;
      }
      vec2 sun = p-vec2(.54*aspect,.48);
      float sunLength = length(sun);
      col = mix(col, vec3(1.,.93,.67), .34 * exp(-sunLength*2.4) + .86 * (1.-smoothstep(.165,.177,sunLength)));
      float ray = cos(12.*atan(sun.y,sun.x)+time*.055);
      col = mix(col,vec3(1.,.98,.85),.12*smoothstep(.64,.92,ray)*exp(-sunLength*1.45));
      for (int i=0;i<3;i++) {
        float f = float(i);
        float side = mod(f,2.)*2.-1.;
        vec2 center = vec2(side*(.25+mod(f,3.)*.21)*aspect - forward.x*.33 + sin(time*.13+f)*.037,
                           -.30+mod(f*1.3,2.1)*.33 + forward.y*.32);
        vec2 pos = (p-center) / (.66+mod(f,3.)*.17);
        float body = cloud(pos);
        float shade = smoothstep(-.24,.21,pos.y);
        col = mix(col,mix(mix(vec3(.86,.91,1.),haze,.36),vec3(1.,.99,.99),shade),body*(.83+mod(f,2.)*.12));
      }
      vec2 arc = p-vec2(.64*aspect-forward.x*.23,-.79);
      float rainbow = length(arc);
      for (int i=0;i<4;i++) {
        float f = float(i);
        float dist = abs(rainbow - (.49+f*.034));
        vec3 tint = f<.5 ? vec3(.55,.82,1.) : f<1.5 ? vec3(.68,.94,.83) : f<2.5 ? vec3(1.,.95,.65) : vec3(1.,.73,.85);
        col = mix(col,tint,(1.-smoothstep(.010,.019,dist))*.80);
      }
      vec2 cells = p*8.8+forward.xz*1.6;
      vec2 key = floor(cells);
      float rnd = hash(key);
      vec2 spark = abs(fract(cells)-vec2(.36,.55));
      float twinkle = (1.-smoothstep(.028,.105,spark.x+spark.y))*step(.81,rnd)*(.72+sin(time*1.9+rnd*124.)*.28);
      col = mix(col,vec3(1.), twinkle*.79);
      col = mix(col,mix(sky,haze,.61),workshop*.12);
      col += (hash(gl_FragCoord.xy)-.5)/280.;
      col += accent*.008;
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
      vec3 lit = vColor * (.66 + .41*diffuse) + vec3(.86,.95,1.) * spec*.29 + accent*rim*.085;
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
  const coarseSphere = [];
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
  for (let i=0; i<16; i+=2) {
    for (let j=0; j<28; j+=4) {
      const vertices = [spherePoint(i,j),spherePoint(i+2,j),spherePoint(i+2,j+4),spherePoint(i,j+4)];
      for (const index of quad) coarseSphere.push(vertices[index]);
    }
  }

  function create(canvas) {
    const gl = canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" });
    if (!gl) return null;
    const sky = program(gl, skyVertex, skyFragment);
    const mesh = program(gl, meshVertex, meshFragment);
    const locate = (object, names) => Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(object, name)]));
    const s = locate(sky, ["sky", "haze", "accent", "forward", "aspect", "time", "workshop", "world"]);
    const m = locate(mesh, ["eye", "right", "up", "forward", "scale", "shift", "haze", "accent"]);
    const skyPoint = gl.getAttribLocation(sky, "point");
    const attributes = ["point", "normal", "color", "emission"].map((name) => gl.getAttribLocation(mesh, name));
    const background = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, background);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const buffer = gl.createBuffer();
    let data = new Float32Array(260000), used = 0;
    let gradient, accent, haze, world;
    let allocated=0;
    let view;

    function reserve(size) {
      if(size>data.length) {
        const grown = new Float32Array(Math.max(size,data.length*2));
        grown.set(data);
        data = grown;
      }
    }
    function capture(write) {
      const offset=used;
      write();
      return data.slice(offset,used);
    }
    function replay(vertices) {
      reserve(used+vertices.length);
      data.set(vertices,used);
      used+=vertices.length;
    }
    function vertex(x, y, z, nx, ny, nz, c, e) {
      reserve(used+10);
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
      const paint = [color("#fff7d4"), color(tint), color("#f86da6"), color("#fefefe")];
      const sin = Math.sin(roll), cos = Math.cos(roll);
      const tilt = Math.sin(side), lean = Math.cos(side);
      const ry = radius * squash, rx = radius / Math.sqrt(squash);
      for (const [[a,b,c], index] of sphere) {
        const ny = b*cos-c*sin, nz = b*sin+c*cos;
        const px = a*lean-ny*tilt, py = a*tilt+ny*lean;
        vertex(x+px*rx,y+py*ry,z+nz*rx,px,py,nz,paint[index],index === 1 ? .45 : 0);
      }
    }

    function orb(x, y, z, sx, sy, sz, hex, emission = 0) {
      const paint = color(hex);
      for (const [a,b,c] of coarseSphere) vertex(x+a*sx,y+b*sy,z+c*sz,a,b,c,paint,emission);
    }

    function begin(next, palette) {
      view = next;
      gradient = color(palette.sky[0]);
      haze = color(palette.sky[1]);
      accent = color(palette.color);
      world = worldIds[palette.world] ?? 0;
      used = 0;
    }

    function draw(time, workshop) {
      if (gl.isContextLost() || !canvas.clientWidth || !canvas.clientHeight) return;
      const cssPixels=canvas.clientWidth*canvas.clientHeight;
      const density=Math.min(devicePixelRatio || 1,1.20,Math.sqrt(1320000/cssPixels));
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
      gl.uniform1f(s.world,world);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.disableVertexAttribArray(skyPoint);

      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      if(allocated<used) {
        allocated=data.length;
        gl.bufferData(gl.ARRAY_BUFFER,allocated*Float32Array.BYTES_PER_ELEMENT,gl.DYNAMIC_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,used));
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

    const overlayProgram = program(gl, skyVertex, `
      precision mediump float;
      uniform sampler2D panel;
      varying vec2 uv;
      void main() { gl_FragColor = texture2D(panel, vec2(.5 + uv.x*.5, .5 - uv.y*.5)); }
    `);
    const overlayPoint = gl.getAttribLocation(overlayProgram, "point");
    const panelLocation = gl.getUniformLocation(overlayProgram, "panel");
    const overlayTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, overlayTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    let overlayRevision = -1, overlayW=0, overlayH=0;
    function composite(surface, revision) {
      if (gl.isContextLost()) return;
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(overlayProgram);
      gl.bindBuffer(gl.ARRAY_BUFFER, background);
      gl.enableVertexAttribArray(overlayPoint);
      gl.vertexAttribPointer(overlayPoint,2,gl.FLOAT,false,0,0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,overlayTexture);
      gl.uniform1i(panelLocation,0);
      if (overlayRevision !== revision) {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
        if(overlayW===surface.width && overlayH===surface.height) {
          gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,surface);
        } else {
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,surface);
          overlayW=surface.width;
          overlayH=surface.height;
        }
        overlayRevision = revision;
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.disable(gl.BLEND);
      gl.disableVertexAttribArray(overlayPoint);
    }

    return { begin, draw, composite, capture, replay, box, triangle, ball, orb, diamond };
  }

  return { create, camera, ray, hitBox, dot };
})();
