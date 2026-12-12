(() => {
  'use strict';

  const $ = id => document.getElementById(id),
    clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const eyeHeight = 1.265;
  const homes = {
    flower: [.37, 1.07],
    hand: [-.35, 1.02],
    chair: [.59, .98],
    shadow: [.49, 1.20]
  };
  const solids = [
    [-.46,.674,-.417,.417], [-1.10,-.46,-.335,.335], [.774,1.31,-.245,.245],
    [-2.99,-1.93,-3.41,-2.775], [1.54,3.05,2.925,3.56], [2.855,3.18,-.31,2.23],
    [-1.38,-.16,3.4,3.61]
  ];
  const normAngle = v => Math.atan2(Math.sin(v), Math.cos(v));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function clear(x, z) {
    return x > -3.02 && x < 3.02 && z > -3.25 && z < 3.40 && !solids.some(([l, r, t, b]) => x > l - .14 && x < r + .14 && z > t - .14 && z < b + .14);
  }
  // Find a walkable route around the table rather than cutting through furniture.
  function route(start, end) {
    const H = .19,
      mini = -3.11,
      minz = -3.33,
      W = 34,
      Z = 37;
    const pos = n => [mini + n % W * H, minz + Math.floor(n / W) * H];
    function nearest(p) {
      let best = -1,
        d = Infinity;
      for (let i = 0; i < W * Z; i++) {
        const q = pos(i),
          v = dist(q, p);
        if (v < d && clear(...q)) {
          best = i;
          d = v;
        }
      }
      return best;
    }
    const a = nearest(start),
      b = nearest(end),
      queue = [a],
      back = new Int16Array(W * Z).fill(-2);
    back[a] = -1;
    for (let j = 0; j < queue.length; j++) {
      const idx = queue[j];
      if (idx === b) break;
      const x = idx % W,
        z = Math.floor(idx / W);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const nx = x + dx,
          nz = z + dz;
        if (nx < 0 || nx >= W || nz < 0 || nz >= Z) continue;
        const k = nz * W + nx;
        if (back[k] !== -2 || !clear(...pos(k))) continue;
        if (dx && dz && (!clear(...pos(z * W + nx)) || !clear(...pos(nz * W + x)))) continue;
        back[k] = idx;
        queue.push(k);
      }
    }
    if (back[b] === -2) return null;
    const nodes = [];
    for (let i = b; i >= 0; i = back[i]) nodes.push(pos(i));
    nodes.reverse();
    nodes.push(end);
    const output = [];
    let origin = start;
    for (let i = 0; i < nodes.length;) {
      let j = i;
      for (let k = i + 1; k < nodes.length; k++) {
        const q = nodes[k],
          len = dist(q, origin);
        let free = true;
        for (let s = 1; s <= Math.ceil(len / .075); s++) {
          const u = Math.min(1, s * .075 / len);
          if (!clear(origin[0] + (q[0] - origin[0]) * u, origin[1] + (q[1] - origin[1]) * u)) {
            free = false;
            break;
          }
        }
        if (!free) break;
        j = k;
      }
      output.push(nodes[j]);
      origin = nodes[j];
      i = j + 1;
    }
    return output;
  }
  window.makeWalkRoom = function ({
    branch,
    subjectName,
    inspect,
    announce,
    exit
  }) {
    const initial = {
      x: -.286,
      z: 2.47,
      yaw: .092,
      pitch: -.153
    };
    const player = {
      ...initial
    };
    let canvas = $('walk-canvas'),
      engine = null,
      live = false,
      raf = 0,
      last = 0,
      auto = null,
      near = null,
      drag = null,
      dirty = true;
    const pins = $('walk-pins'),
      map = $('map'),
      pad = $('pad'),
      nearButton = $('nearby');
    const keys = new Set();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const heldPointers = new Map();
    function point(o) {
      if (o === 'shadow') return [.944, 1.105, -.014];
      if (o === 'chair') return [1.127, .699, .172];
      if (o === 'flower') return branch() === 'a' ? [.014, 1.199, .02] : [.25, .747, .143];
      return branch() === 'a' ? [-.167, 1.084, .134] : [-.34, .782, .167];
    }
    function basis() {
      const y = player.yaw,
        p = player.pitch,
        cy = Math.cos(y),
        sy = Math.sin(y),
        cp = Math.cos(p),
        sp = Math.sin(p);
      return {
        eye: [player.x, eyeHeight, player.z],
        forward: [sy * cp, sp, -cy * cp],
        right: [cy, 0, sy],
        up: [-sy * sp, cp, cy * sp],
        lens: Math.min(2.54, 1.79 * canvas.clientWidth / Math.max(1, canvas.clientHeight))
      };
    }
    function project(pt, cam, W, H) {
      const q = pt.map((v, i) => v - cam.eye[i]);
      const dot = k => q.reduce((a, v, i) => a + v * cam[k][i], 0);
      const z = dot('forward');
      return [W * .5 + dot('right') / z * cam.lens * H * .5, H * .5 - dot('up') / z * cam.lens * H * .5, z];
    }
    function updateMap() {
      const c = map.getContext('2d');
      const w = map.width,
        h = map.height;
      c.clearRect(0, 0, w, h);
      const unit = 11.1,
        ox = w / 2,
        oz = h / 2;
      const at = (x, z) => [ox + x * unit, oz + z * unit];
      c.strokeStyle = '#a89b83';
      c.lineWidth = 1;
      c.strokeRect(...at(-3.2, -3.48), 6.40 * unit, 7.07 * unit);
      for (const [i, [l, r, t, b]] of solids.entries()) {
        c.fillStyle = i === 0 ? '#a48b64' : '#645c52';
        c.fillRect(...at(l, t), (r - l) * unit, (b - t) * unit);
      }
      const [x, y] = at(player.x, player.z);
      c.save();
      c.translate(x, y);
      c.rotate(player.yaw);
      c.fillStyle = 'rgba(233,193,125,.21)';
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 16, -2.07, -1.07);
      c.closePath();
      c.fill();
      c.fillStyle = '#f4d9a6';
      c.beginPath();
      c.arc(0, 0, 3, 0, 7);
      c.fill();
      c.restore();
    }
    for (const key of Object.keys(homes)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.sceneObject = key;
      b.className = 'walk-pin walk-pin-' + key;
      const dot = document.createElement('i');
      dot.className = 'pin-dot';
      const label = document.createElement('span');
      label.className = 'pin-tag';
      b.append(dot, label);
      b.addEventListener('click', () => approach(key));
      pins.append(b);
    }
    function paint() {
      if (!live || !engine) return;
      const W = canvas.clientWidth,
        H = canvas.clientHeight;
      if (W < 1 || H < 1) return;
      const cam = basis();
      engine.draw(cam, branch(), W, H, !!(drag || keys.size || auto));
      const [glowX, glowY, depth] = project(point('flower'), cam, W, H);
      const visibleGlow = depth > .2 && glowX > -50 && glowX < W + 50 && glowY > -50 && glowY < H + 50;
      pins.style.setProperty('--glow-alpha', visibleGlow ? branch() === 'a' ? '.5' : '.15' : '0');
      if (visibleGlow) {
        pins.style.setProperty('--glow-x', glowX + 'px');
        pins.style.setProperty('--glow-y', glowY + 'px');
        pins.style.setProperty('--glow-size', clamp(H * cam.lens * .33 / depth, 48, 465) + 'px');
      }
      let closest = null,
        distance = Infinity;
      for (const b of pins.children) {
        const k = b.dataset.sceneObject;
        if (k === 'shadow' && branch() === 'b') {
          b.hidden = true;
          continue;
        }
        const target = point(k);
        const [x, y, z] = project(target, cam, W, H);
        const d = dist([player.x, player.z], [target[0], target[2]]);
        const range = k === 'shadow' ? 6.5 : 5.6;
        b.hidden = z < .12 || x < 22 || x > W - 22 || y < 24 || y > H - 70 || d > range || !!auto;
        b.style.left = x.toFixed(2) + 'px';
        b.style.top = y.toFixed(2) + 'px';
        const name = subjectName(k);
        if (b.lastChild.textContent !== name) b.lastChild.textContent = name;
        b.setAttribute('aria-label', 'Walk to the ' + name.toLowerCase());
        if (!b.hidden && Math.abs(x - W / 2) < W * .27 && d < 1.35 && d < distance) {
          closest = k;
          distance = d;
        }
      }
      near = closest;
      nearButton.hidden = !near || !!auto;
      if (near) nearButton.textContent = 'Explore the ' + subjectName(near).toLowerCase() + ' · E';
      updateMap();
    }
    function turnAt(v, amount) {
      const dx = v[0] - player.x,
        dy = v[1] - eyeHeight,
        dz = v[2] - player.z;
      player.yaw += normAngle(Math.atan2(dx, -dz) - player.yaw) * amount;
      player.pitch += (Math.atan2(dy, Math.hypot(dx, dz)) - player.pitch) * amount;
    }
    function move(x, z) {
      const steps = Math.max(1, Math.ceil(Math.hypot(x, z) / .075));
      const dx = x / steps,
        dz = z / steps;
      for (let i = 0; i < steps; i++) {
        if (clear(player.x + dx, player.z)) player.x += dx;
        if (clear(player.x, player.z + dz)) player.z += dz;
      }
    }
    function loop(t) {
      raf = 0;
      if (!live) return;
      const dt = Math.min(.5, (t - (last || t)) / 1000);
      last = t;
      let active = false;
      if (auto) {
        active = true;
        const job = auto;
        let travel = dt * 2.15;
        while (job.path.length && travel > 0) {
          const [x, z] = job.path[0],
            dx = x - player.x,
            dz = z - player.z,
            length = Math.hypot(dx, dz);
          if (length < .008) {
            job.path.shift();
            continue;
          }
          const step = Math.min(length, travel);
          move(dx * step / length, dz * step / length);
          travel -= step;
          if (step >= length - .001) job.path.shift();
        }
        turnAt(point(job.key), 1 - Math.exp(-dt * 8));
        if (!job.path.length) {
          job.hold += dt;
          if (job.hold > .23) {
            auto = null;
            paint();
            inspect(job.key);
            return;
          }
        }
      } else if (keys.size) {
        let f = Number(keys.has('w')) - Number(keys.has('s')),
          s = Number(keys.has('d')) - Number(keys.has('a'));
        const d = Math.hypot(f, s);
        if (d) {
          f /= d;
          s /= d;
          const y = player.yaw;
          move((Math.sin(y) * f + Math.cos(y) * s) * dt * 1.38, (-Math.cos(y) * f + Math.sin(y) * s) * dt * 1.38);
          active = true;
        }
      }
      if (active || dirty) {
        paint();
        dirty = false;
      }
      if (active) raf = requestAnimationFrame(loop);else last = 0;
    }
    function request() {
      dirty = true;
      if (live && !raf) raf = requestAnimationFrame(loop);
    }
    function cancel() {
      auto = null;
    }
    function approach(k) {
      if (!live) return;
      cancel();
      const path = route([player.x, player.z], homes[k]);
      if (reduced.matches || !path) {
        [player.x, player.z] = homes[k];
        turnAt(point(k), 1);
        paint();
        inspect(k);
        return;
      }
      auto = {
        key: k,
        path,
        hold: 0
      };
      keys.clear();
      announce(k === 'shadow' && branch() === 'b'
        ? 'Walking to where the shadow was.'
        : 'Walking to the ' + subjectName(k).toLowerCase() + '.');
      request();
    }
    function bindCanvas() {
      canvas.addEventListener('pointerdown', e => {
        if (!live || e.button !== 0) return;
        cancel();
        drag = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY
        };
        canvas.setPointerCapture(e.pointerId);
        canvas.focus({
          preventScroll: true
        });
      });
      canvas.addEventListener('pointermove', e => {
        if (!live || !drag || e.pointerId !== drag.id) return;
        player.yaw += .0043 * (drag.x - e.clientX);
        player.pitch = clamp(player.pitch + .0039 * (e.clientY - drag.y), -.93, .90);
        drag.x = e.clientX;
        drag.y = e.clientY;
        request();
      });
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, () => {
        drag = null;
        request();
      });
    }
    function nameKey(e) {
      return {
        KeyW: 'w',
        ArrowUp: 'w',
        KeyS: 's',
        ArrowDown: 's',
        KeyA: 'a',
        ArrowLeft: 'a',
        KeyD: 'd',
        ArrowRight: 'd'
      }[e.code];
    }
    addEventListener('keydown', e => {
      if (!live || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
      const k = nameKey(e);
      if (k) {
        e.preventDefault();
        cancel();
        keys.add(k);
        request();
      } else if (e.code === 'KeyE' && !e.repeat && near) {
        e.preventDefault();
        inspect(near);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (auto) {
          cancel();
          request();
        } else exit();
      }
    });
    addEventListener('keyup', e => {
      const k = nameKey(e);
      if (k && keys.delete(k)) request();
    });
    function clearInput() {
      keys.clear();
      heldPointers.clear();
      drag = null;
      request();
    }
    addEventListener('blur', clearInput);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearInput();
    });
    for (const el of pad.querySelectorAll('button')) {
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        cancel();
        el.setPointerCapture(e.pointerId);
        heldPointers.set(e.pointerId, el.dataset.key);
        keys.add(el.dataset.key);
        request();
      });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, e => {
        keys.delete(heldPointers.get(e.pointerId));
        heldPointers.delete(e.pointerId);
        request();
      });
      el.addEventListener('click', e => {
        if (e.detail === 0 && live) {
          keys.add(el.dataset.key);
          request();
          setTimeout(() => { keys.delete(el.dataset.key); request(); }, 170);
        }
      });
    }
    $('walk-objects').addEventListener('click', e => {
      const b = e.target.closest('[data-walk]');
      if (b) approach(b.dataset.walk);
    });
    nearButton.addEventListener('click', () => {
      if (near) inspect(near);
    });
    $('reset-position').addEventListener('click', () => {
      cancel();
      Object.assign(player, initial);
      request();
      announce('Back at the entrance.');
    });
    new ResizeObserver(request).observe($('room'));
    function refresh() {
      if (!live) return;
      for (const button of $('walk-objects').querySelectorAll('[data-walk]')) {
        const k = button.dataset.walk;
        button.textContent = k === 'shadow' && branch() === 'b' ? 'Shadow’s place' : subjectName(k);
      }
      request();
    }
    return {
      open() {
        live = true;
        $('room').scrollTop = 0;
        canvas.hidden = false;
        pins.hidden = false;
        if (!engine) {
          const r = window.makeRoomRenderer(canvas, request);
          engine = r.renderer;
          canvas = r.canvas;
          canvas.hidden = false;
          bindCanvas();
        }
        canvas.focus({
          preventScroll: true
        });
        refresh();
      },
      close() {
        live = false;
        cancel();
        clearInput();
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
        canvas.hidden = true;
        pins.hidden = true;
      },
      refresh,
      suspend: clearInput,
      approach
    };
  };
})();
