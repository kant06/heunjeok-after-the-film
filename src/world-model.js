/* A small, hand-modelled set for Traces. World units are metres, Y points up. */
(() => {
  'use strict';

  const M = {
    wall: 0,
    floor: 1,
    wood: 2,
    darkWood: 3,
    ceramic: 4,
    stem: 5,
    leaf: 6,
    petal: 7,
    pollen: 8,
    cloth: 9,
    skin: 10,
    hair: 11,
    glass: 12,
    metal: 13,
    paper: 14,
    black: 15,
    trim: 16,
    book: 17
  };
  const palette = [[.31, .29, .285], [.29, .245, .208], [.39, .30, .225], [.225, .185, .155], [.36, .31, .265], [.31, .32, .19], [.28, .32, .20], [.96, .75, .44], [.72, .49, .22], [.235, .23, .235], [.57, .445, .37], [.14, .135, .14], [.41, .46, .50], [.40, .33, .22], [.49, .44, .37], [.10, .10, .105], [.28, .26, .24], [.29, .24, .235]];
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mul = (a, s) => a.map(v => v * s);
  const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const TAU = Math.PI * 2,
    groups = [[], [], []];
  let branch = 0,
    grain = 1;
  function tri(a, b, c, mat, normals) {
    const n = normals || Array(3).fill(unit(cross(sub(b, a), sub(c, a))));
    const data = groups[branch];
    [a, b, c].forEach((p, i) => data.push(...p, ...n[i], mat, grain));
  }
  function quad(a, b, c, d, mat, ns) {
    tri(a, b, c, mat, ns && [ns[0], ns[1], ns[2]]);
    tri(a, c, d, mat, ns && [ns[0], ns[2], ns[3]]);
  }
  function box(c, dim, mat, r = .009) {
    const h = dim.map(z => z / 2);
    r = Math.min(r, ...h.map(z => z * .65));
    for (let k = 0; k < 3; k++) for (const sign of [-1, 1]) {
      const u = (k + 1) % 3,
        v = (k + 2) % 3;
      const us = [-h[u], -h[u] + r, h[u] - r, h[u]],
        vs = [-h[v], -h[v] + r, h[v] - r, h[v]];
      const point = (i, j) => {
        const p = [0, 0, 0];
        p[k] = h[k] * sign;
        p[u] = us[i];
        p[v] = vs[j];
        const core = p.map((n, l) => Math.max(-h[l] + r, Math.min(h[l] - r, n)));
        const n = unit(sub(p, core));
        return [add(c, add(core, mul(n, r))), n];
      };
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const vs0 = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
        if (sign < 0) vs0.reverse();
        quad(...vs0.map(q => q[0]), mat, vs0.map(q => q[1]));
      }
    }
  }
  function rod(a, b, ra, rb, mat, N = 10) {
    const axis = unit(sub(b, a)),
      u = unit(cross(axis, Math.abs(axis[1]) > .9 ? [1, 0, 0] : [0, 1, 0])),
      v = cross(axis, u);
    const at = i => add(mul(u, Math.cos(i * TAU / N)), mul(v, Math.sin(i * TAU / N)));
    for (let i = 0; i < N; i++) {
      const n = at(i),
        m = at(i + 1);
      quad(add(a, mul(n, ra)), add(a, mul(m, ra)), add(b, mul(m, rb)), add(b, mul(n, rb)), mat, [n, m, m, n]);
    }
  }
  function chain(ps, rs, mat, N = 8) {
    for (let i = 1; i < ps.length; i++) rod(ps[i - 1], ps[i], rs[i - 1], rs[i], mat, N);
  }
  function lathe(c, prof, mat, N = 32) {
    function at(j, i) {
      const t = i * TAU / N,
        [y, r] = prof[j],
        p = prof[Math.max(j - 1, 0)],
        q = prof[Math.min(j + 1, prof.length - 1)];
      return [add(c, [Math.cos(t) * r, y, Math.sin(t) * r]), unit([Math.cos(t) * (q[0] - p[0]), p[1] - q[1], Math.sin(t) * (q[0] - p[0])])];
    }
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) {
      const v = [at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i + 1)];
      quad(...v.map(x => x[0]), mat, v.map(x => x[1]));
    }
  }
  function oval(c, s, mat, N = 16, J = 10) {
    const pt = (j, i) => {
      const a = i * TAU / N,
        b = j * Math.PI / J - Math.PI / 2;
      const n = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
      return [add(c, n.map((v, k) => v * s[k])), unit(n.map((v, k) => v / s[k]))];
    };
    for (let j = 0; j < J; j++) for (let i = 0; i < N; i++) {
      const v = [pt(j, i), pt(j + 1, i), pt(j + 1, i + 1), pt(j, i + 1)];
      quad(...v.map(x => x[0]), mat, v.map(x => x[1]));
    }
  }
  function chair(x, z, dir) {
    const wood = M.darkWood;
    box([x, .493, z], [.52, .068, .48], wood, .025);
    for (const a of [-1, 1]) for (const b of [-1, 1]) rod([x + a * .234, .015, z + b * .213], [x + a * .196, .489, z + b * .177], .023, .031, wood, 9);
    for (const side of [-1, 1]) {
      box([x + side * .216, .412, z], [.037, .094, .405], wood);
      rod([x + side * .217, .491, z + dir * .195], [x + side * .234, 1.185, z + dir * .26], .028, .032, wood, 10);
    }
    for (const y of [.416, .235]) box([x, y, z + dir * .188], [.426, .032, .034], wood);
    box([x, 1.14, z + dir * .25], [.54, .104, .052], wood, .019);
    box([x, .64, z + dir * .204], [.455, .044, .043], wood);
    for (const d of [-.145, -.049, .049, .145]) box([x + d, .883, z + dir * .22], [.033, .48, .029], wood, .007);
  }
  // An enclosed room, finished on all four sides for free movement and turning.
  box([0, -.074, .075], [6.60, .14, 7.25], M.floor);
  box([0, 2.99, .075], [6.60, .15, 7.25], M.wall);
  box([0, 1.47, -3.53], [6.60, 2.96, .13], M.wall);
  box([0, 1.47, 3.68], [6.60, 2.96, .13], M.wall);
  for (const s of [-1, 1]) {
    box([s * 3.27, 1.47, .075], [.13, 2.96, 7.21], M.wall);
    box([s * 3.19, .079, .075], [.07, .135, 7.10], M.trim);
  }
  for (const zz of [-3.44, 3.59]) box([0, .08, zz], [6.44, .135, .07], M.trim);
  // The recessed window carries the same diffuse light that fills the film set.
  box([3.174, 1.69, -.67], [.045, 1.37, 1.64], M.glass);
  for (const zz of [-1.5, .16]) box([3.11, 1.69, zz], [.12, 1.48, .061], M.darkWood);
  for (const yy of [.982, 2.398]) box([3.11, yy, -.67], [.12, .066, 1.73], M.darkWood);
  box([3.115, 1.69, -.67], [.092, .034, 1.62], M.trim);
  box([3.115, 1.69, -.67], [.10, 1.36, .036], M.trim);
  box([3.07, .935, -.67], [.25, .067, 1.83], M.wood);
  // Closed door behind the visitor and built-in details beside it.
  box([-.76, 1.06, 3.565], [1.04, 2.13, .055], M.darkWood);
  for (const x of [-1.3, -.22]) box([x, 1.08, 3.53], [.07, 2.19, .105], M.trim);
  box([-.76, 2.17, 3.53], [1.15, .073, .10], M.trim);
  for (const yy of [.59, 1.57]) box([-.76, yy, 3.528], [.78, .70, .024], M.wood);
  oval([-.37, .955, 3.475], [.042, .041, .050], M.metal, 11, 7);
  // Sideboard, books and pottery are visible when the visitor turns around.
  box([-2.43, .91, -2.85], [.98, 1.81, .53], M.darkWood, .019);
  box([-2.43, 1.85, -2.85], [1.05, .073, .62], M.wood);
  for (const x of [-2.67, -2.19]) {
    box([x, .94, -2.566], [.451, 1.57, .039], M.wood, .015);
    box([x, .94, -2.541], [.368, 1.43, .018], M.darkWood);
  }
  for (const x of [-2.49, -2.37]) oval([x, .95, -2.505], [.018, .027, .016], M.metal, 8, 5);
  lathe([-2.56, 1.884, -2.82], [[0, .055], [.025, .079], [.13, .082], [.19, .044], [.215, .038]], M.ceramic, 20);
  box([2.25, .76, -2.87], [1.40, .075, .52], M.wood);
  for (const x of [1.69, 2.81]) for (const z of [-3.05, -2.70]) box([x, .374, z], [.061, .75, .06], M.darkWood);
  for (let i = 0; i < 3; i++) {
    grain = .90 + i * .055;
    box([2.01 + i % 2 * .023, .82 + i * .037, -2.87], [.35, .032, .23], i === 1 ? M.paper : M.book, .006);
  }
  grain = 1;
  lathe([2.57, .799, -2.88], [[0, .057], [.028, .082], [.15, .079], [.212, .033], [.264, .031]], M.ceramic, 22);
  // Desk and the two matching chairs from the film.
  box([-.08, .80, -.52], [2.04, .095, 1.06], M.wood, .022);
  for (const x of [-.98, .82]) for (const z of [-.956, -.084]) rod([x, .008, z], [x, .76, z], .045, .061, M.darkWood, 9);
  for (const x of [-.997, .837]) box([x, .706, -.52], [.061, .125, .91], M.darkWood);
  for (const z of [-.981, -.059]) box([-.08, .706, z], [1.88, .126, .062], M.wood);
  chair(.335, -1.61, -1);
  chair(-.65, .50, 1);
  // Figure seen from behind or in silhouette. Both sleeves meet their hands.
  oval([-.65, .725, .48], [.242, .29, .18], M.cloth, 22, 13);
  oval([-.64, .995, .402], [.233, .352, .165], M.cloth, 24, 14);
  oval([-.62, 1.325, .335], [.077, .124, .075], M.cloth, 14, 8);
  oval([-.62, 1.475, .34], [.132, .172, .12], M.hair, 24, 14);
  oval([-.61, 1.506, .36], [.142, .15, .129], M.hair, 22, 12);
  for (const side of [-1, 1]) {
    const x = -.66 + side * .131;
    chain([[x, .603, .42], [x, .554, .13], [x, .28, .02], [x, .08, .14]], [.09, .09, .057, .04], M.cloth, 10);
    oval([x, .055, .10], [.071, .047, .109], M.darkWood, 12, 7);
  }
  const V = [-.035, .851, -.54];
  lathe(V, [[0, .087], [.012, .123], [.035, .125], [.055, .106], [.093, .158], [.166, .196], [.231, .187], [.294, .154], [.353, .092], [.390, .063], [.404, .066], [.416, .083], [.426, .086], [.435, .080], [.434, .064], [.411, .06], [.386, .053]], M.ceramic, 48);
  oval([V[0], 1.261, V[2]], [.061, .013, .061], M.black, 20, 5);
  const F = [-.018, 1.627, -.56];
  chain([[-.04, 1.265, -.54], [-.053, 1.37, -.544], [-.048, 1.47, -.551], [-.033, 1.56, -.555], F], [.0046, .0045, .0039, .0033, .003], M.stem);
  function leaf(o, d, up, len, w, mat) {
    const u = unit(d),
      v = unit(cross(u, up)),
      normal = unit(cross(v, u));
    const rows = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const spread = w * Math.pow(Math.max(0, Math.sin(Math.PI * t)), .77);
      const rr = [];
      for (const q of [-1, 0, 1]) rr.push(add(o, add(mul(u, t * len), add(mul(v, q * spread), mul(normal, Math.sin(t * Math.PI) * .012 * (1 - Math.abs(q) * 1.6))))));
      rows.push(rr);
    }
    for (let k = 0; k < 10; k++) for (let q = 0; q < 2; q++) quad(rows[k][q], rows[k + 1][q], rows[k + 1][q + 1], rows[k][q + 1], mat);
    chain(rows.map(r => r[1]), rows.map((_, i) => .0015 * (1 - i / 13)), M.stem, 5);
  }
  leaf([-.05, 1.38, -.542], [-.9, .55, .12], [0, .4, 1], .142, .030, M.leaf);
  leaf([-.05, 1.407, -.547], [.83, .5, -.14], [0, .5, 1], .115, .026, M.leaf);
  function petal(o, u, v, n, len, width, fallen) {
    const rows = [];
    const cols = 9;
    const point = (t, q) => {
      const terminal = t ** 5 * (1 - .25 * Math.exp(-(q * q) / .037));
      const along = len * (t * (1 - t ** 4) + terminal);
      const w = width * Math.sin(Math.PI * t * .93) ** .70 * (.85 + .15 * t);
      return add(o, add(mul(u, along), add(mul(v, w * q), mul(n, (fallen ? .008 : .021) * Math.sin(Math.PI * t) - .009 * q * q * Math.sin(Math.PI * t) + .005 * t * t))));
    };
    for (let k = 0; k <= 11; k++) {
      const row = [];
      for (let j = 0; j <= cols; j++) row.push(point(k / 11, 2 * j / cols - 1));
      rows.push(row);
    }
    for (let k = 0; k < 11; k++) for (let j = 0; j < cols; j++) {
      grain = .82 + .13 * (k / 11) + .06 * Math.abs(2 * j / cols - 1);
      quad(rows[k][j], rows[k + 1][j], rows[k + 1][j + 1], rows[k][j + 1], M.petal);
    }
    grain = .87;
    for (const q of [-.42, 0, .42]) {
      const line = [];
      for (let k = 0; k <= 7; k++) line.push(add(point(.10 + .10 * k, q * (k / 8)), mul(n, .0008)));
      chain(line, line.map((_, i) => .00075 - i * .000053), M.pollen, 4);
    }
    grain = 1;
  }
  // Slightly cupped bifid petals echo the veins and the gold edge of the filmed flower.
  branch = 1;
  for (let k = 0; k < 5; k++) {
    const h = Math.PI / 2 + k * TAU / 5 + .07 * Math.sin(k);
    const u = [Math.cos(h), .88 * Math.sin(h), -.47 * Math.sin(h)];
    const v = [-Math.sin(h), .88 * Math.cos(h), -.47 * Math.cos(h)];
    petal(F, u, v, [0, .47, .88], .128 + .008 * Math.cos(k), .046, false);
  }
  oval(F, [.024, .023, .021], M.pollen, 16, 9);
  branch = 2;
  oval(F, [.011, .010, .009], M.stem, 11, 6);
  const fallen = [[-.32, -.35, .4], [-.13, -.13, 2.8], [.18, -.30, 1.5], [.36, -.52, -.48], [.08, -.61, 2.2]];
  for (const [x, z, h] of fallen) {
    petal([x, .852, z], [Math.cos(h), .035, Math.sin(h)], [-Math.sin(h), 0, Math.cos(h)], [0, 1, 0], .125, .039, true);
  }
  // Hands, gently curved fingers, overlapping cuffs and bent elbows.
  function arm(shoulder, elbow, wrist, forward, palmUp) {
    const dir = unit(forward),
      side = unit(cross(Math.abs(dir[1]) > .85 ? [0, 0, 1] : [0, 1, 0], dir));
    chain([shoulder, elbow, wrist], [.083, .068, .047], M.cloth, 14);
    oval(elbow, [.071, .074, .067], M.cloth, 15, 8);
    rod(add(wrist, mul(dir, -.021)), add(wrist, mul(dir, .016)), .049, .044, M.cloth, 14);
    const palm = add(wrist, mul(dir, .058));
    chain([wrist, palm, add(wrist, mul(dir, .105))], [.031, .045, .033], M.skin, 14);
    for (let j = 0; j < 4; j++) {
      const base = add(add(wrist, mul(dir, .091)), mul(side, (j - 1.5) * .018));
      const a = add(base, mul(dir, .04 + (j === 1 ? .007 : 0)));
      const b = add(add(a, mul(dir, .035 - (j === 3 ? .01 : 0))), [0, palmUp ? .014 : -.014, -.003]);
      chain([base, a, b], [.010, .008, .005], M.skin, 8);
      oval(b, [.005, .005, .005], M.skin, 8, 5);
    }
    const thumb = add(palm, mul(side, .032)),
      tip = add(add(thumb, mul(side, .037)), mul(dir, .054));
    rod(thumb, tip, .012, .006, M.skin, 8);
  }
  branch = 1;
  arm([-.45, 1.17, .33], [-.36, 1.02, .033], [-.145, 1.42, -.39], [.42, .7, -.59], false);
  arm([-.817, 1.16, .34], [-.72, .91, .01], [-.43, 1.04, -.27], [.66, .31, -.67], true);
  branch = 2;
  arm([-.45, 1.17, .33], [-.34, .921, -.002], [-.15, .905, -.173], [.70, .25, -.68], true);
  arm([-.817, 1.16, .34], [-.76, .944, .04], [-.56, .915, -.10], [.59, .16, -.79], false);
  window.HeunjeokModel = {
    groups: groups.map(g => new Float32Array(g)),
    palette,
    flower: F
  };
})();
