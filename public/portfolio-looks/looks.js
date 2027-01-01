// PFLX portfolio looks. PFLXLooks.mount(el, snapshot, { look, studio, media }) draws
// a published portfolio and returns a function that removes it. preview.html mounts it in a shadow
// root, so these styles and the platform's never touch each other. media(project) returns the
// embed for the project window, or ''. story is PFLXStory (story.js) when the portfolio has project
// stories: those projects open as slides instead of the window. No library: CSS 3D, so a student's cover
// image works from any site (WebGL would refuse images from other sites).
window.PFLXLooks = (() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  const okUrl = u => { u = String(u || '').trim(); return /^(https?:|data:image\/|blob:)|^\/(?![\/\\])/i.test(u) ? u : /^public\//.test(u) ? '/' + u : ''; };
  const cssUrl = u => 'url("' + okUrl(u).replace(/["\\\n]/g, encodeURIComponent) + '")';
  const tagsOf = p => String(p.tags || '').split(',').map(t => t.trim()).filter(Boolean);
  const num = n => Number(n || 0).toLocaleString();

  const STUDIOS = {
    gentech:     { name: 'Gentech',     deep: '#04262d', main: '#087f92', bright: '#2fd0e6', pale: '#d5f5f9', pop: '#ff6a3d' },
    mindforge:   { name: 'MindForge',   deep: '#1b2028', main: '#56657b', bright: '#c3cedb', pale: '#eef1f5', pop: '#e5383b' },
    emagination: { name: 'eMagination', deep: '#0a1a4a', main: '#2563eb', bright: '#7fb0ff', pale: '#e0eaff', pop: '#ffc21a' },
    innov8:      { name: 'Innov8',      deep: '#210c3b', main: '#8b2fdf', bright: '#c995ff', pale: '#f2e6ff', pop: '#b8f53d' }
  };
  const BADGES = [['primary', 'Professional Endorsements'], ['premium', 'Exceptional Achievements'],
    ['executive', 'Job Experience & Roles'], ['signature', 'Official Certifications']];

  // Cards drawn for projects with no cover, and for the About and Badges screens.
  function drawn(title, sub, c, seed) {
    const k = document.createElement('canvas'); k.width = 1200; k.height = 800;
    const g = k.getContext('2d'); let h = 7; for (const ch of title + seed) h = h * 31 + ch.charCodeAt(0) >>> 0;
    g.fillStyle = c.main; g.fillRect(0, 0, 1200, 800);
    const cols = [c.bright, c.pop, c.pale, c.deep];
    for (let i = title ? 0 : -2; i < 4; i++) for (let j = 0; j < (title ? 2 : 4); j++) { // no title: a full sheet of pattern
      const x = 400 + i * 200, y = j * 200, r = (h = Math.imul(h, 1103515245) + 12345 >>> 0) >>> 16;
      g.fillStyle = cols[(i + j + seed) % 4]; g.fillRect(x, y, 200, 200);
      g.fillStyle = cols[(i + j + seed + 1 + r % 3) % 4]; g.beginPath();
      const q = (r >> 3) % 4; g.moveTo(x + (q % 2) * 200, y + (q >> 1) * 200);
      g.arc(x + (q % 2) * 200, y + (q >> 1) * 200, 200, [0, .5, 1.5, 1][q] * Math.PI, [.5, 1, 2, 1.5][q] * Math.PI); g.fill();
    }
    g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    let size = 118, lines; do {
      size -= 6; g.font = `400 ${size}px Audiowide, sans-serif`; lines = [''];
      for (const w of title.split(/\s+/)) { const t = (lines.at(-1) + ' ' + w).trim(); if (g.measureText(t).width > 1080 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = t; }
    } while (size > 40 && (lines.length > 2 || lines.some(l => g.measureText(l).width > 1080)));
    const y0 = (sub ? 690 : 740) - (lines.length - 1) * size * 1.08;
    lines.forEach((l, i) => g.fillText(l, 56, y0 + i * size * 1.08));
    if (sub) { g.font = '600 42px "Exo 2", sans-serif'; g.fillText(sub, 58, 752, 1080); }
    return k.toDataURL('image/jpeg', .85);
  }
  function coverOf(p, c, i) {
    if (okUrl(p.coverImage)) return okUrl(p.coverImage);
    const yt = String(p.embedUrl || p.url || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{6,})/);
    return yt ? `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg` : drawn(String(p.title || 'Untitled'), '', c, i);
  }

  function balance(s, rows) { // split a long name into even lines
    const aim = s.length / rows, out = ['']; for (const w of s.split(/\s+/)) { if (out.at(-1) && out.length < rows && (out.at(-1) + w).length > aim * 1.25) out.push(w); else out[out.length - 1] = (out.at(-1) + ' ' + w).trim(); } return out;
  }

  // Shared plumbing ---------------------------------------------------------
  function loop(step) { // runs step(dt) each frame until it returns false; wake() starts it again
    let id = 0, last = 0, dead = false;
    const tick = t => { const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; id = step(dt) === false ? 0 : requestAnimationFrame(tick); };
    return { wake() { if (!id && !dead) { last = performance.now(); id = requestAnimationFrame(tick); } }, stop() { dead = true; cancelAnimationFrame(id); } };
  }
  function drag(el, move, up, down) { // sideways drag; tells a tap from a drag
    let x0 = null, x, far, hit;
    el.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button,a,input')) return; x0 = x = e.clientX; far = 0; hit = e.target; down?.(e); });
    const mv = e => { if (x0 === null) return; const d = e.clientX - x; x = e.clientX; far = Math.max(far, Math.abs(x - x0)); if (far > 5) move(d, x - x0); };
    const end = e => { if (x0 === null) return; const t = x - x0; x0 = null; up?.(t, far <= 5 && e.type === 'pointerup', hit); };
    addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    return () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); };
  }
  const arrows = (el, fn) => el.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); fn(d); } });
  const ICON = { prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', pause: 'M8 5v14M16 5v14', play: 'M8 5l11 7-11 7z' };
  const icon = n => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
  const btn = (cls, label, ic) => `<button type="button" class="round ${cls}" aria-label="${label}">${icon(ic)}</button>`;
  function pauser(b, w) { const set = () => { b.innerHTML = icon(w.auto ? 'pause' : 'play'); b.setAttribute('aria-label', w.auto ? 'Pause movement' : 'Play movement'); }; b.onclick = () => { w.auto = !w.auto; set(); w.wake(); }; set(); }

  function openProject(v, i, at) {
    if (v.parts[i].length && v.story.open(v.projects[i], { look: v.look, colors: v.c, cover: v.covers[i], into: v.dialog.parentNode, at })) return;
    const p = v.projects[i], d = v.dialog, media = v.media?.(p), link = /^https?:/i.test(p.url || '') ? p.url : '';
    d.innerHTML = `<button type="button" class="shut" aria-label="Close">×</button>${media ? `<div class="media">${media}</div>` : `<img src="${esc(v.covers[i])}" alt="">`}<div class="info"><h2>${esc(p.title)}</h2><p>${esc(p.description)}</p>
      <ul class="tags">${tagsOf(p).map(t => `<li>${esc(t)}</li>`).join('')}</ul>${link ? `<a class="go" href="${esc(link)}" target="_blank" rel="noopener">${esc(p.linkLabel || 'View project')}</a>` : ''}</div>`;
    d.querySelector('.shut').onclick = () => d.close();
    d.showModal();
  }
  const meter = (v, i) => v.parts[i].length ? `<em class="meter" aria-hidden="true">${v.story.SECTIONS.map(s => `<b${v.parts[i].some(x => x[0] === s[0]) ? ' class="on"' : ''}></b>`).join('')}</em>` : ''; // eight marks, one for each part of the story
  const partLinks = (v, i) => `<ol class="parts">${v.parts[i].slice(1).map(([id, label]) => `<li><button type="button" data-open="${i}" data-at="${id}">${label}</button></li>`).join('')}</ol>`;
  // Who the student is: character and brand colors, from their About Me slides.
  function persona(v) {
    if (!v.me.length) return ''; const a = v.data.about, ch = a.character || {}, b = a.brand || {}, img = okUrl(ch.img), col = (b.colors || []).filter(h => /^#[0-9a-f]{6}$/i.test(h));
    return `<section class="persona"><div class="wrap">${img ? `<img src="${esc(img)}" alt="${esc(ch.name || 'Character')}" loading="lazy">` : ''}<div><h2>${esc(ch.name || b.name || 'Who I am')}</h2><p>${esc(ch.story || b.vision || b.slogan)}</p><button type="button" class="go" data-me>${v.me.length > 1 ? 'Meet my character and brand' : v.me[0][0] === 'brand' ? 'See my brand board' : 'Meet my character'}</button></div></div>${col.length ? `<div class="paint" aria-hidden="true">${col.map(h => `<i style="background:${h}"></i>`).join('')}</div>` : ''}</section>`;
  }
  // A project with a story gets a full row: cover, parts you can jump to, and its timelapse as a film strip.
  function cases(v) {
    const L = v.projects.map((p, i) => i).filter(i => v.parts[i].length > 1);
    return L.length ? `<section class="cases"><div class="wrap">${L.map(i => { const p = v.projects[i], f = v.story.frames(p), pick = f.length > 6 ? [0, 1, 2, 3, 4, 5].map(k => f[Math.round(k * (f.length - 1) / 5)]) : f;
      return `<article><button type="button" class="big" data-open="${i}" aria-label="Open the story of ${esc(p.title)}"><img src="${esc(v.covers[i])}" alt="" loading="lazy"></button><div><h2>${esc(p.title)}</h2><p>${esc((p.story || {}).purpose || p.description)}</p>${partLinks(v, i)}<button type="button" class="go" data-open="${i}">Open the story</button></div>
        ${pick.length > 2 ? `<button type="button" class="strip" data-open="${i}" data-at="log" aria-label="Play the timelapse of ${esc(p.title)}">${pick.map(u => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</button>` : ''}</article>`; }).join('')}</div></section>` : '';
  }
  // Everything as plain page content, under the moving part.
  function below(v) {
    const u = v.user, rest = v.projects.map((p, i) => i).filter(i => v.parts[i].length < 2);
    return `<section class="about" id="pf-about">${v.banner ? `<img class="banner wrap" src="${esc(v.banner)}" alt="">` : ''}<div class="wrap"><h2>${esc(v.data.tagline || 'About ' + v.brand)}</h2><div><p>${esc(v.data.bio)}</p>
      <p class="facts">${v.real ? `<span>${esc(v.real)}</span>` : ''}${u.cohort ? `<span>${esc(u.cohort)}</span>` : ''}<span><b>${num(u.totalXcoin || u.xc)}</b> X-Coin</span><span><b>${v.badgeTotal}</b> badges</span></p></div></div></section>
      ${cases(v)}${rest.length ? `<section class="work"><div class="wrap"><h2>${rest.length < v.projects.length ? 'More projects' : 'All projects'}</h2><div class="grid">${rest.map(i => `<button type="button" class="card" data-open="${i}"><img src="${esc(v.covers[i])}" alt="" loading="lazy"><b>${esc(v.projects[i].title)}</b><span>${esc(tagsOf(v.projects[i]).join(', '))}</span></button>`).join('')}</div></div></section>` : ''}
      ${persona(v)}
      ${v.badgeTotal ? `<section class="badges" id="pf-badges"><div class="wrap"><h2>Badges</h2><dl>${BADGES.filter(b => v.badges[b[0]]).map(b => `<div><dd>${num(v.badges[b[0]])}</dd><dt>${b[1]}</dt></div>`).join('')}</dl></div></section>` : ''}
      <footer><div class="wrap"><b>${esc(v.brand)}</b><a href="/">Made with Prototype FLX</a></div></footer>`;
  }

  // 1. Gallery: a ring of curved screens. Step inside and it becomes the wall around you. ------
  function gallery(v) {
    const c = v.c, S = 6, el = v.root;
    const slots = v.projects.map((p, i) => ({ img: v.covers[i], title: p.title, sub: tagsOf(p).join(', '), act: v.parts[i].length ? 'Open the story' : 'Open project', meter: meter(v, i), run: () => openProject(v, i) }));
    const jump = id => () => el.querySelector(id)?.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' });
    slots.push({ img: drawn(v.brand, 'About me', c, 2), title: 'About me', sub: v.data.tagline || '', act: 'Read more', run: jump('#pf-about') });
    if (v.badgeTotal) slots.push({ img: drawn(v.badgeTotal + ' badges', num(v.user.totalXcoin || v.user.xc) + ' X-Coin earned', c, 5), title: 'Badges', sub: v.badgeTotal + ' earned so far', act: 'See badges', run: jump('#pf-badges') });
    const real = slots.length, n = Math.max(8, real), spare = real < n ? drawn('', '', c, 3) : '';
    el.innerHTML = `<div class="stage" tabindex="0" aria-label="3D gallery. Use the left and right arrow keys to look around."><div class="cyl"></div>
      <svg class="visitor" viewBox="0 0 120 300" aria-hidden="true"><g stroke="#050b0e" stroke-linecap="round" stroke-linejoin="round" fill="none"><path stroke-width="17" d="M52 172L48 232 46 284M70 172L77 230 84 284"/><path stroke-width="13" d="M38 82C26 106 24 130 30 158M82 82C95 104 98 128 92 156"/><path stroke-width="10" d="M44 290H36M86 290H95"/></g><path d="M36 76Q60 62 84 76Q92 124 84 184H38Q29 124 36 76Z"/><path d="M52 50H68V76H52z"/><path d="M60 8C78 8 86 20 84 36S74 62 60 62 38 52 36 36 42 8 60 8Z"/><path d="M42 84Q60 74 78 84L82 142Q60 152 38 142Z" fill="var(--pop)"/><path d="M45 112H75V134H45z" fill="#050b0e" opacity=".3"/></svg>
      <div class="intro"><h1>${esc(v.brand)}</h1><p>${esc(v.data.tagline)}</p><button type="button" class="go enter">Step inside</button></div>
      <div class="caption" hidden>${btn('prev', 'Previous screen', 'prev')}<div aria-live="polite"><h2></h2><p></p><span class="at"></span><button type="button" class="go open"></button></div>${btn('next', 'Next screen', 'next')}<button type="button" class="leave">Step outside</button></div>
      ${btn('hold', '', 'pause')}</div>${below(v)}`;
    const stage = el.querySelector('.stage'), cyl = el.querySelector('.cyl'), cap = el.querySelector('.caption'), intro = el.querySelector('.intro'), vis = el.querySelector('.visitor'), hold = el.querySelector('.hold');
    let W, H, R, P, zOut, yOut, groups = [], rot = 0, goal = 0, t = 0, inside = false, shown = -1, held = false;
    function build() {
      const w = stage.clientWidth, h = stage.clientHeight;
      W = Math.min(w * (w < 600 ? .96 : .72), (h - 190) * 1.5, 640); H = W / 1.5; R = W * 1.06 / (2 * Math.tan(Math.PI / n)); P = R * 1.25;
      const s = Math.min(w * .9 / (2 * R), (h * .5) / (H + R * .5)); zOut = P * (1 - 1 / s); yOut = h * .13;
      stage.style.perspective = P + 'px';
      const da = W / R / S, sw = 2 * R * Math.tan(da / 2) + 2;
      cyl.innerHTML = `<i class="floor" style="width:${2.3 * R}px;height:${2.3 * R}px;margin:${-1.15 * R}px;transform:translateY(${H / 2 + 14}px) rotateX(90deg)"></i>` + Array.from({ length: n }, (_, i) => {
        const o = slots[i] || { img: spare }; let m = '';
        for (let k = 0; k < S; k++) {
          const a = -(k - (S - 1) / 2) * da, base = `width:${sw}px;height:${H}px;margin:${-H / 2}px ${-sw / 2}px;`, at = j => `background-size:${W}px ${H}px;background-position:${-j * (W / S)}px 0;`;
          const pos = `rotateY(${a}rad) translateZ(${-R}px)`;
          m += `<i class="in" style="${base}${at(k)}transform:${pos}"></i><i class="out" style="${base}${at(S - 1 - k)}transform:${pos} rotateY(180deg)"></i>`;
          m += `<i class="mir" style="${base}${at(k)}transform:${pos} translateY(${H + 28}px) scaleY(-1)"></i>`;
        }
        return `<div class="slot" data-i="${i}" style="transform:rotateY(${-i / n * 360}deg)">${m}</div>`;
      }).join('');
      groups = [...cyl.querySelectorAll('.slot')]; groups.forEach((g, i) => g.style.setProperty('--img', cssUrl((slots[i] || { img: spare }).img)));
      draw();
    }
    function draw() {
      const e = ease(t), z = zOut + (R - zOut) * e, lift = Math.sin(e * Math.PI) * -.16, tilt = -.3 * (1 - e) + lift;
      cyl.style.transform = `translateY(${yOut * (1 - e) - (stage.clientWidth < 600 ? 60 : 34) * e}px) translateZ(${z}px) rotateX(${tilt}rad) rotateY(${rot / n * 360}deg)`;
      groups.forEach((g, i) => { const a = (i - rot) / n * 2 * Math.PI, zz = z - R * Math.cos(a), front = Math.cos(a) < .15;
        g.style.visibility = zz > P * .93 || (front && e > .42) ? 'hidden' : 'visible'; g.style.setProperty('--o', front ? clamp(1 - e * 2.6, 0, 1) : 1); });
      vis.style.cssText = `height:${H * .74}px;opacity:${clamp(e * 3 - 2, 0, 1)};transform:translateY(${(1 - e) * 60}px)`;
      const i = ((Math.round(rot) % n) + n) % n;
      if (inside && i !== shown && slots[i]) { shown = i; cap.querySelector('h2').textContent = slots[i].title; cap.querySelector('p').textContent = slots[i].sub; cap.querySelector('.at').innerHTML = slots[i].meter || ''; cap.querySelector('.open').textContent = slots[i].act; }
    }
    const L = loop(dt => {
      const tt = inside ? 1 : 0; let busy = false;
      if (t !== tt) { t = still.matches ? tt : clamp(t + Math.sign(tt - t) * dt / 1.9, 0, 1); busy = true; }
      if (!inside && w.auto && !held) { rot += dt * .28; goal = rot; busy = true; }
      else if (Math.abs(goal - rot) > .0005) { rot = still.matches ? goal : rot + (goal - rot) * Math.min(1, dt * 7); busy = true; }
      draw(); return busy;
    });
    const w = { auto: !still.matches, wake: L.wake }; pauser(hold, w);
    // empty frames sit between the last screen and the first: skip over them
    function turn(d) { let g = Math.round(goal); do g += d; while (((g % n) + n) % n >= real); goal = g; L.wake(); }
    function go(into) {
      inside = into; intro.hidden = into; cap.hidden = !into; hold.hidden = into; shown = -1;
      if (into) { const b = Math.round(rot / n) * n; goal = b; } L.wake(); (into ? cap.querySelector('.open') : intro.querySelector('.enter')).focus({ preventScroll: true });
    }
    el.querySelector('.enter').onclick = () => go(true); el.querySelector('.leave').onclick = () => go(false);
    cap.querySelector('.prev').onclick = () => turn(-1); cap.querySelector('.next').onclick = () => turn(1);
    cap.querySelector('.open').onclick = () => slots[shown]?.run();
    arrows(stage, d => inside ? turn(d) : (w.auto = false, pauser(hold, w), goal += d, L.wake()));
    const off = drag(stage, d => { held = true; goal = rot = rot - d / W * (inside ? 1 : .8); L.wake(); },
      (d, tap, hit) => { held = false; const g = hit.closest?.('.slot');
        if (tap && g) { const i = +g.dataset.i; if (!inside) go(true); else if (i === shown) slots[i].run(); else if (slots[i]) { goal = rot + (((i - rot) % n + n * 1.5) % n - n / 2); } }
        else if (inside && !tap) { goal = Math.round(rot); if (((goal % n) + n) % n >= real) { turn(d < 0 ? 1 : -1); } }
        L.wake(); });
    const ro = new ResizeObserver(build); ro.observe(stage); L.wake();
    return () => { ro.disconnect(); L.stop(); off(); };
  }

  // 2. Journal: a book you turn by dragging a page. Two pages on a wide screen, one on a phone. ------
  function journal(v) {
    const el = v.root, m = v.projects.length;
    el.innerHTML = `<div class="stage" tabindex="0" aria-label="Flipbook. Use the left and right arrow keys to turn pages."><div class="book"></div>
      <div class="turns">${btn('prev', 'Previous page', 'prev')}<span aria-live="polite"></span>${btn('next', 'Next page', 'next')}</div></div>`;
    const stage = el.querySelector('.stage'), book = el.querySelector('.book'), say = el.querySelector('.turns span');
    const art = i => `<div class="art"><img src="${esc(v.covers[i])}" alt="" draggable="false"></div>`;
    const words = i => { const p = v.projects[i]; return `<h2>${esc(p.title)}</h2><p>${esc(p.description)}</p><ul class="tags">${tagsOf(p).map(t => `<li>${esc(t)}</li>`).join('')}</ul>${v.parts[i].length > 1 ? partLinks(v, i) : ''}<button type="button" class="go" data-open="${i}">${v.parts[i].length ? 'Read the full story' : 'Open project'}</button>`; };
    const who = v.pic ? `<img src="${esc(v.pic)}" alt="">` : `<b class="letter">${esc(v.brand[0])}</b>`;
    const cover = `<div class="front"><h1>${esc(v.brand)}</h1><div class="arch">${who}</div><p>Project journal</p></div>`;
    const about = `<div class="text me">${v.banner ? `<img class="banner" src="${esc(v.banner)}" alt="">` : ''}<h2>${esc(v.data.tagline || 'Hello')}</h2><p>${esc(v.data.bio)}</p>${v.real ? `<p><b>${esc(v.real)}</b></p>` : ''}${v.me.length ? '<button type="button" class="go" data-me>Meet my character</button>' : ''}</div>`;
    const list = per => `<div class="text list"><h2>Inside</h2><ol>${v.projects.map((p, i) => `<li><button type="button" data-to="${per(i)}"><i style="background-image:${esc(cssUrl(v.covers[i]))}"></i><span>${esc(p.title)}</span></button></li>`).join('')}</ol></div>`;
    const wins = `<div class="text wins"><h2>Badges</h2><dl>${BADGES.filter(b => v.badges[b[0]]).map(b => `<div><dd>${num(v.badges[b[0]])}</dd><dt>${b[1]}</dt></div>`).join('') || '<p>First badge coming soon.</p>'}</dl></div>`;
    const end = `<div class="text end"><h2>Thanks for reading</h2><p>${num(v.user.totalXcoin || v.user.xc)} X-Coin earned and still building.</p><button type="button" class="go" data-to="0">Back to the cover</button></div>`;
    let one = null, leaves = [], s = 0, pw = 0, grab = null, timers = [];
    function build() {
      const w = stage.clientWidth, h = stage.clientHeight - 92, single = w < 680;
      const ph = single ? Math.min(h, (w - 44) * 1.5) : Math.min(h, 640, (w - 72) / 2 * 1.36); pw = single ? Math.min(w - 44, ph * .74) : ph / 1.36;
      book.style.width = pw + 'px'; book.style.height = ph + 'px'; book.style.top = (h + 12 - ph) / 2 + 6 + 'px'; book.style.setProperty('--u', pw / 100 + 'px');
      if (one !== single) {
        const at = one === null ? 0 : s / leaves.length; one = single;
        const F = single
          ? [cover, about, list(i => i + 3), ...v.projects.map((_, i) => `<div class="both">${art(i)}<div class="text">${words(i)}</div></div>`), wins, end].map(f => [f, ''])
          : (() => { const f = [cover, about, list(i => i + 2)]; v.projects.forEach((_, i) => f.push(`<div class="full">${art(i)}</div>`, `<div class="text proj">${words(i)}</div>`)); f.push(wins, end, '<div class="rear"><span>Prototype FLX</span></div>'); const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; })();
        book.innerHTML = '<div class="block l"></div><div class="block r"></div>' + F.map(f => `<div class="leaf"><div class="face a">${f[0]}</div><div class="face b">${f[1]}</div></div>`).join('');
        book.classList.toggle('single', single); leaves = [...book.querySelectorAll('.leaf')];
        s = clamp(Math.round(at * leaves.length), 0, max()); place(s, true);
      } else place(s, true);
    }
    const max = () => one ? leaves.length - 1 : leaves.length;
    function place(to, now) {
      to = clamp(to, 0, max()); const from = s, fwd = to > from, N = leaves.length; s = to; timers.forEach(clearTimeout); timers = []; now = now || still.matches;
      leaves.forEach((l, k) => {
        const turned = k < s, moving = !now && (fwd ? k >= from && k < to : k < from && k >= to), lag = moving ? (fwd ? k - from : from - 1 - k) * 90 : 0;
        const rest = turned ? k + 1 : N - k;
        l.style.transition = now ? 'none' : ''; l.style.transitionDelay = lag + 'ms'; l.style.transform = `rotateY(${turned ? -180 : 0}deg)`;
        if (moving) { l.style.zIndex = 50 + (fwd ? N - k : k); timers.push(setTimeout(() => l.style.zIndex = 50 + rest, 430 + lag), setTimeout(() => l.style.zIndex = rest, 900 + lag)); l.classList.remove('flip'); void l.offsetWidth; l.classList.add('flip'); }
        else l.style.zIndex = rest;
        const [a, b] = l.children; a.inert = k !== s; b.inert = one || k !== s - 1;
      });
      book.style.setProperty('--l', one ? 0 : s); book.style.setProperty('--r', one ? 3 : N - s);
      book.style.transform = `translateX(${one ? 0 : s === 0 ? 0 : s === N ? pw : pw / 2}px)`;
      const P = one ? s - 3 : s - 2;
      say.textContent = s === 0 ? 'Cover' : P >= 0 && P < m ? `Project ${P + 1} of ${m}` : P < 0 ? 'Start' : one ? (P === m ? 'Badges' : 'The end') : P === m ? 'Badges' : 'Back cover';
      el.querySelector('.prev').disabled = s === 0; el.querySelector('.next').disabled = s === max();
    }
    el.querySelector('.prev').onclick = () => place(s - 1); el.querySelector('.next').onclick = () => place(s + 1);
    arrows(stage, d => place(s + d));
    el.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (b) place(+b.dataset.to); });
    const off = drag(stage, (d, total) => {
      const k = total < 0 ? s : s - 1, l = leaves[k]; if (!l || (total < 0 && s >= max())) return;
      if (grab !== null && grab !== k) return; grab = k; l.style.transition = 'none'; l.style.zIndex = 99;
      const q = clamp(Math.abs(total) / (pw * (one ? 1 : 1.7)), 0, 1); l.style.transform = `rotateY(${total < 0 ? -180 * q : -180 + 180 * q}deg)`;
    }, (total, tap, hit) => {
      if (grab !== null) { const l = leaves[grab]; void l.offsetWidth; l.style.transition = ''; grab = null; place(Math.abs(total) > pw * .22 ? s - Math.sign(total) : s); }
      else if (tap && hit.closest?.('.book')) { const r = book.getBoundingClientRect(), x = downX; if (one) place(s + (x < r.left + r.width * .3 ? -1 : 1)); else place(s + (x < r.left && s ? -1 : 1)); }
    }, e => { downX = e.clientX; });
    let downX = 0;
    const ro = new ResizeObserver(build); ro.observe(stage);
    return () => { ro.disconnect(); off(); timers.forEach(clearTimeout); };
  }

  // 3. Ribbon: the projects run along one strip that weaves behind and in front of the name. ------
  function ribbon(v) {
    const el = v.root, m = v.projects.length, S = 7;
    el.innerHTML = `<div class="stage" tabindex="0" aria-label="Project ribbon. Use the left and right arrow keys to move it."><div class="scene"><h1 aria-label="${esc(v.brand)}"></h1><div class="band"></div></div>
      <div class="foot"><p><b>${esc(v.brand)}</b><br>${esc(v.data.tagline)}</p><div><button type="button" class="go now"></button>${btn('hold', '', 'pause')}</div></div></div>${below(v)}`;
    const stage = el.querySelector('.stage'), h1 = el.querySelector('h1'), band = el.querySelector('.band'), now = el.querySelector('.now'), hold = el.querySelector('.hold');
    let pts, len, sw, Ht, strips = [], off = 0, push = 0, held = false, cur = -1, phase = 0, A, B, K, W;
    const mod = (a, b) => ((a % b) + b) % b;
    const at = u => { const q = Math.sin(K * (u - W * .03)); return [u, A * q + A * .12, B * q]; };
    function build() {
      W = stage.clientWidth; const h = stage.clientHeight, small = W < 600, name = [...v.brand], half = Math.ceil(name.length / 2);
      const lines = v.brand.includes(' ') && (small || name.length > 11) ? balance(v.brand, small ? 3 : 2) : small && name.length > 5 ? [name.slice(0, half).join(''), name.slice(half).join('')] : [v.brand];
      h1.innerHTML = lines.map(l => `<span>${esc(l)}</span>`).join(''); h1.style.fontSize = '100px';
      const wide = Math.max(...[...h1.children].map(x => x.offsetWidth)); h1.style.fontSize = Math.min(100 * W * .9 / wide, h * .62 / lines.length) + 'px';
      Ht = clamp(h * .25, 96, 190); sw = Ht * 1.5 / S; A = h * (small ? .2 : .22); B = Math.min(W * .3, 260); K = 2 * Math.PI / (W * 1.26);
      pts = [[at(-W * .78), 0]]; for (let u = -W * .78 + 6; u < W * .78; u += 6) { const a = pts.at(-1), b = at(u); pts.push([b, a[1] + Math.hypot(b[0] - a[0][0], b[2] - a[0][2])]); } len = pts.at(-1)[1];
      band.innerHTML = Array.from({ length: Math.ceil(len / sw) }, () => `<i style="width:${sw + 1.2}px;height:${Ht}px;margin:${-Ht / 2}px ${-sw / 2}px;background-size:${sw * S}px ${Ht}px"></i>`).join('');
      strips = [...band.children].map(e => ({ e, k: null })); draw();
    }
    function draw() {
      const shift = mod(off, sw), first = Math.floor(off / sw); let j = 0, best = 1e9, mid = 0;
      strips.forEach((q, i) => {
        const d = i * sw + sw - shift; while (j < pts.length - 2 && pts[j + 1][1] < d) j++;
        const a = pts[j], b = pts[j + 1], f = clamp((d - a[1]) / (b[1] - a[1]), 0, 1), dx = b[0][0] - a[0][0], dy = b[0][1] - a[0][1], dz = b[0][2] - a[0][2];
        const x = a[0][0] + dx * f, y = a[0][1] + dy * f, z = a[0][2] + dz * f, k = first + i;
        q.e.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateY(${-Math.atan2(dz, dx)}rad) skewY(${Math.atan2(dy, Math.hypot(dx, dz))}rad)`;
        if (q.k !== k) { q.k = k; q.p = mod(Math.floor(k / S), m); q.e.style.backgroundImage = v.urls[q.p]; q.e.style.backgroundPosition = -mod(k, S) * sw + 'px 0'; q.e.dataset.p = q.p; }
        const near = Math.abs(x - W * .12) - z * .6; if (near < best) { best = near; mid = q.p; }
      });
      if (mid !== cur) { cur = mid; now.textContent = 'Open ' + v.projects[mid].title; }
    }
    const L = loop(dt => { if (!held) { off += push * dt; push *= Math.exp(-dt * 2.6); } if (w.auto && !held) off += dt * 46; draw(); return held || w.auto || Math.abs(push) > 3; });
    const w = { auto: !still.matches, wake: L.wake }; pauser(hold, w); now.onclick = () => openProject(v, cur);
    arrows(stage, d => { if (still.matches) off += d * sw * S, draw(); else push = d * sw * S * 2.6, L.wake(); });
    const offD = drag(stage, d => { held = true; off -= d; push = clamp(-d * 45, -1800, 1800); L.wake(); }, (d, tap, hit) => { held = false; if (tap && hit.dataset?.p) openProject(v, +hit.dataset.p); L.wake(); });
    const ro = new ResizeObserver(build); ro.observe(stage); L.wake();
    return () => { ro.disconnect(); L.stop(); offD(); };
  }

  // 4. Orbit: projects circle the student. Tap a skill and the matching work comes to the front. ------
  function orbit(v) {
    const el = v.root, m = v.projects.length, count = {};
    v.projects.forEach(p => tagsOf(p).forEach(t => count[t] = (count[t] || 0) + 1));
    const skills = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 7);
    const pic = v.pic;
    el.innerHTML = `<div class="stage" tabindex="0" aria-label="Projects circling ${esc(v.brand)}. Use the left and right arrow keys to spin."><div class="name"><h1>${esc(v.brand)}</h1><p>${esc(v.data.tagline)}</p></div><div class="sky"><div class="me">${pic ? `<img src="${esc(pic)}" alt="Portrait of ${esc(v.brand)}" draggable="false">` : `<b>${esc(v.brand[0])}</b>`}</div>
      ${v.projects.map((p, i) => `<button type="button" class="sat" data-i="${i}"><img src="${esc(v.covers[i])}" alt="" draggable="false"><span>${esc(p.title)}</span>${meter(v, i)}</button>`).join('')}</div>
      <div class="skills"><p id="pf-sk">Show my work in</p><div role="group" aria-labelledby="pf-sk">${skills.map(t => `<button type="button" aria-pressed="false">${esc(t)}</button>`).join('')}${btn('hold', '', 'pause')}</div></div></div>${below(v)}`;
    const stage = el.querySelector('.stage'), sats = [...el.querySelectorAll('.sat')], chips = [...el.querySelectorAll('.skills button[aria-pressed]')], hold = el.querySelector('.hold');
    const st = sats.map((e, i) => ({ e, a: i / m * 2 * Math.PI, g: 0, d: 1, dg: 1 })); let spin = .9, vel = 0, held = false, pick = null, rx, ry, moved = false;
    function size() { const w = stage.clientWidth, h = stage.clientHeight, cw = clamp(Math.min(w * .25, h * .34), 118, 250); rx = Math.min(w / 2 - cw * (w < 600 ? .42 : .62), 560); ry = h * (w < 600 ? .21 : .17); stage.style.setProperty('--cw', cw + 'px'); draw(0); }
    function draw(dt) {
      let busy = false; const f = still.matches || !dt ? 1 : 1 - Math.exp(-dt * 5);
      st.forEach((q, i) => {
        let a = i / m * 2 * Math.PI + spin; if (pick) a = q.g; // front is a = 90 degrees
        const diff = Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a)), sp = pick ? f : 1; q.a += diff * sp; q.d += (q.dg - q.d) * f; if (Math.abs(diff * (1 - sp)) > .002 || Math.abs(q.dg - q.d) > .005) busy = true;
        const z = Math.sin(q.a), x = Math.cos(q.a) * rx, y = z * ry, k = (.78 + .24 * (z + 1) / 2) * (pick ? .8 + .3 * q.d : 1);
        q.e.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(3)}) rotate(${(Math.cos(q.a) * 5).toFixed(2)}deg)`; q.e.style.zIndex = z > 0 ? 20 + Math.round(z * 10) : 10 + Math.round(z * 9); q.e.style.opacity = .35 + .65 * q.d;
      }); return busy;
    }
    const L = loop(dt => { if (!held) { spin += vel * dt; vel *= Math.exp(-dt * 2.4); } if (w.auto && !held && !pick) spin += dt * .2; const b = draw(dt); return b || held || (w.auto && !pick) || Math.abs(vel) > .02; });
    const w = { auto: !still.matches, wake: L.wake }; pauser(hold, w);
    function choose(t) {
      if (pick && !t) { spin = st[0].a; st.forEach(q => q.dg = 1); } pick = t; chips.forEach(c => c.setAttribute('aria-pressed', c.textContent === t));
      if (t) { const yes = st.filter((q, i) => tagsOf(v.projects[i]).includes(t)), no = st.filter(q => !yes.includes(q)); const fan = (g, mid, gap) => g.sort((a, b) => Math.cos(b.a) - Math.cos(a.a)).forEach((q, i) => q.g = mid + (i - (g.length - 1) / 2) * gap);
        fan(yes, Math.PI / 2, Math.min(.95, 2.4 / yes.length)); no.sort((a, b) => Math.cos(a.a) - Math.cos(b.a)).forEach((q, i) => q.g = 1.5 * Math.PI + (i - (no.length - 1) / 2) * Math.min(.7, 2.2 / no.length)); yes.forEach(q => q.dg = 1); no.forEach(q => q.dg = 0); }
      L.wake();
    }
    chips.forEach(c => c.onclick = () => choose(pick === c.textContent ? null : c.textContent));
    sats.forEach((e, i) => e.onclick = () => { if (!moved) openProject(v, i); });
    arrows(stage, d => { if (pick) choose(null); if (still.matches) { spin -= d * 2 * Math.PI / m; draw(0); } else { vel = -d * 2.4 * 2 * Math.PI / m; L.wake(); } });
    let x0 = null; const dn = e => { if (e.target.closest('.skills')) return; x0 = e.clientX; moved = false; }, mv = e => { if (x0 === null) return; const d = e.clientX - x0; if (!moved && Math.abs(d) < 6) return; moved = true; if (pick) choose(null); held = true; x0 = e.clientX; spin -= d / rx; vel = clamp(-d / rx * 30, -4, 4); L.wake(); }, up = () => { x0 = null; held = false; L.wake(); };
    stage.addEventListener('pointerdown', dn); addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    const ro = new ResizeObserver(size); ro.observe(stage); L.wake();
    return () => { ro.disconnect(); L.stop(); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  }

  const LOOKS = { gallery, journal, ribbon, orbit };
  function mount(host, data, { look = 'gallery', studio = 'gentech', media, story } = {}, bad = new Set()) {
    const c = STUDIOS[studio] || STUDIOS.gentech, user = data._user || {}, badges = user.badgeCounts || {}, projects = (data.projects || []).length ? data.projects : [{ title: 'First project coming soon', description: 'Check back after the next checkpoint.', tags: '' }];
    const root = document.createElement('div'), dialog = document.createElement('dialog'); root.className = 'pf pf-' + look; dialog.className = 'pf-dialog';
    for (const k of ['deep', 'main', 'bright', 'pale', 'pop']) host.style.setProperty('--' + k, c[k]);
    root.style.setProperty('--n', Math.max(...String(user.brand || 'Player').split(/\s+/).map(x => x.length)));
    host.replaceChildren(root, dialog);
    const v = { media, look, story, parts: projects.map(p => story ? story.parts(p) : []), me: story ? story.aboutParts(data.about) : [], pic: okUrl(user.image), banner: okUrl(data.banner), real: data.hideRealName === false && user.realName !== user.brand ? user.realName || '' : '', root, dialog, data, user, c, projects, badges, brand: String(user.brand || 'Player').trim() || 'Player', badgeTotal: BADGES.reduce((n, b) => n + (+badges[b[0]] || 0), 0) };
    v.covers = projects.map((p, i) => bad.has(i) ? drawn(String(p.title || 'Untitled'), '', c, i) : coverOf(p, c, i)); v.urls = v.covers.map(cssUrl);
    root.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) openProject(v, +b.dataset.open, b.dataset.at); else if (e.target.closest('[data-me]')) story.openAbout(data.about, { look, colors: c, into: host }); });
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => dialog.replaceChildren()); // stops a playing video
    const undo = (LOOKS[look] || gallery)(v);
    let timer = 0, gone = false, again = null;
    const stop = () => { clearTimeout(timer); gone = true; undo(); };
    // a cover that will not load is swapped for a drawn card
    v.covers.forEach((u, i) => { if (bad.has(i) || u.startsWith('data:image/jpeg')) return; const t = new Image(); t.onerror = () => {
      if (gone) return; bad.add(i); clearTimeout(timer);
      timer = setTimeout(() => { stop(); again = mount(host, data, { look, studio, media, story }, bad); }, 250); }; t.src = u; });
    return () => { if (again) return again(); stop(); host.replaceChildren(); };
  }
  return { mount, STUDIOS, names: Object.keys(LOOKS) };
})();
