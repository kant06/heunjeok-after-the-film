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
    book: 17,
    face: 18, knit: 19, sleeve: 20, palm: 21, trousers: 22,
    farSleeve: 23, palmRest: 24, muslin: 25, neck: 26, curls: 27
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

  // The set stays in place when the ending changes. The two chairs run along X.
  function chair(x, direction) {
    const d = direction, wood = M.darkWood;
    box([x,.437,0], [.468,.05,.476], wood,.023);
    for (const side of [-1,1]) {
      const z = side*.195;
      for (const end of [-1,1]) {
        const foot = [x+end*.207,.001,side*.211];
        const knee = [x+end*.182,.419,z];
        rod(foot,knee,.016,.025,wood,12);
        lathe([foot[0],0,foot[2]],[[0,.014],[.012,.019],[.026,.016]],wood,12);
      }
      box([x,.39,z],[.377,.059,.026],wood);
      box([x+d*.182,.39,0],[.026,.059,.40],wood);
      rod([x-.19,.19,z],[x+.19,.19,z],.013,.013,wood);
      const post = [[x+.194*d,.435,z],[x+.209*d,.66,z],[x+.249*d,.926,z*1.09],[x+.262*d,1.018,z*1.12]];
      chain(post,[.021,.019,.020,.019],wood,16);
    }
    rod([x+.19,.196,-.19],[x+.19,.196,.19],.012,.012,wood);
    rod([x-.19,.196,-.19],[x-.19,.196,.19],.012,.012,wood);
    box([x+.22*d,.608,0],[.033,.044,.408],wood);
    box([x+.264*d,.987,0],[.052,.086,.482],wood,.016);
    box([x+.267*d,1.03,0],[.054,.012,.485],M.wood,.005);
    for (let k=-2;k<=2;k++) {
      const z = k*.071;
      chain([[x+.222*d,.62,z],[x+.23*d,.766,z*1.03],[x+.259*d,.967,z*1.1]],[.012,.009,.014],wood,12);
    }
  }
  box([0,-.066,.075],[6.60,.132,7.25],M.floor);
  box([0,2.99,.075],[6.60,.15,7.25],M.wall);
  for (const s of [-1,1]) {
    box([s*3.27,1.47,.075],[.13,2.96,7.21],M.wall);
    box([0,1.47,s*3.605+.075],[6.6,2.96,.13],M.wall);
    for (const [y,w,h] of [[.067,.05,.134],[.14,.063,.015],[2.87,.08,.102],[2.804,.042,.033]]) {
      box([s*3.20,y,.075],[w,h,7.1],M.trim);
      box([0,y,s*3.54+.075],[6.44,h,w],M.trim);
    }
  }
  // Tall sash, turned curtain pole and gently gathered linen.
  const win = .97;
  box([3.173,1.66,win],[.042,1.83,1.88],M.glass);
  for(const i of [-1,1]) {
    box([3.13,1.66,win+i*.949],[.126,1.99,.097],M.trim);
    box([3.114,1.66+i*.919,win],[.11,.071,1.90],M.trim);
    box([3.11,1.66,win+i*.47],[.07,1.81,.023],M.trim);
  }
  box([3.119,1.66,win],[.086,.061,1.84],M.trim);
  box([3.114,1.66,win],[.091,1.81,.043],M.trim);
  box([3.078,.722,win],[.25,.065,2.08],M.wood);
  rod([2.923,2.71,-.37],[2.923,2.71,2.31],.017,.017,M.metal);
  for (const s of [-1,1]) {
    const curtain = (a,b) => {
      const y=.07+b*2.64+.026*Math.sin(a*28)*(1-b);
      const z=win+s*(.56+.69*a+.12*Math.sin(b*3.14));
      const fold = a*31 + .93*Math.sin(4*b+4*a);
      return [[2.92+.051*Math.sin(fold)+.01*Math.sin(2*fold),y,z],unit([-1,.04,s*2.2*Math.cos(fold)])];
    };
    for(let i=0;i<68;i++) for(let j=0;j<16;j++){
      const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([a,b])=>curtain(a/68,b/16));
      quad(...q.map(e=>e[0]),M.muslin,q.map(e=>e[1]));
    }
  }
  box([-.76,1.06,3.565],[1.04,2.13,.055],M.darkWood);
  for(const x of [-1.3,-.22]) box([x,1.08,3.53],[.07,2.19,.105],M.trim);
  box([-.76,2.17,3.53],[1.15,.073,.10],M.trim);
  for (const y of [.56,1.57]) for(const x of [-.955,-.565]) {
    box([x,y,3.53],[.36,.838,.049],M.wood,.021);
    box([x,y,3.51],[.305,.773,.03],M.darkWood,.011);
  }
  box([-.304,.955,3.508],[.061,.155,.02],M.metal);
  oval([-.304,.976,3.475],[.039,.039,.053],M.metal);
  // Wardrobe and sideboard from the wide shot.
  function cabinet(x,w,top,doors) {
    const z=-3.103;
    box([x,(top+.115)/2,z],[w,top-.115,.532],M.darkWood);
    box([x,top-.033,z],[w+.06,.066,.6],M.wood,.014);
    box([x,top-.076,z],[w+.035,.034,.57],M.darkWood);
    box([x,.155,z],[w+.034,.059,.569],M.darkWood);
    for(const s of [-1,1]) for(const t of [-1,1])
      box([x+s*(w/2-.052),.07,z+t*.216],[.067,.14,.067],M.darkWood);
    for(let i=0;i<doors;i++){
      const xx=x+(w-.082)*((i+.5)/doors-.5);
      grain=.895+i*.036;
      box([xx,(top+.09)/2,z+.274],[(w-.096)/doors,top-.293,.032],M.wood,.007);
      box([xx,(top+.09)/2,z+.286],[(w-.096)/doors-.089,top-.387,.028],M.darkWood,.012);
      grain=1;
      oval([xx+(i%2?-1:1)*((w-.096)/doors/2-.04),top*.555,z+.31],[.018,.018,.024],M.metal,10,6);
    }
  }
  cabinet(-2.456,.982,1.927,2);

  lathe([-2.606,1.927,-3.099],[[0,.066],[.029,.11],[.119,.14],[.192,.107],[.206,.093],[.221,.104],[.22,.075]],M.ceramic);
  const sideboardStart=groups[0].length;
  cabinet(2.298,1.446,.924,3);
  for(let i=0;i<4;i++){
    box([1.995+i%2*.035,.942+i*.04,-3.055],[.342,.038,.227],i===2?M.book:M.darkWood,.004);
    box([2.005+i%2*.035,.942+i*.04,-3.048],[.317,.028,.216],M.paper,.002);
  }
  lathe([2.605,.924,-3.11],[[0,.08],[.031,.083],[.132,.086],[.193,.034],[.272,.027],[.28,.033],[.284,.02]],M.ceramic);
  for(let i=0;i<7;i++) {
    const xx=2.596+Math.cos(i*2.4)*.132, y=1.43+.09*Math.sin(i*4.7);
    chain([[2.605,1.195,-3.11],[xx,y,-3.098],[xx+.025,y-.088,-3.059]],[.003,.002,.001],M.stem);
    oval([xx+.025,y-.077,-3.059],[.019,.039,.012],M.leaf,8,6);
  }
  // Set the low cupboard beside the entrance. Its silhouette would otherwise
  // merge with the subtle shadow when viewed from the doorway.
  for(let i=sideboardStart;i<groups[0].length;i+=8){
    groups[0][i+2]=.15-groups[0][i+2];
    groups[0][i+5]*=-1;
  }
  let prevLeaf;
  for(let i=0;i<18;i++) {
    const t=i/18;
    const q=[-2.545+.685*Math.sin(t*2.07),1.983-.57*Math.pow(t,4),-2.99+.158*t];
    if(i) rod(q,prevLeaf,.003,.003,M.stem);
    prevLeaf=q;
    oval([q[0]+.027*(i%2?1:-1),q[1]-.025,q[2]],[.034,.061,.014],M.leaf,8,6);
  }
  // Table: eased plank edges, narrow apron and tapered turned legs.
  box([.107,.706,0],[1.134,.046,.833],M.wood,.009);
  box([.107,.679,0],[1.099,.017,.802],M.darkWood,.006);
  for(const x of [-.384,.598]) for(const z of [-.336,.336]) {
    lathe([x,0,z],[[0,.027],[.019,.03],[.037,.026],[.448,.036],[.463,.04],[.477,.04],[.482,.035],[.527,.038],[.534,.043],[.56,.043],[.571,.035]],M.darkWood,16);
    box([x,.617,z],[.082,.134,.082],M.darkWood,.004);
  }
  for(const x of [-.384,.598]) box([x,.627,0],[.042,.086,.654],M.darkWood);
  for(const z of [-.336,.336]) {
    box([.107,.627,z],[.973,.087,.038],M.darkWood);
    box([.107,.588,z],[.973,.012,.043],M.wood,.005);
  }
  chair(-.794,-1);
  chair(1.01,1);
  const V=[.039,.729,-.024], F=[.014,1.199,.02];
  lathe(V,[[0,.052],[.006,.059],[.012,.059],[.016,.054],[.033,.067],[.051,.079],[.072,.086],[.093,.087],[.111,.082],[.133,.069],[.158,.044],[.175,.035],[.19,.033],[.204,.036],[.209,.044],[.215,.044],[.218,.038],[.217,.032],[.204,.029],[.176,.028]],M.ceramic,56);
  oval([V[0],.91,V[2]],[.03,.009,.03],M.black);
  chain([[.038,.914,-.018],[.046,.988,-.013],[.041,1.034,.002],[.026,1.089,.014]],[.0046,.0045,.004,.0038],M.stem,12);
  function blade(origin,direction,across,length,span,bend,mat) {
    const axis=unit(direction), side=unit(across), normal=unit(cross(axis,side));
    const at=(t,s)=>{
      const petal = mat===M.petal;
      const w=span*(petal?Math.pow(Math.max(0,Math.sin(Math.PI*t*.81)),.82)*(.68+.59*t):Math.pow(Math.max(.001,Math.sin(Math.PI*t)),.83));
      const height=bend*t*t + w*(s*s*.34+.049*Math.sin(7*s+9*t));
      const tip=petal?-Math.pow(t,6)*(.016*s*s+.016*Math.exp(-s*s*14.)):0;
      return add(origin,add(mul(axis,length*t+tip),add(mul(side,w*s),mul(normal,height))));
    };
    for(let i=0;i<18;i++) for(let j=0;j<20;j++){
      const t=i/18,s=j/10-1;
      grain=mat===M.petal?1:.84+.29*t+.057*Math.cos(s*13.5+i*.07);
      quad(at(t,s),at(t+1/18,s),at(t+1/18,s+.1),at(t,s+.1),mat);
    }
    grain=1;
  }
  blade([.04,1.042,.006],[1,.55,.24],[.2,-.6,.55],.085,.022,-.014,M.leaf);
  blade([.043,.999,-.007],[-.83,.54,-.29],[.2,.52,.81],.089,.026,.023,M.leaf);
  branch=1;
  chain([[.026,1.089,.014],[.016,1.156,.016],F],[.0038,.0034,.0032],M.stem,12);
  for(let i=0;i<5;i++) {
    const a=i*TAU/5+1.28, c=Math.cos(a), s=Math.sin(a);
    blade(F,[c,s,.05+.18*c-.18*s],[-s,c,.064*Math.cos(i)],.101+i%3*.005,.032,.023+i%2*.018,M.petal);
  }
  oval(F,[.021,.021,.014],M.pollen);
  for(let i=0;i<36;i++) {
    const r=.018*Math.sqrt(i/36);
    oval(add(F,[r*Math.sin(i*2.4),r*Math.cos(i*2.4),.014]),[.003,.003,.005],M.pollen,6,4);
  }
  branch=2;
  chain([[.026,1.089,.014],[.009,1.123,.013],[-.01,1.132,.009],[-.034,1.123,.002],[-.053,1.092,-.003]],[.0038,.0036,.003,.0028,.003],M.stem,10);
  oval([-.053,1.088,-.003],[.01,.016,.011],M.stem);
  const fallen=[[-.125,.11,2.7],[.215,.154,.25],[.216,-.09,-.56],[.05,.17,1.38],[.407,.045,2.48]];
  for(const [x,z,a] of fallen) {
    const c=Math.cos(a),s=Math.sin(a);
    blade([x,.737,z],[c,0,s],[s,0,-c],.096,.039,.006,M.petal);
  }
  branch=0;


  // Sections measured on the two registered profile plates. Units here are
  // millimetres. Each row contains station, lower/upper contour, radius and
  // lateral offset. All outlines and projection textures share this origin.
  const bodyPoint = (u,v,z) => [(u-1024)*.001,(1518-v)*.000975,z*.001];
  function volume(m,axis,rows,segments=24,steps=3){
    const rings=[];
    for(let j=0;j<rows.length-1;j++) for(let k=0;k<steps;k++){
      const t=k/steps;
      const a=rows[Math.max(j-1,0)], b=rows[j], c=rows[j+1], d=rows[Math.min(j+2,rows.length-1)];
      const row=b.map((v,i)=>v+.5*t*((c[i]-a[i])+t*((2*a[i]-5*v+4*c[i]-d[i])+t*(3*(v-c[i])+d[i]-a[i]))));
      rings.push(row);
    }
    rings.push(rows[rows.length-1]);
    const hoop=rings.map(([station,lo,hi,radius,center=0],k)=>Array.from({length:segments},(_,i)=>{
      const a=TAU*i/segments, co=Math.cos(a), si=Math.sin(a);
      const f=(m===M.curls||m===M.face&&station<260)?Math.sin(i*31.71+k*1.88)*.039:0;
      const b=(lo+hi)/2+(hi-lo)*co*(.5+f);
      const z=center+Math.max(0,radius)*(1+f)*si;
      return axis==='x'?bodyPoint(station,b,z):bodyPoint(b,station,z);
    }));
    const normals=hoop.map((line,j)=>line.map((p,i)=>{
      const t=sub(hoop[Math.min(j+1,hoop.length-1)][i],hoop[Math.max(j-1,0)][i]);
      const s=sub(line[(i+1)%segments],line[(i+segments-1)%segments]);
      return unit(axis==='x'?cross(t,s):cross(s,t));
    }));
    for(let j=1;j<hoop.length;j++) for(let i=0;i<segments;i++){
      const a=(i+1)%segments, ids=[[j-1,i],[j-1,a],[j,a],[j,i]];
      quad(...ids.map(([y,x])=>hoop[y][x]),m,ids.map(([y,x])=>normals[y][x]));
    }
  }
  // Head, fringe and nape. The outer curls use the fine alpha silhouette.
  volume(M.face,'y',[
    [43,437,450,4],[63,390,533,76],[93,355,566,112],[144,319,601,132],
    [190,311,609,136],[224,315,589,131],[251,326,574,122],[274,335,552,108],
    [295,361,560,95],[305,382,544,85],[317,399,532,72],[330,423,522,61],
    [350,470,505,38],[356,485,497,7],[357,491,491,0]
  ],36);
  volume(M.curls,'y',[
    [26,437,485,24],[50,325,578,57],[110,291,642,133],[185,273,659,148],
    [233,287,643,138],[249,301,618,124],[262,314,576,106],[276,327,542,84],[285,344,444,78],
    [295,362,393,28]
  ],42);
  volume(M.neck,'y',[[226,338,455,70],[276,327,470,78],[327,286,450,75],[369,264,401,72],[403,258,370,50]]);
  volume(M.knit,'y',[
    [306,275,306,52],[329,253,351,99],[373,211,391,148],[428,174,426,181],
    [509,146,438,182],[599,111,442,168],[698,95,433,164],[764,83,430,165],
    [828,73,420,184],[884,82,394,189],[942,107,329,160],[965,155,269,101]
  ],34);
  // Far sleeve and the resting hand stay on the lap in both cuts.
  volume(M.farSleeve,'y',[[372,236,301,34,-127],[438,179,377,90,-155],[555,235,414,87,-174],
    [653,281,462,73,-188],[730,314,456,78,-179],[790,363,443,59,-164],[819,395,415,14,-157]]);
  volume(M.farSleeve,'x',[[333,733,787,37,-175],[397,712,837,72,-172],[475,752,844,66,-145],
    [536,787,857,53,-136],[566,802,861,43,-126]]);
  volume(M.palmRest,'x',[[539,835,846,15,-130],[570,825,866,47,-132],[627,831,873,46,-129],
    [659,849,888,37,-129],[681,877,896,19,-127],[684,888,892,4,-124]],18);
  // Seat, legs and shoes. The far leg is set slightly farther forwards.
  for(const far of [false,true]) {
    const z=far?-115:115;
    grain=far?.78:1;
    volume(M.trousers,'x',[
      [98,907,937,39,z*.4],[157,893,1016,124,z*.68],[278,864,1044,133,z*.74],
      [437,846,1076,111,z],[579,869,1085,102,z],[680,885,1071,99,z],
      [730,914,1025,80,z],[744,956,988,38,z]
    ]);
    volume(M.trousers,'y',[
      [886,617,647,32,z],[926,545,728,90,z],[1000,489,748,104,z],[1118,504,728,98,z],
      [1213,522,746,88,z],[1306,529,762,94,z],[1382,534,764,91,z],[1419,546,735,72,z]
    ].map(([y,a,b,r,z])=>[y,a+(far?Math.min(69,(y-884)*.25):0),b+(far?52:0),r,z]));
    volume(M.trousers,'x',[[545,1420,1499,44,z],[590,1346,1507,72,z],[688,1362,1502,70,z],
      [750,1420,1516,70,z],[837,1452,1512,62,z],[875,1473,1502,32,z],[882,1485,1493,5,z]]
      .map(([x,a,b,r,z])=>[x+(far?55:0),a,b,r,z]));
  }
  grain=1;
  branch=1;
  volume(M.sleeve,'x',[
    [167,463,507,36,136],[206,409,571,83,163],[261,396,609,104,173],
    [343,453,657,99,199],[425,515,701,82,213],[491,560,724,82,213],
    [535,577,719,73,201],[591,546,691,74,186],[655,497,637,70,166],
    [694,474,589,60,145],[739,449,527,53,132],[753,464,506,43,127],[757,478,489,30,127]
  ],32);
  volume(M.palm,'x',[
    [710,466,493,26,132],[746,432,478,29,129],[773,403,458,35,120],[810,368,446,48,109],
    [849,356,437,51,99],[877,350,430,44,92],[912,347,419,35,81],
    [935,344,393,21,72],[954,358,375,5,66]
  ],30);
  branch=2;
  volume(M.sleeve,'y',[[407,238,292,34,162],[449,218,367,94,171],[530,226,366,85,188],
    [643,235,375,77,190],[721,252,375,72,195],[763,274,349,56,196],[777,305,330,33,190]]);
  volume(M.sleeve,'x',[[253,696,734,55,196],[316,686,773,78,196],[393,676,785,78,179],
    [462,700,777,61,166],[529,712,775,54,154],[564,717,770,46,141]]);
  volume(M.palm,'x',[[536,722,766,36,145],[586,711,761,33,133],[644,683,756,49,122],
    [713,679,759,49,113],[773,682,741,33,99],[806,686,719,10,87]]);
  window.HeunjeokModel={ groups:groups.map(g=>new Float32Array(g)), palette, flower:F, fallen };
})();
