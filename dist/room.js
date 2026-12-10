(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const root = new URL(document.querySelector('meta[name="room-root"]').content, document.baseURI);
  const fileMode = location.protocol === 'file:';
  const urlFor = name => new URL('assets/' + name, root).href;
  for (const link of document.querySelectorAll('.ending-card')) {
    const suffix = fileMode ? '/index.html' : '/';
    link.href = new URL(link.dataset.ending + suffix, root).href;
  }
  for (const picture of document.querySelectorAll('img[src]')) {
    picture.src = picture.src;
  }
  const route = () => {
    const path = location.pathname.replace(/\/index\.html$/i, '').replace(/\/$/, '').split('/').pop();
    const alt = new URLSearchParams(location.search).get('ending');
    return fileMode && location.hash === '#b' || !(fileMode && location.hash === '#a') && (path === 'b' || alt === 'b') ? 'b' : 'a';
  };
  const subjects = {
    flower: 'Flower',
    hand: 'Hand',
    chair: 'Empty chair',
    shadow: 'Faint shadow'
  };
  const openingDetails = {
    chair: {
      point: [.736, .52],
      meaning: 'The chair across the table is already empty. It marks the place of a presence that used to be part of this room.'
    },
    shadow: {
      point: [.746, .384],
      meaning: 'Something seems to be there beside the empty chair. What the character has lost takes the form of a faint shadow. Its outline could suggest a person, an animal, a memory, or another kind of loss.'
    }
  };
  const story = {
    a: {
      name: 'The Reattached Petal',
      room: 'a-room',
      wide: 'a-wide',
      chair: 'a-wide',
      marks: {
        flower: [.345, .208],
        hand: [.432, .484],
        chair: [.619, .377],
        shadow: [.522, .190]
      },
      detailPoints: { chair: [.754, .545], shadow: [.741, .394] },
      desc: 'A hand lingers beneath a glowing flower. A faint shadow hangs beside the empty chair across the table.',
      meanings: {
        flower: 'The flower stands for time spent with someone or something dear. Putting the falling petals back is a way to hold on to those happy moments.',
        hand: 'The hand tries to put the petals back, hoping to hold on a little longer to memories of what it once held dear.',
        chair: 'The empty chair holds an absence that is still hard to face. As the hand lingers over the petals, the seat across the table stays in shadow.',
        shadow: 'Unable to accept the loss, the character still sees what is gone. The projection is faint because the chair is empty. Its blurred shape could stand for a person, an animal, a memory, or any other loss.'
      }
    },
    b: {
      name: 'Light After the Fall',
      room: 'b-room',
      wide: 'b-wide',
      chair: 'b-chair',
      marks: {
        flower: [.443, .743],
        hand: [.700, .683],
        chair: [.582, .372],
        shadow: [.513, .181]
      },
      detailPoints: { chair: [.500, .480], shadow: [.507, .322] },
      desc: 'Five petals rest on the table. Warm light reaches the open hand and the empty chair.',
      meanings: {
        flower: 'The light in the fallen petals is a trace of time spent together. Even as the flower changes shape, those moments remain in memory.',
        hand: 'The hand stays open as the petals fall. It is beginning to accept that the flower has changed.',
        chair: 'Light reaches the place once occupied by a familiar presence. Looking at the empty seat is a first step toward accepting that absence.',
        shadow: 'As the character begins to accept the loss, the shadow fades. Its blurred outline was a projection of what they had lost, whether a person, an animal, or a memory. Light now reaches the empty chair.'
      }
    }
  };
  const key = 'heunjeok.room.note.v1';
  const saved = { drafts: {}, editing: null };
  try {
    const stored = JSON.parse(sessionStorage.getItem(key));
    if (stored?.drafts && typeof stored.drafts === 'object' && !Array.isArray(stored.drafts)) {
      saved.drafts = stored.drafts;
      saved.editing = stored.editing;
    }
  } catch {}
  function persist() {
    try {
      sessionStorage.setItem(key, JSON.stringify(saved));
    } catch {}
  }
  let branch = route(),
    view = 'explore',
    subject = 'flower',
    period = 'last',
    quietImage = 'close',
    returnView = 'explore',
    fromWalk = false;
  if (saved.editing?.branch === branch && Object.hasOwn(subjects, saved.editing.object)) {
    subject = saved.editing.object;
    period = saved.editing.period === 'first' ? 'first' : 'last';
    view = 'write';
  }
  const draftKey = () => branch + '.' + subject;
  function subjectName(object) {
    if (branch === 'b' && object === 'flower') return 'Petals';
    if (branch === 'b' && object === 'shadow') return 'Fading shadow';
    return subjects[object];
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const walk = window.makeWalkRoom({
    branch: () => branch,
    subjectName,
    inspect: o => selectObject(o, true),
    announce: s => {
      $('status').textContent = s;
    },
    exit: () => {
      fromWalk = false;
      go('explore', true);
    }
  });
  const plates = [$('plate-one'), $('plate-two')];
  let showing = 0,
    asset = '',
    pending = 0,
    driftX = 0,
    driftY = 0;
  const imageCache = new Map();
  function loadImage(name) {
    if (!imageCache.has(name)) {
      const im = new Image();
      im.src = urlFor(name + '.webp');
      imageCache.set(name, im.decode ? im.decode().catch(() => {}) : new Promise(resolve => {
        if (im.complete) resolve();else {
          im.onload = resolve;
          im.onerror = resolve;
        }
      }));
    }
    return imageCache.get(name);
  }
  function displayImage(name) {
    if (name === asset) return;
    asset = name;
    const token = ++pending;
    const url = urlFor(name + '.webp');
    if (plates[showing].getAttribute('src') && plates[showing].src === url) {
      $('ambient').style.backgroundImage = `url("${url}")`;
      return;
    }
    loadImage(name).then(() => {
      if (token !== pending) return;
      const next = 1 - showing;
      plates[next].src = url;
      plates[next].style.opacity = '1';
      plates[showing].style.opacity = '0';
      $('ambient').style.backgroundImage = `url("${url}")`;
      showing = next;
    });
  }
  function scene() {
    const d = story[branch];
    if (view === 'quiet' && quietImage === 'wide') return {
      asset: d.wide,
      point: [.5, .48],
      zoom: 1,
      screen: [.50, .50],
      fit: true
    };
    if (view === 'write' && Object.hasOwn(openingDetails, subject)) {
      const first = period === 'first';
      return {
        asset: first ? 'first-room' : d.chair,
        point: first ? openingDetails[subject].point : d.detailPoints[subject],
        zoom: subject === 'shadow' ? 1.76 : 1.46,
        screen: [.60, .45]
      };
    }
    if (view === 'write') {
      const hand = branch === 'a' && subject === 'hand';
      return {
        asset: hand ? 'a-hand' : d.room,
        point: hand ? [.403, .431] : d.marks[subject],
        zoom: subject === 'flower' ? 1.43 : 1.26,
        screen: [.61, .47]
      };
    }
    if (view === 'quiet') return {
      asset: d.room,
      point: [.49, .5],
      zoom: 1,
      screen: [.50, .50],
      fit: true
    };
    return {
      asset: d.room,
      point: [.5, .49],
      zoom: 1,
      screen: [.50, .51]
    };
  }
  function layout() {
    if (view === 'walk') return;
    const v = $('window'),
      ww = v.clientWidth,
      hh = v.clientHeight;
    if (!ww || !hh) return;
    const spec = scene();
    const mobile = innerWidth <= 700;
    let sc = Math.max(ww / 1280, hh / 720);
    if (spec.fit) sc = mobile ? Math.min(ww / 1050, hh / 720) : Math.max(ww / 1280, hh / 720);else if (mobile) sc = Math.min(sc, ww / (view === 'write' ? 900 : 880));
    sc *= spec.zoom;
    let fx = spec.screen[0],
      fy = spec.screen[1];
    if (mobile && view === 'write') {
      fx = .52;
      fy = .45;
    }
    const bound = (v, a, b) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), v));
    const sw = 1280 * sc,
      sh = 720 * sc;
    let x = sw >= ww ? bound(ww * fx - spec.point[0] * sw, ww - sw, 0) : (ww - sw) / 2;
    let y = sh >= hh ? bound(hh * fy - spec.point[1] * sh, hh - sh, 0) : (hh - sh) * (mobile ? .47 : .5);
    $('world').style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${sc})`;
    $('markers').style.setProperty('--inv', 1 / sc);
  }
  function look(e) {
    if (reduced.matches || e.pointerType !== 'mouse' || view !== 'explore' && view !== 'quiet') return;
    const b = $('room').getBoundingClientRect();
    driftX = ((e.clientX - b.left) / b.width - .5) * 7;
    driftY = ((e.clientY - b.top) / b.height - .5) * 4;
    $('drift').style.transform = `translate(${driftX}px,${driftY}px) scale(1.009)`;
  }
  $('room').addEventListener('pointermove', look);
  $('room').addEventListener('pointerleave', () => {
    $('drift').style.transform = 'none';
  });
  new ResizeObserver(layout).observe($('window'));
  function render(focus = false) {
    const d = story[branch];
    $('shell').dataset.view = view;
    $('shell').dataset.ending = branch;
    document.title = `${d.name} · Traces · The Room After the Film`;
    for (const [id, type] of [['intro', 'explore'], ['notebook', 'write'], ['walk-ui', 'walk'], ['quiet-bar', 'quiet']]) $(id).hidden = view !== type;
    $('markers').hidden = view !== 'explore';
    const sceneInfo = scene();
    if (view !== 'walk') {
      displayImage(sceneInfo.asset);
      layout();
      walk.close();
    } else walk.open();
    $('walk-ending').textContent = d.name;
    $('scene-description').textContent = d.desc;
    for (const mark of $('markers').querySelectorAll('[data-object]')) {
      const o = mark.dataset.object;
      const c = d.marks[o];
      mark.style.left = c[0] * 100 + '%';
      mark.style.top = c[1] * 100 + '%';
      const name = subjectName(o);
      mark.querySelector('.pin-tag').textContent = name;
      mark.setAttribute('aria-label', 'Explore the ' + name.toLowerCase());
      mark.tabIndex = view === 'explore' ? 0 : -1;
    }
    for (const a of document.querySelectorAll('.ending-card')) {
      if (a.dataset.ending === branch) a.setAttribute('aria-current', 'page');else a.removeAttribute('aria-current');
    }
    if (view === 'write') {
      const first = period === 'first' && Object.hasOwn(openingDetails, subject);
      const shadowTitle = branch === 'b' && !first ? 'Where the shadow was' : subjects.shadow;
      $('object-heading').textContent = subject === 'shadow' ? shadowTitle : subjectName(subject);
      $('object-meaning').textContent = first ? openingDetails[subject].meaning : d.meanings[subject];
      $('chair-tools').hidden = !Object.hasOwn(openingDetails, subject);
      $('chair-detail').textContent = subject === 'shadow' ? 'Back to the chair'
        : branch === 'b' && !first ? shadowTitle : 'Explore the shadow';
      for (const b of $('chair-times').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.time === period));
      const draft = saved.drafts[draftKey()] ?? '';
      if ($('sentence').value !== draft) $('sentence').value = draft;
    }
    if (focus) {
      const target = {
        explore: 'enter-room',
        write: 'object-heading',
        quiet: 'quiet-return'
      }[view];
      if (target) $(target).focus({
        preventScroll: true
      });
    }
  }
  function go(v, focus = false) {
    if (view === 'write' || v === 'write') {
      saved.editing = v === 'write' ? { branch, object: subject, period } : null;
      persist();
    }
    view = v;
    $('drift').style.transform = 'none';
    render(focus);
  }
  function selectObject(o, walking, moment = 'last') {
    if (!Object.hasOwn(subjects, o)) return;
    fromWalk = walking;
    subject = o;
    period = moment;
    go('write', true);
  }
  function switchBranch(next, addHistory = true) {
    if (next === branch) return;
    branch = next;
    if (addHistory) {
      const dest = fileMode ? new URL(location.href) : new URL(next + '/', root);
      if (fileMode) dest.hash = next;
      try {
        history.pushState({
          ending: next
        }, '', dest);
      } catch {
        location.href = dest.href;
        return;
      }
    }
    if (view === 'write') {
      period = 'last';
      go(fromWalk ? 'walk' : 'explore');
    } else render();
    $('status').textContent = story[branch].name;
  }
  for (const a of document.querySelectorAll('.ending-card')) a.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    switchBranch(a.dataset.ending);
  });
  window.addEventListener('popstate', () => {
    const newEnding = route();
    if (branch !== newEnding) switchBranch(newEnding, false);
  });
  window.addEventListener('hashchange', () => {
    if (fileMode && route() !== branch) switchBranch(route(), false);
  });
  $('markers').addEventListener('click', e => {
    const b = e.target.closest('[data-object]');
    if (b) selectObject(b.dataset.object, false);
  });
  $('leave-walk').addEventListener('click', () => {
    fromWalk = false;
    go('explore', true);
  });
  $('enter-room').addEventListener('click', () => {
    fromWalk = true;
    go('walk');
  });
  $('chair-times').addEventListener('click', e => {
    const b = e.target.closest('[data-time]');
    if (!b) return;
    period = b.dataset.time;
    go('write');
  });
  $('chair-detail').addEventListener('click', () => {
    selectObject(subject === 'shadow' ? 'chair' : 'shadow', fromWalk, period);
  });
  $('sentence').addEventListener('input', e => {
    saved.drafts[draftKey()] = e.currentTarget.value;
    persist();
  });
  $('leave-note').addEventListener('click', () => go(fromWalk ? 'walk' : 'explore', true));
  function quiet(type) {
    returnView = view;
    quietImage = type;
    go('quiet', true);
  }
  function leaveQuiet() {
    go(returnView, true);
  }
  $('quiet').addEventListener('click', () => quiet('close'));
  $('room-view').addEventListener('click', () => quiet('wide'));
  $('quiet-return').addEventListener('click', leaveQuiet);
  const about = $('guide-dialog');
  $('about').addEventListener('click', () => {
    walk.suspend();
    if (!about.open) about.showModal();
  });
  for (const id of ['close-guide', 'guide-return']) $(id).addEventListener('click', () => about.close());
  about.addEventListener('click', e => {
    if (e.target !== about) return;
    const r = about.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) about.close();
  });
  addEventListener('keydown', e => {
    if (about.open || e.key !== 'Escape') return;
    if (view === 'quiet') leaveQuiet();
  });
  let tone = null,
    wanted = false,
    soundRequest = 0;
  function updateSound() {
    const active = !!tone && !tone.paused;
    $('sound').setAttribute('aria-pressed', String(active));
    $('sound-label').textContent = active ? 'Mute sound' : 'Play sound';
  }
  async function playSound() {
    const id = ++soundRequest;
    try {
      if (!tone) {
        tone = new Audio(urlFor('room-tone.m4a'));
        tone.loop = true;
        tone.volume = .68;
        tone.addEventListener('pause', updateSound);
        tone.addEventListener('play', updateSound);
      }
      await tone.play();
      if (id !== soundRequest || !wanted) tone.pause();
    } catch {
      if (id === soundRequest) {
        wanted = false;
        $('status').textContent = 'The room sound could not play. Please try again.';
      }
    }
    updateSound();
  }
  $('sound').addEventListener('click', () => {
    wanted = !wanted;
    if (wanted) playSound();else {
      soundRequest++;
      tone?.pause();
      updateSound();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      soundRequest++;
      tone?.pause();
    } else if (wanted) playSound();
  });
  render();
})();
