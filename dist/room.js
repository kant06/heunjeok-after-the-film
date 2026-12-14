(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = new URL(document.currentScript.dataset.base, document.baseURI);
  const local = location.protocol === 'file:';
  const url = name => new URL('assets/art/' + name + '.webp',root).href;
  const narrow = matchMedia('(max-aspect-ratio:1/1),(max-width:710px) and (min-height:601px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const gallery=$('gallery'), world=$('world'), points=$('points'), note=$('thought');
  // A single nodal point. The front face uses the original film framing,
  // pitched down 18 degrees. The 2px overscan hides subpixel corner seams.
  function makePanorama(world, points, url, reducedMotion) {
    const viewport = document.getElementById('sphere');
    const cube = document.getElementById('cube');
    const reset = document.getElementById('centerView');
    const hint = document.getElementById('turnHint');
    const turn = Math.PI * 2, tilt = Math.PI / 10;
    const wrap = n => n - turn * Math.floor((n + Math.PI) / turn);
    const limit = a => Math.min(Math.PI / 2, Math.max(-Math.PI / 2, a));
    const sides = ['rotateY(0deg)', 'rotateY(-90deg)', 'rotateY(180deg)',
                   'rotateY(90deg)', 'rotateX(-90deg)', 'rotateX(90deg)'];
    const images = new Map();
    let targets = [], active = false, presented = '', first = true;
    let yaw = 0, pitch = -tilt, width, height, lens, drag, animation, showHint;
    let startYaw, startPitch, moved = false;
    const keys = new Set();

    function preload(id) {
      if (!images.has(id)) {
        const faces = sides.map((orientation, index) => {
          const img = new Image();
          const family = id === 'b' && (index === 2 || index === 4) ? 'a' : id;
          img.alt = '';
          img.draggable = false;
          img.style.transform = `var(--camera) ${orientation} translateZ(-640px)`;
          img.src = url('views/' + family + index);
          return img;
        });
        images.set(id, faces);
      }
      return images.get(id);
    }

    // Rotate both the artwork and the DOM targets about the seated viewer.
    // Objects behind the eye must not reflect into the forward hemisphere.
    function render() {
      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      const sp = Math.sin(pitch), cp = Math.cos(pitch);
      cube.style.setProperty('--camera', `translateZ(${lens}px) rotateX(${pitch}rad) rotateY(${yaw}rad) rotateX(${tilt}rad)`);
      targets.forEach(([x, y, z], i) => {
        const forward = x * sy + z * cy;
        const depth = forward * cp + y * sp;
        const left = width / 2 + lens * (x * cy - z * sy) / depth;
        const top = height / 2 - lens * (y * cp - forward * sp) / depth;
        const button = points.children[i];
        button.hidden = depth <= 0.001 || left < 0 || top < 0 || left > width || top > height;
        if (!button.hidden) {
          button.style.left = left + 'px';
          button.style.top = top + 'px';
        }
      });
      const offset = Math.abs(wrap(yaw - startYaw)) + Math.abs(pitch - startPitch);
      reset.hidden = offset < .025 && document.activeElement !== reset;
      reset.style.setProperty('--bearing', -yaw + 'rad');
      if (offset > .04) hint.hidden = true;
    }
    function resize() {
      if (!active) return;
      width = world.clientWidth;
      height = world.clientHeight;
      // Preserve the front composition at both phone and desktop proportions.
      lens = Math.min(Math.max(width * .50, height * .385), width * .81);
      lens = Math.max(lens, height * .32);
      cube.style.perspective = lens + 'px';
      render();
    }
    function stop() {
      cancelAnimationFrame(animation);
      keys.clear();
      if (drag && world.hasPointerCapture(drag.id)) world.releasePointerCapture(drag.id);
      drag = null;
      world.classList.remove('moving');
    }
    function close() {
      stop();
      active = false;
      clearTimeout(showHint);
      hint.hidden = reset.hidden = viewport.hidden = true;
      world.classList.remove('immersive');
    }
    function open(id, coords, fresh) {
      const faces = preload(id);
      if (presented !== id) {
        cube.replaceChildren(...faces);
        presented = id;
      }
      // The actor's lap is also part of the sphere in A and C.
      targets = coords.map(([u,v], i) => {
        if (i === 1 && id !== 'b') return [.52,-1,.30];
        const x = 2 * (u - .5), y = (.5 - v) * 9 / 8;
        return [x, y * Math.cos(tilt) - Math.sin(tilt), Math.cos(tilt) + y * Math.sin(tilt)];
      });
      if (fresh) {
        startYaw = world.clientWidth < world.clientHeight ? (id === 'b' ? -.17 : -.115) : 0;
        startPitch = -tilt;
        yaw = startYaw;
        pitch = startPitch;
      }
      active = true;
      viewport.hidden = false;
      world.classList.add('immersive');
      resize();
      if (first) {
        first = false;
        hint.hidden = false;
        showHint = setTimeout(() => { hint.hidden = true; }, 4400);
      }
    }
    function center() {
      if (!active) return;
      stop();
      const fromYaw = yaw, fromPitch = pitch, delta = wrap(startYaw - yaw);
      const start = performance.now();
      const tick = time => {
        if (!active) return;
        const k = reducedMotion.matches ? 1 : Math.min(1, (time-start)/520);
        const ease = k*k*(3-2*k);
        yaw = wrap(fromYaw + delta * ease);
        pitch = fromPitch + (startPitch - fromPitch) * ease;
        if (k === 1 && document.activeElement === reset) viewport.focus({preventScroll:true});
        render();
        if (k < 1) animation = requestAnimationFrame(tick);
      };
      tick(start);
    }
    reset.onclick = center;
    world.addEventListener('pointerdown', e => {
      if (!active || !e.isPrimary || e.button !== 0) return;
      stop();
      moved = false;
      drag = {id:e.pointerId, x:e.clientX, y:e.clientY, yaw, pitch};
    });
    world.addEventListener('pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (!e.buttons) { stop(); return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!moved && Math.hypot(dx,dy) < 4) return;
      if (!moved) {
        moved = true;
        world.setPointerCapture(e.pointerId);
        world.classList.add('moving');
      }
      const speed = Math.max(.0018, 1 / lens);
      yaw = wrap(drag.yaw - dx * speed);
      pitch = limit(drag.pitch + dy * speed);
      if (Math.abs(pitch) === Math.PI/2) {
        drag.pitch = pitch;
        drag.y = e.clientY;
      }
      render();
    });
    function endDrag(e) {
      if (drag && e.pointerId === drag.id) stop();
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    world.addEventListener('lostpointercapture', e => {
      if (e.target === world) endDrag(e);
    });
    world.addEventListener('click', e => {
      if (active && moved && e.detail) e.stopPropagation();
    }, true);
    window.addEventListener('blur', stop);
    function rotate(dt) {
      yaw = wrap(yaw + (keys.has('ArrowRight') - keys.has('ArrowLeft')) * dt);
      pitch = limit(pitch + (keys.has('ArrowUp') - keys.has('ArrowDown')) * dt);
      render();
    }
    function key(e) {
      if (e.key === 'Home') { e.preventDefault(); center(); return; }
      if (!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.key)) return;
      e.preventDefault();
      if (!active || e.repeat || drag) return;
      if (keys.size) { keys.add(e.key); return; }
      stop();
      keys.add(e.key);
      rotate(.075);
      let last = performance.now();
      function tick(now) {
        if (!active || !keys.size) return;
        rotate(Math.min(.05, (now-last)/1000) * 1.34);
        last = now;
        animation = requestAnimationFrame(tick);
      }
      animation = requestAnimationFrame(tick);
    }
    window.addEventListener('keyup', e => keys.delete(e.key));
    return { open, close, resize, stop, key, preload };
  }
  const panorama=makePanorama(world,points,url,still);
  let freshView=false;
  const labels=['Flower','Hand','Empty chair','Faint shadow'];
  const subjects=['flower','hand','chair','shadow'];
  const shadowText='When a loss is too hard to accept, the mind can put what is gone back in its usual place. The shadow is faint because that place is empty. Its shape is left open. It could be a person, an animal, a memory.';
  const stories={
    a:{
      desc:'Both hands rest on the knees. All five petals are still attached. A dark shape lingers beside the empty chair.',
      wide:[[.74,.292],[.535,.643],[.865,.704],[.85,.381]],
      table:'A1',near:[[.439,.142],[.172,.68],[.627,.344],[.545,.151]],
      detail:[['A1',.34,.255,1.21],['A3',.712,.433,1.36],['a',.856,.57,1.69],['a',.855,.412,2]],
      texts:[
        'The flower holds the time spent with someone or something dear. The hand draws back. All five petals stay in place, as if the memory could be kept from changing.',
        'The hand settles back on the knee and slowly closes. Sometimes the first response to loss is to draw away, even from a memory we want to keep.',
        'There are still two chairs at the table. The space across the table has kept the shape of an ordinary day, long after that day has passed.',
        shadowText]
    },
    b:{
      desc:'One hand steadies the stem while the other eases a petal back into place. A soft dark shape lingers above the empty chair.',
      wide:[[.74,.292],[.646,.449],[.865,.705],[.85,.381]],
      table:'B4',near:[[.439,.142],[.433,.503],[.632,.35],[.545,.151]],
      detail:[['B5',.343,.26,1.21],['B4',.32,.435,1.34],['b',.857,.58,1.72],['b',.851,.417,2.05]],
      texts:[
        'The flower stands for time spent together. All five petals are back in place. Look closely at the lower left one. A faint crease marks where it came away.',
        'One hand steadies the stem. The other fits a petal back into the gap. In that careful gesture is a wish to hold on to memories of what once mattered.',
        'The flower has its familiar outline again. The empty chair across from it shows what the hands could never put back.',
        shadowText]
    },
    c:{
      desc:'The hands rest on the knees. Light from five fallen petals reaches the walls. The chair is empty and the shadow has lifted.',
      wide:[[.751,.557],[.528,.655],[.86,.703],[.851,.378]],
      table:'C8',near:[[.426,.651],[.725,.754],[.62,.383],[.51,.161]],
      detail:[['C8',.358,.72,1.16],['c',.517,.60,2.5],['c',.851,.578,1.77],['c',.849,.407,1.97]],
      texts:[
        'All five petals have fallen. Their light reaches further now, across the table and onto the walls. The time spent together has changed its shape, and some of it is still here.',
        'The hand leaves the fallen petal where it landed and comes to rest on the knee. Letting the flower change leaves room to see the light it still gives.',
        'Light reaches the seat across the table. The chair is as empty as before. This time the person facing it can look directly at the space that remains.',
        'The shadow once gave a shape to what was gone. A person, an animal, a memory. As the loss becomes possible to face, the shape fades. The light stays.']
    }
  };
  const route=()=> {
    const q=new URLSearchParams(location.search).get('ending');
    if(Object.hasOwn(stories,q))return q;
    const end=location.pathname.match(/\/([abc])(?:\/index\.html|\/)?$/);
    return end?end[1]:document.documentElement.dataset.room;
  };
  let id=route(),mode='room',before='room',object=0,quiet=false,displayed='',pending=0;
  let frame,x=0,y=0,pointer=null,lastButton=null,timer;
  let drafts={};
  const storeKey='heunjeok.room.notes.v2';
  try{
    drafts=JSON.parse(sessionStorage.getItem(storeKey))||{};
    const prior=JSON.parse(sessionStorage.getItem('heunjeok.room.note.v1'));
    if(prior?.drafts)for (const [k,value] of Object.entries(prior.drafts)){
      const key=({a:'b',b:'c'}[k[0]])+k.slice(1);
      if(typeof value==='string'&&!(key in drafts))drafts[key]=value;
    }
  }catch{}
  const noteKey=()=>id+'.'+subjects[object];
  const label=i=>id==='c'&&i===0?'Petals':i===3&&id==='c'?'Shadow':labels[i];
  function notify(t){$('message').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('message').textContent='',2600)}
  // The only request with draft content is initiated by an explicit Post click.
  const api = new URL('api/thoughts', root);
  const postButton = $('post'), list = $('sharedList'), more = $('older');
  const threads = new Map();
  const own = new Map();
  const ownershipKey = id => 'traces.thought.delete.' + id;
  function remember(id, token) {
    if (token) own.set(id, token); else own.delete(id);
    try {
      if (token) localStorage.setItem(ownershipKey(id), token);
      else localStorage.removeItem(ownershipKey(id));
    } catch {}
  }
  function authorToken(id) {
    try { return localStorage.getItem(ownershipKey(id)) || own.get(id); }
    catch { return own.get(id); }
  }
  function saveDraft(key, value) {
    drafts[key] = value;
    try { sessionStorage.setItem(storeKey, JSON.stringify(drafts)); } catch {}
  }
  function currentThread() {
    const key = noteKey();
    if (!threads.has(key)) threads.set(key, {
      key, topic: {room:id, object:subjects[object]}, items:[], next:null,
      pending:false, notice:'', error:'', loadId:0, loading:false
    });
    return threads.get(key);
  }
  const visible = t => mode === 'detail' && t.key === noteKey();
  function composer(t) {
    if (!visible(t)) return;
    const blank = !/[^\s\p{Cf}]/u.test(note.value);
    postButton.disabled = local || t.pending || blank || note.value.length > 4000;
    postButton.textContent = t.pending ? 'Posting…' : 'Post anonymously';
    $('state').textContent = local ? 'Offline draft' : 'Private until posted';
    $('postStatus').textContent = t.notice;
  }
  note.addEventListener('input', () => {
    const t = currentThread();
    saveDraft(t.key, note.value);
    t.notice = '';
    composer(t);
  });
  async function request(method, payload) {
    const target = new URL(api);
    const options = {method, cache:'no-store', signal:AbortSignal.timeout(15000)};
    if (method === 'GET') target.search = new URLSearchParams(payload);
    else {
      options.headers = {'Content-Type':'application/json'};
      options.body = JSON.stringify(payload);
    }
    const result = await fetch(target, options);
    if (!result.ok) throw Object.assign(new Error('Request failed'), {status:result.status});
    return result.json();
  }
  // Inline confirmation also works when a webview blocks native dialogs.
  function deletionControls(t, id, token) {
    const actions = document.createElement('div');
    actions.className = 'thoughtActions';
    function add(label, onClick) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.disabled = !!t.deleting;
      button.onclick = onClick;
      actions.append(button);
      return button;
    }
    function ask(confirming) {
      if (t.deleting || !visible(t)) return;
      t.confirmId = confirming ? id : null;
      t.deleteError = null;
      renderThread(t);
      list.querySelector('[data-owner-id="' + id + '"] button')?.focus({preventScroll:true});
    }
    actions.dataset.ownerId = id;
    if (t.deleting === id) {
      actions.setAttribute('role', 'status');
      actions.textContent = 'Deleting…';
    } else if (t.confirmId === id) {
      // Cancel occupies the old Delete position so a double tap cannot confirm.
      add('Cancel', () => ask(false));
      add('Confirm delete', () => deleteThought(t, id, token)).className = 'confirmDelete';
    } else {
      add('Delete', () => ask(true)).setAttribute('aria-label', 'Delete your thought');
    }
    if (t.deleteError === id) {
      const error = document.createElement('span');
      error.setAttribute('role', 'alert');
      error.textContent = 'Could not confirm deletion. Refresh or try again.';
      actions.append(error);
    }
    return actions;
  }
  async function deleteThought(t, id, token) {
    if (!visible(t) || t.confirmId !== id || t.deleting) return;
    t.confirmId = null;
    t.deleting = id;
    t.notice = '';
    composer(t);
    renderThread(t);
    try {
      const result = await request('POST', {...t.topic, action:'delete', id, token});
      if (result?.ok !== true) throw new Error('Deletion was not confirmed');
      // Never let a list request started before deletion put the row back.
      ++t.loadId;
      t.loading = false;
      remember(id, null);
      t.items = t.items.filter(entry => entry.id !== id);
      t.notice = 'Thought deleted.';
      if (visible(t)) notify(t.notice);
    } catch {
      // A 404 may also indicate a missing route or a mismatched key.
      t.deleteError = id;
    } finally {
      t.deleting = null;
      composer(t);
      renderThread(t);
    }
  }
  function renderThread(t) {
    if (!visible(t)) return;
    list.replaceChildren();
    for (const item of t.items) {
      const li = document.createElement('li'), body = document.createElement('p');
      body.dir = 'auto';
      body.textContent = item.text;
      li.append(body);
      const token = authorToken(item.id);
      if (token) li.append(deletionControls(t, item.id, token));
      list.append(li);
    }
    more.hidden = !t.next;
    more.disabled = t.loading;
    $('refresh').disabled = t.loading;
    $('loadState').textContent = t.error || (t.loading ? 'Loading…' : t.items.length ? '' : 'No thoughts shared yet.');
  }
  async function loadThread(t, before = null) {
    if (local) return;
    const seq = ++t.loadId;
    t.loading = true;
    t.error = '';
    renderThread(t);
    try {
      const page = await request('GET', before ? {...t.topic, before} : t.topic);
      if (seq !== t.loadId) return;
      if (!Array.isArray(page.items)) throw new Error('Invalid response');
      t.items = before ? t.items.concat(page.items) : page.items;
      t.next = page.next;
    } catch {
      if (seq === t.loadId) t.error = 'Could not load thoughts. Try refreshing.';
    } finally {
      if (seq === t.loadId) { t.loading = false; renderThread(t); }
    }
  }
  $('refresh').onclick = () => loadThread(currentThread());
  more.onclick = () => { const t = currentThread(); loadThread(t, t.next); };
  postButton.onclick = async () => {
    const t = currentThread(), value = note.value, text = value.trim();
    if (t.pending || postButton.disabled || !text) return;
    // Retrying a failed upload of the same draft reuses a private, per-post key.
    if (t.retry?.text !== text) t.retry = {text, token:crypto.randomUUID()};
    const {token} = t.retry;
    t.pending = true;
    t.notice = '';
    composer(t);
    try {
      const {item} = await request('POST', {...t.topic, text, token});
      if (!Number.isSafeInteger(item?.id) || item.text !== text) throw new Error('No confirmation');
      remember(item.id, token);
      t.retry = null;
      // People can keep typing or move to another object during this request.
      if (drafts[t.key] === value) {
        saveDraft(t.key, '');
        if (visible(t)) note.value = '';
      }
      t.notice = 'Posted anonymously.';
      t.items = [item, ...t.items.filter(old => old.id !== item.id)];
      renderThread(t);
      loadThread(t);
    } catch (e) {
      t.notice = e.status === 429 ? 'Please wait a minute before posting again.' :
        'Could not confirm your post. Your draft is here. Try again.';
    } finally {
      t.pending = false;
      composer(t);
    }
  };
  function openThread() {
    const t = currentThread();
    t.confirmId = null;
    note.value = drafts[t.key] || '';
    t.notice = '';
    composer(t);
    $('shared').hidden = local;
    loadThread(t);
  }
  function place(){
    const W=gallery.clientWidth,H=gallery.clientHeight,mobile=narrow.matches,ratio=16/9;
    let w,h,l,t,blend=0;
    if(mode==='room'){
      w=mobile?Math.min(1.53*W,.92*H):Math.max(W*1.018,Math.min(W*1.105,H*ratio));
      h=w/ratio;l=mobile?W*.5-w*.65:(W-w)*.83;t=(mobile?.495:.5)*H-h*.5;
      blend=mobile?14:t>2?9:0;
    }else if(mode==='table'){
      w=mobile?Math.min(W*1.28,Math.max(W*1.14,H*.585)):Math.max(W,Math.min(W*1.04,H*ratio));
      h=w/ratio;
      const focus=id==='b'?.398:id==='c'?.414:.456;
      l=clamp(.5*W-w*(mobile?focus:.46),W-w,0);
      t=(mobile?.447:.485)*H-h*.5;blend=t>2?10:0;
    }else {
      const [,cx,cy,z]=stories[id].detail[object];
      const pair=id==='b'&&object===1;
      const flower=object===0;
      if(flower){
        // Give the smaller bloom its own framing without pushing it underneath the reading panel.
        const base=mobile?clamp(H*.7,W*1.28,W*1.6):clamp(H*ratio,W,1.2*W);
        w=base*z;
      }else{
        w=mobile?(pair?Math.min(W*1.95,Math.max(W*1.36,H*.84)):Math.max(W*1.64,H*.85)*z*.94):Math.max(W,H*ratio)*z;
      }
      h=w/ratio;
      l=clamp(W*(mobile?.5:.67)-w*cx,W-w,(pair||flower)&&!mobile?W*.35:0);
      t=mobile?clamp(H*(pair?.253:.227)-h*cy,Math.min(0,H*.408-h),0):clamp(H*.473-h*cy,H-h,0);
      if(flower&&mobile)t=H*(id==='c'?.26:.225)-h*cy;
      blend=flower?(mobile?9:6):mobile?3:0;
    }
    frame={w,h,l,t,W,H};
    for(const [k,v] of Object.entries({w,h,l,t}))world.style.setProperty('--'+k,v+'px');
    world.style.setProperty('--soft',blend+'%');pan(0,0);
    panorama.resize();
  }
  function pan(a,b){
    const {w,h,l,t,W,H}=frame;
    x=clamp(a,Math.min(0,W-w-l),Math.max(0,-l));y=clamp(b,Math.min(0,H-h-t),Math.max(0,-t));
    world.style.setProperty('--x',x+'px');world.style.setProperty('--y',y+'px')
  }
  function paint(name){
    const next=url(name),version=++pending;
    const swap=()=>{
      if(version!==pending)return;
      place();
      $('still').src=next;$('still').alt=mode==='detail'?$('object').textContent+' · '+stories[id].texts[object]:stories[id].desc;
      $('wash').style.backgroundImage='url("'+next+'")';
      if(mode==='table'){
        panorama.open(id,stories[id].near,freshView);
        freshView=false;
      }
      displayed=name;world.classList.remove('change');
    };
    if(!displayed||still.matches||displayed===name)return swap();
    world.classList.add('change');
    const picture=new Image();picture.src=next;
    const faces=mode==='table'?panorama.preload(id):[];
    const ready=[picture,...faces].map(img=>img.decode().catch(()=>{}));
    Promise.all([...ready,new Promise(resolve=>setTimeout(resolve,260))]).then(swap);
  }
  function read(i,trigger){
    if(mode!=='detail'){before=mode;lastButton=trigger}
    object=i;mode='detail';draw();$('reading').scrollTop=0;
    if(!trigger?.closest('#subjects'))$('leave').focus({preventScroll:true});
  }
  function closeReading(){
    mode=before;draw();
    const btn=points.querySelector('[data-object="'+object+'"]');
    (before==='table'?$('subjects').children[object]:btn||lastButton||$('home')).focus({preventScroll:true})
  }
  function draw(){
    if(mode!=='table')panorama.close();
    document.documentElement.dataset.room=id;gallery.dataset.view=mode;
    const room=mode==='room',detail=mode==='detail',data=stories[id];
    $('intro').hidden=!room;$('dock').hidden=!room;$('back').hidden=mode!=='table';
    $('reading').hidden=!detail;$('subjects').hidden=room;points.hidden=detail;
    const coords=room?data.wide:data.near;
    for (const link of $('rooms').children) {
      if(link.dataset.id===id)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current')
    }
    for(let i=0;i<4;i++){
      const p=points.children[i],button=$('subjects').children[i],word=label(i);
      p.hidden=false;
      p.style.left=coords[i][0]*100+'%';p.style.top=coords[i][1]*100+'%';
      p.firstChild.textContent=word;p.setAttribute('aria-label',word);
      button.textContent=word;button.setAttribute('aria-pressed',String(detail&&object===i));
    }
    // The hands rest below the table in two rooms. Hand stays available in the lower navigation.
    points.children[1].hidden=mode==='table'&&id!=='b';
    if(detail){
      $('object').textContent=id==='c'&&object===3?'Where the shadow was':label(object);
      $('meaning').textContent=data.texts[object];
      openThread();
    }
    paint(detail?data.detail[object][0]:room?id:data.table);
  }
  for(let i=0;i<4;i++){
    const p=document.createElement('button'),b=document.createElement('button');p.className='pt';p.dataset.object=i;
    p.append(document.createElement('span'));p.onclick=()=>read(i,p);b.onclick=()=>read(i,b);
    points.append(p);$('subjects').append(b);
  }
  function home(){mode='room';draw()}
  for(const link of $('rooms').children){
    link.href=new URL(link.dataset.id+(local?'/index.html':'/'),root).href;
    link.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||local)return;
      e.preventDefault();if(id===link.dataset.id)return;
      id=link.dataset.id;history.pushState({},'',link.href);home()
    }
  }
  window.addEventListener('popstate',()=>{id=route();home()});
  $('enter').onpointerenter=$('enter').onfocus=()=>panorama.preload(id);
  $('enter').onclick=()=>{panorama.preload(id);freshView=true;mode='table';draw();$('back').focus({preventScroll:true})};
  $('leave').onclick=closeReading;$('home').onclick=$('back').onclick=home;
  $('help').onclick=()=>{panorama.stop();$('guide').showModal()};$('done').onclick=()=>$('guide').close();
  $('guide').onclick=e=>{if(e.target===$('guide')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}};
  const sound=$('sound'),tone=$('tone');tone.volume=.48;
  function syncSound(){sound.setAttribute('aria-pressed',String(!tone.paused));sound.querySelector('span').textContent=tone.paused?'Play sound':'Mute sound'}
  sound.onclick=async()=>{if(!tone.paused)tone.pause();else try{await tone.play()}catch{notify('Sound is unavailable in this browser.')}syncSound()};
  tone.onpause=tone.onplaying=syncSound;
  $('fullBtn').hidden=!document.fullscreenEnabled;
  $('fullBtn').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await gallery.requestFullscreen()}catch{notify('Fullscreen is unavailable.')}};
  document.addEventListener('fullscreenchange',()=>{
    const yes=!!document.fullscreenElement,btn=$('fullBtn');
    btn.title=yes?'Exit fullscreen':'Enter fullscreen';btn.setAttribute('aria-label',btn.title);btn.querySelector('use').setAttribute('href',yes?'#exit':'#full')
  });
  function clean(v){
    quiet=v;gallery.classList.toggle('clean',v);$('reveal').hidden=!v;
    for(const el of gallery.querySelectorAll('.hud,#points'))el.inert=v;
    (v?$('reveal'):$('quiet')).focus({preventScroll:true})
  }
  $('quiet').onclick=()=>clean(true);$('reveal').onclick=()=>clean(false);
  world.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||mode!=='room'||e.button!==0)return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,sx:x,sy:y};
    world.setPointerCapture(e.pointerId);world.classList.add('moving')
  });
  world.addEventListener('pointermove',e=>{
    if(pointer&&e.pointerId===pointer.id)pan(pointer.sx+e.clientX-pointer.x,pointer.sy+e.clientY-pointer.y);
    else if(mode==='room'&&e.pointerType==='mouse'&&!still.matches&&!narrow.matches)pan((.5-e.clientX/innerWidth)*12,(.5-e.clientY/innerHeight)*9)
  });
  world.addEventListener('lostpointercapture',()=>{pointer=null;world.classList.remove('moving')});
  addEventListener('keydown',e=>{
    if($('guide').open)return;
    if(e.key==='Escape'){
      if(mode==='detail' && currentThread().confirmId){
        const t = currentThread();
        t.confirmId = null; renderThread(t); return;
      }
      if(quiet)clean(false);else if(mode==='detail')closeReading();else if(mode==='table')home();
      return
    }
    if(quiet||e.target===note||e.altKey||e.ctrlKey||e.metaKey)return;
    if(mode==='table'){panorama.key(e);return}
    const step=({ArrowRight:1,ArrowLeft:-1})[e.key];if(!step)return;e.preventDefault();
    if(mode==='room'){
      const links=[...$('rooms').children];links[(links.findIndex(a=>a.dataset.id===id)+3+step)%3].click()
    }else read((object+step+4)%4,null)
  });
  addEventListener('resize',place);draw()
})();
