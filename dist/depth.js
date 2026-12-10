/* Perspective renderer for the set. The CPU path also supports real movement. */
(() => {
  'use strict';

  const model = window.HeunjeokModel;
  const vertex = `attribute vec3 aP; attribute vec3 aN; attribute float aM; attribute float aV;
  uniform vec3 eye, rightV, upV, forwardV; uniform vec2 lens;
  varying vec3 p,n; varying float material,grain;
  void main(){p=aP;n=aN;material=aM;grain=aV;vec3 q=p-eye;float z=dot(q,forwardV);gl_Position=vec4(dot(q,rightV)*lens.x,dot(q,upV)*lens.y,1.008*z-.121,z);}`;
  const pickColor = model.palette.map((c, i) => `if(m<${(i + .5).toFixed(1)})return vec3(${c.map(v => v.toFixed(3)).join(',')});`).join('\n');
  const fragment = `precision highp float; varying vec3 p,n; varying float material,grain;uniform float ending;uniform vec3 eye;
  vec3 pigment(float m){${pickColor}return vec3(.3);}
  float h(vec3 a){a=fract(a*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float noise3(vec3 a){vec3 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float patch(vec2 a,vec2 c,vec2 r){vec2 d=(a-c)/r;return exp(-dot(d,d));}
  void main(){float m=material;vec3 b=pigment(m)*grain;vec3 norm=normalize(n);vec3 view=normalize(eye-p);
   if(m>4.5&&m<8.5&&dot(norm,view)<0.)norm=-norm;
   float fine=noise3(p*82.);float large=noise3(p*1.4);float mid=noise3(p*8.7);
   float textureV=.91+.095*large+.05*mid+.033*fine;
   if(abs(m-2.)<.1||abs(m-3.)<.1||abs(m-1.)<.1||abs(m-16.)<.1){
     float axis=abs(norm.y)>.45?p.z:p.y;float rings=sin(axis*189.+noise3(vec3(p.x*1.7,axis*13.,p.z*1.2))*9.+2.2*sin(p.x*2.7));
     textureV=.88+.10*mid+.067*large+.05*rings+.055*fine;
   }
   if(abs(m-1.)<.1){float board=floor((p.z+24.)/.27);float bound=min(fract((p.z+24.)/.27),1.-fract((p.z+24.)/.27));float end=min(fract((p.x+mod(board,3.)*.65+10.)/1.97),1.-fract((p.x+mod(board,3.)*.65+10.)/1.97));textureV*=mix(.50,1.,smoothstep(.002,.014,bound))*mix(.65,1.,smoothstep(.0005,.0022,end))*(.91+.12*h(vec3(board,2.,0.)));}
   if(abs(m-0.)<.1)textureV=.81+.19*large+.09*mid+.055*fine;
   if(abs(m-9.)<.1)textureV*=.89+.090*sin(530.*(p.y+p.z*.28))+.07*fine;
   b*=textureV;
   vec3 key=normalize(vec3(2.7,3.1,-.5));float diffuse=max(0.,dot(norm,key));float faceSky=clamp(.5+.5*norm.y,0.,1.);
   vec3 illum=mix(vec3(.43,.47,.57),vec3(.64,.57,.51),ending)+(.19+.08*ending)*faceSky+diffuse*mix(vec3(.31,.33,.40),vec3(.41,.34,.27),ending);
   float roomAO=1.;if(p.y<.08){roomAO-=.43*patch(p.xz,vec2(-.12,-.5),vec2(1.30,.91))+.18*patch(p.xz,vec2(.34,-1.61),vec2(.39,.42))+.16*patch(p.xz,vec2(-.66,.48),vec2(.42,.43));roomAO*=.82+.18*smoothstep(0.,.55,min(3.2-abs(p.x),min(p.z+3.5,3.66-p.z)));}
   if(abs(m-2.)<.1 && p.y>.832&&p.y<.855){roomAO-=.43*patch(p.xz,vec2(-.035,-.54),vec2(.245,.15))+.18*patch(p.xz,vec2(-.54,-.02),vec2(.3,.26));}
   if(m<.1&&p.z< -3.39){float ghost=patch(p.xy,vec2(.32,1.24),vec2(.24,.30))+.60*patch(p.xy,vec2(.32,.87),vec2(.48,.18));roomAO*=1.-.36*ghost*(1.-ending);}
   vec3 glowAt=mix(vec3(-.018,1.627,-.56),vec3(.08,.89,-.35),ending);vec3 l=glowAt-p;float l2=dot(l,l);
   float local=(.14+.86*max(0.,dot(norm,normalize(l+vec3(.0001)))))*(.19+.20*ending)/(.17+l2*1.6);
   vec3 rgb=b*(roomAO*illum+local*vec3(1.,.65,.31));
   if(abs(m-4.)<.1){float rim=pow(1.-abs(dot(norm,view)),3.5);rgb+=(.03+.09*rim)*vec3(.89,.76,.61)*(.5+.5*faceSky);}
   if(abs(m-7.)<.1)rgb=mix(vec3(.82,.63,.42),vec3(.98,.81,.57),clamp(grain*1.7-.78+.17*dot(norm,key),0.,1.))*mix(1.,.88,ending)*(.96+.06*mid);
   if(abs(m-8.)<.1)rgb=mix(rgb,vec3(.71,.51,.30),.37);
   if(abs(m-12.)<.1)rgb+=mix(vec3(.11,.14,.18),vec3(.22,.18,.11),ending)*(.50+.50*large);
   rgb=mix(rgb,mix(vec3(.134,.141,.158),vec3(.188,.16,.14),ending),min(.19,.021*length(p-eye)));
   gl_FragColor=vec4(clamp(rgb,0.,1.),1.);}`;
  function glRenderer(canvas) {
    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      powerPreference: 'default',
      preserveDrawingBuffer: false
    });
    if (!gl) throw Error('no WebGL');
    function shader(type, src) {
      const o = gl.createShader(type);
      gl.shaderSource(o, src);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
      return o;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const list = model.groups.map(data => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return [buf, data.length / 8];
    });
    const attrs = ['aP', 'aN', 'aM', 'aV'].map(s => gl.getAttribLocation(program, s));
    const un = Object.fromEntries(['eye', 'forwardV', 'rightV', 'upV', 'lens', 'ending'].map(s => [s, gl.getUniformLocation(program, s)]));
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(.12, .12, .13, 1);
    return {
      kind: 'webgl',
      draw(cam, end, w, h) {
        const ratio = Math.min(window.devicePixelRatio || 1, 1.15, 1080 / Math.max(w, 1), Math.sqrt(690000 / (w * h)));
        const pw = Math.max(1, Math.round(w * ratio)),
          ph = Math.max(1, Math.round(h * ratio));
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }
        gl.viewport(0, 0, pw, ph);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform3fv(un.eye, cam.eye);
        gl.uniform3fv(un.forwardV, cam.forward);
        gl.uniform3fv(un.rightV, cam.right);
        gl.uniform3fv(un.upV, cam.up);
        gl.uniform2f(un.lens, cam.lens * h / w, cam.lens);
        gl.uniform1f(un.ending, end === 'b' ? 1 : 0);
        for (const g of [0, end === 'a' ? 1 : 2]) {
          gl.bindBuffer(gl.ARRAY_BUFFER, list[g][0]);
          [3, 3, 1, 1].forEach((size, i) => {
            gl.enableVertexAttribArray(attrs[i]);
            gl.vertexAttribPointer(attrs[i], size, gl.FLOAT, false, 32, [0, 12, 24, 28][i]);
          });
          gl.drawArrays(gl.TRIANGLES, 0, list[g][1]);
        }
      }
    };
  }
  function cpuRenderer(canvas) {
    const ctx = canvas.getContext('2d', {
      alpha: false
    });
    let buffer,
      depth,
      w = 0,
      h = 0;
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const vertices = model.groups.map(a => {
      const t = [];
      for (let j = 0; j < a.length; j += 24) {
        const p = [0, 1, 2].map(i => [a[j + 8 * i], a[j + 8 * i + 1], a[j + 8 * i + 2]]);
        const n = [0, 1, 2].map(k => (a[j + 3 + k] + a[j + 11 + k] + a[j + 19 + k]) / 3);
        t.push({
          p,
          n,
          m: a[j + 6],
          v: a[j + 7]
        });
      }
      return t;
    });
    function triangle(p, q, r, col, surfaceLight) {
      const ax = p[0],
        ay = p[1],
        bx = q[0],
        by = q[1],
        cx = r[0],
        cy = r[1];
      const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx))),
        maxX = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx))),
        minY = Math.max(0, Math.floor(Math.min(ay, by, cy))),
        maxY = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
      if (minX > maxX || minY > maxY) return;
      const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(den) < .0001) return;
      const inv = 1 / den;
      for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        const a = ((by - cy) * (x + .5 - cx) + (cx - bx) * (y + .5 - cy)) * inv,
          b = ((cy - ay) * (x + .5 - cx) + (ax - cx) * (y + .5 - cy)) * inv,
          c = 1 - a - b;
        if (a < 0 || b < 0 || c < 0) continue;
        const iz = a * p[2] + b * q[2] + c * r[2];
        const idx = y * w + x;
        if (iz <= depth[idx]) continue;
        depth[idx] = iz;
        const o = idx * 4,
          noise = (x * 7349 + y * 18517 + (x ^ y) * 2539 & 7) * .42 - 1.3;
        const light = surfaceLight ? surfaceLight(x + .5, y + .5, iz) : 1;
        for (let i = 0; i < 3; i++) buffer.data[o + i] = col[i] * light + noise;
      }
    }
    return {
      kind: 'canvas',
      draw(cam, end, W, H) {
        const newW = Math.max(160, Math.round(Math.min(W * .75, 610))),
          newH = Math.max(140, Math.round(newW * H / W));
        if (w !== newW || h !== newH) {
          w = canvas.width = newW;
          h = canvas.height = newH;
          buffer = ctx.createImageData(w, h);
          depth = new Float32Array(w * h);
        }
        depth.fill(0);
        const pixels = new Uint32Array(buffer.data.buffer);
        pixels.fill(0xff242424);
        const fo = h * .5 * cam.lens;
        const proj = v => [w * .5 + v[0] * fo / v[2], h * .5 - v[1] * fo / v[2], 1 / v[2]];
        const warm = end === 'b' ? 1 : 0;
        // Sample the same soft outline as the WebGL wall, in world coordinates.
        function shadowLight(x, y, invDepth) {
          const sx = (x - w * .5) / fo, sy = (h * .5 - y) / fo;
          const dx = cam.eye[0] - .32 + (cam.forward[0] + sx * cam.right[0] + sy * cam.up[0]) / invDepth;
          const py = cam.eye[1] + (cam.forward[1] + sx * cam.right[1] + sy * cam.up[1]) / invDepth;
          if (Math.abs(dx) > 1.3 || py < .25 || py > 2.15) return 1;
          const head = Math.exp(-((dx / .24) ** 2 + ((py - 1.24) / .30) ** 2));
          const shoulder = Math.exp(-((dx / .48) ** 2 + ((py - .87) / .18) ** 2));
          return 1 - .36 * (head + .60 * shoulder);
        }
        for (const g of [0, warm ? 2 : 1]) for (const t of vertices[g]) {
          let polygon = t.p.map(p => {
            const d = [p[0] - cam.eye[0], p[1] - cam.eye[1], p[2] - cam.eye[2]];
            return [dot(d, cam.right), dot(d, cam.up), dot(d, cam.forward)];
          });
          if (polygon.every(v => v[2] < .065)) continue;
          if (polygon.some(v => v[2] < .065)) {
            const clipped = [];
            let prev = polygon[polygon.length - 1];
            for (const v of polygon) {
              if (v[2] > .065 !== prev[2] > .065) {
                const f = (.065 - prev[2]) / (v[2] - prev[2]);
                clipped.push(prev.map((n, k) => n + (v[k] - n) * f));
              }
              if (v[2] >= .065) clipped.push(v);
              prev = v;
            }
            polygon = clipped;
          }
          if (polygon.length < 3) continue;
          const p = t.p[0],
            b = model.palette[t.m],
            lit = .52 + .16 * (.5 + t.n[1] * .5) + Math.max(0, dot(t.n, [.61, .74, -.14])) * .31;
          const dist = (p[0] + .035) ** 2 + (p[1] - (warm ? .88 : 1.627)) ** 2 + (p[2] + .54) ** 2;
          const glow = .13 / (.25 + dist * 1.8);
          let col = b.map((n, i) => 255 * n * t.v * (lit + (.06 - i * .022) * warm + glow * [1, .68, .36][i]));
          if (t.m === 7) col = [239, 195, 133].map(v => v * (warm ? .91 : 1));
          const ps = polygon.map(proj);
          const surfaceLight = !warm && t.m === 0 && t.n[2] > .95 && p[2] < -3.39 ? shadowLight : null;
          for (let j = 1; j < ps.length - 1; j++) triangle(ps[0], ps[j], ps[j + 1], col, surfaceLight);
        }
        ctx.putImageData(buffer, 0, 0);
      }
    };
  }
  window.makeRoomRenderer = function (canvas) {
    try {
      return {
        canvas,
        renderer: glRenderer(canvas)
      };
    } catch (error) {
      const repl = canvas.cloneNode(false);
      canvas.replaceWith(repl);
      return {
        canvas: repl,
        renderer: cpuRenderer(repl)
      };
    }
  };
})();
