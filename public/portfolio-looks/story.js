// PFLX project stories: one project told in eight parts, plus the About Me slides.
// PFLXStory.open(project, opts) and PFLXStory.openAbout(about, opts) show them full screen.
// Saved as project.story and portfolio.about (shape: docs/PORTFOLIO_STORIES.md). The form that
// fills them in is story-editor.js. Every string here comes from a student: escape it.
window.PFLXStory = (() => {
  const SECTIONS = [['title', 'Project title'], ['client', 'Client profile'], ['empathy', 'Empathy map'], ['ideas', 'Ideation'],
    ['develop', 'Development'], ['log', 'Timelapse'], ['improve', 'Improvements'], ['final', 'Final']];
  const ABOUT = [['character', 'Character'], ['brand', 'Brand board']];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const txt = s => String(s ?? '').trim();
  const web = u => /^https:\/\//i.test(txt(u)) ? txt(u) : '';
  const pic = u => { u = txt(u); return /^(https?:|data:image\/|blob:)|^\/(?![\/\\])/i.test(u) ? u : /^public\//.test(u) ? '/' + u : ''; };
  const QUIET = { hide: 1, kind: 1, name: 1, mime: 1, date: 1, templateItem: 1 }; // these alone do not make a part "filled in"
  const filled = v => !v ? false : Array.isArray(v) ? v.some(filled) : typeof v === 'object' ? Object.keys(v).some(k => !QUIET[k] && filled(v[k])) : txt(v) !== '';
  const TITLE = ['type', 'audience', 'purpose', 'logo'];
  // A project that already shows a video or slides on its card uses it as the final part too.
  const whole = p => { const s = (p && p.story) || {}, f = s.final || {}; return filled(s) && !txt(f.media && f.media.url) && web(p.embedUrl) && p.mediaType !== 'none' ? { ...p, story: { ...s, final: { ...f, media: { url: p.embedUrl } } } } : p; };
  // Which parts a visitor will see. opts.all: the owner checking their own hidden parts.
  function parts(p, all) {
    const s = (whole(p) || {}).story || {}, hide = s.hide || {};
    const on = SECTIONS.filter(x => x[0] !== 'title' && filled(s[x[0]]) && (all || !hide[x[0]]));
    return on.length || TITLE.some(k => filled(s[k])) ? [SECTIONS[0], ...on] : [];
  }
  const aboutParts = (a, all) => ABOUT.filter(x => a && filled(a[x[0]]) && (all || !(a.hide || {})[x[0]]));

  const IMG = /\.(png|jpe?g|gif|webp|avif|bmp)(\?|#|$)/i, FILE = /\.(mp4|mov|m4v|webm|ogv|mp3|wav|aac|m4a|ogg|flac|pdf|html?|stl|gcode|obj|glb|gltf)(\?|#|$)/i;
  function kindOf(m) { // image | file (shown by pflx-media-viewer.js) | link (a framed page)
    const u = txt(m && m.url); if (!u) return '';
    if (m.kind === 'image' || /^data:image\//.test(u) || IMG.test(u)) return pic(u) ? 'image' : '';
    if (!web(u)) return '';
    return /^(video|audio|pdf|html|model|text)$/.test(m.kind || '') || (FILE.test(u) && !/^https:\/\/(www\.)?(canva|youtube|vimeo)\.com/i.test(u)) ? 'file' : 'link';
  }
  const thumb = m => kindOf(m) === 'image' ? pic(m.url) : '';
  const entries = s => ((s.log && s.log.entries) || []).filter(filled).slice().sort((a, b) => txt(a.date) < txt(b.date) ? -1 : txt(a.date) > txt(b.date) ? 1 : 0);
  const day = d => { const t = /^\d{4}-\d\d-\d\d$/.test(txt(d)) ? new Date(d + 'T12:00:00') : null; return t && !isNaN(t) ? t.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''; };
  const mins = n => { n = Math.max(0, Math.round(+n || 0)); return n < 60 ? n + ' min' : Math.floor(n / 60) + ' h' + (n % 60 ? ' ' + n % 60 + ' min' : ''); };

  // Small building blocks. Empty answers draw nothing.
  const fact = (k, v) => txt(v) ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : '';
  const facts = rows => { const h = rows.map(r => fact(...r)).join(''); return h ? `<dl class="facts">${h}</dl>` : ''; };
  const para = (v, c = '') => txt(v) ? `<p class="${c}">${esc(v)}</p>` : '';
  const face = (u, name) => pic(u) ? `<img class="face" src="${esc(pic(u))}" alt="${esc(name || 'Client')}">` : `<span class="face none" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="38" r="19"/><path d="M14 100c0-24 15-37 36-37s36 13 36 37z"/></svg></span>`;
  function slot(x, m, cls, alt) { // a picture now, or a player that starts when its slide is on screen
    const k = kindOf(m); if (!k) return '';
    if (k === 'image') return `<button type="button" class="pic ${cls}" data-big="${esc(pic(m.url))}" aria-label="See it larger: ${esc(alt)}"><img src="${esc(pic(m.url))}" alt="${esc(alt)}" loading="lazy"></button>`;
    x.media.push({ m, k, alt }); return `<div class="play ${cls}" data-m="${x.media.length - 1}"></div>`;
  }
  const head = (t, sub) => `<h2>${esc(t)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}`;

  const DRAW = {
    title(p, s, x) {
      return `<div class="opener"><div><h1>${esc(p.title || 'Untitled')}</h1>${facts([['Project type', s.type], ['Made for', s.audience], ['Why it exists', s.purpose]])}${para(p.description, 'lead')}</div>
        <div class="shot">${x.cover ? `<img src="${esc(x.cover)}" alt="">` : ''}${pic(s.logo) ? `<img class="logo" src="${esc(pic(s.logo))}" alt="Project logo">` : ''}</div></div>`;
    },
    client(p, s) {
      const c = s.client, who = txt(c.name) || 'My client';
      return `${head('Client profile')}<div class="who">${face(c.photo, who)}<div><h3>${esc(who)}</h3>${para([c.role, c.age, c.place].map(txt).filter(Boolean).join(' · '))}${txt(c.quote) ? `<blockquote>${esc(c.quote)}</blockquote>` : ''}</div></div>
        <div class="two"><section><h3>The person</h3>${facts([['Personality', c.traits], ['Values most', c.values], ['Biggest fear', c.fear]])}</section>
        <section class="brief"><h3>The design brief</h3>${para(c.conflict, 'lead')}${facts([['They use now', c.tech], ['Limits', c.limits], ['Why it matters now', c.stakes], ['Who can help', c.help], ['A win looks like', c.success]])}</section></div>`;
    },
    empathy(p, s) {
      const e = s.empathy, q = (k, t) => `<section class="q q-${k}"><h3>${t}</h3>${para(e[k]) || '<p>…</p>'}</section>`;
      return `${head('Empathy map')}<div class="map">${q('says', 'Says')}${q('thinks', 'Thinks')}${face((s.client || {}).photo, (s.client || {}).name)}${q('does', 'Does')}${q('feels', 'Feels')}</div>${txt(e.need) ? `<p class="need"><b>The problem</b> ${esc(e.need)}</p>` : ''}`;
    },
    ideas(p, s, x) {
      const d = s.ideas, n = (d.notes || []).filter(o => txt(o && o.text)), k = (d.sketches || []).filter(o => o && (pic(o.img) || txt(o.text)));
      return `${head('Ideation', 'Notes and sketches from SparkLab')}${n.length ? `<ul class="notes">${n.map((o, i) => `<li class="n${i % 6}">${txt(o.how) ? `<b>${esc(o.how)}</b>` : ''}${esc(o.text)}</li>`).join('')}</ul>` : ''}
        ${k.length ? `<ol class="sketches">${k.map((o, i) => `<li>${slot(x, { url: o.img, kind: 'image' }, '', o.text || 'Idea ' + (i + 1))}<p><b>Idea ${i + 1}</b> ${esc(o.text)}</p></li>`).join('')}</ol>` : ''}${txt(d.big) ? `<p class="need"><b>The idea we chose</b> ${esc(d.big)}</p>` : ''}`;
    },
    develop(p, s, x) {
      const d = s.develop, t = { slideshow: 'Development slideshow', pitch: 'Development pitch' }[d.kind] || 'Development infographic', k = (d.shots || []).filter(o => o && (pic(o.img) || txt(o.text)));
      return `${head(t)}${para(d.about, 'lead')}<div class="dev${k.length ? ' side' : ''}">${slot(x, d.main, 'main', t)}${k.length ? `<ul class="shots">${k.map(o => `<li>${slot(x, { url: o.img, kind: 'image' }, '', o.text || 'Development picture')}${para(o.text)}</li>`).join('')}</ul>` : ''}</div>`;
    },
    log(p, s) {
      const e = entries(s), total = e.reduce((a, o) => a + (+o.mins || 0), 0), top = Math.max(1, ...e.map(o => +o.mins || 0));
      return `${head('Timelapse', `${e.length} growth log${e.length === 1 ? '' : 's'}${total ? ', ' + mins(total) + ' of building' : ''}`)}
        <div class="lapse"><div class="film"></div><div class="card"></div>
        <div class="reel"${e.length < 2 ? ' hidden' : ''}><button type="button" class="round run" aria-label="Play the timelapse"></button><div class="bars">${e.map((o, i) => `<i style="height:${Math.round(18 + 82 * (+o.mins || 0) / top)}%"></i>`).join('')}<input type="range" min="0" max="${e.length - 1}" value="0" step="1" aria-label="Day"></div></div></div>`;
    },
    improve(p, s, x) {
      const d = s.improve, a = thumb(d.before), b = thumb(d.after), cap = (t, o) => txt(o && o.url) ? `<figure><figcaption>${t}</figcaption>${slot(x, o, '', t)}</figure>` : '';
      return `${head('Improvements')}${a && b ? `<div class="compare" style="--at:50%"><img src="${esc(b)}" alt="After"><img class="old" src="${esc(a)}" alt="Before"><span>Before</span><span>After</span><i></i><input type="range" min="0" max="100" value="50" aria-label="Slide to compare before and after"></div>` : cap('Before', d.before) + cap('After', d.after) ? `<div class="two pair">${cap('Before', d.before)}${cap('After', d.after)}</div>` : ''}
        ${facts([['Feedback I got', d.feedback], ['What I changed', d.changed]])}`;
    },
    final(p, s, x) {
      const d = s.final, link = /^https?:/i.test(txt(p.url)) ? txt(p.url) : '';
      return `${head(txt(d.headline) || p.title || 'The final')}${slot(x, d.media, 'main wide', 'Final project')}${para(d.about, 'lead')}${link ? `<a class="go" href="${esc(link)}" target="_blank" rel="noopener">${esc(p.linkLabel || 'View project')}</a>` : ''}`;
    },
    character(a) {
      const c = a.character, list = (t, v) => { const r = (v || []).map(txt).filter(Boolean); return r.length ? `<section><h3>${t}</h3><ul class="chips">${r.map(o => `<li>${esc(o)}</li>`).join('')}</ul></section>` : ''; };
      return `<div class="opener"><div><h1>${esc(c.name || 'My character')}</h1>${para(c.story, 'lead')}${list('My personality', c.traits)}${list('What I enjoy', c.enjoy)}${list('What makes me different', c.different)}</div>
        <div class="shot tall">${pic(c.img) ? `<img src="${esc(pic(c.img))}" alt="${esc(c.name || 'Character')}">` : ''}</div></div>`;
    },
    brand(a) {
      const b = a.brand, f = b.fonts || {}, col = (b.colors || []).filter(h => /^#[0-9a-f]{6}$/i.test(txt(h)));
      return `<div class="board">${pic(b.logo) ? `<div class="mark"><img src="${esc(pic(b.logo))}" alt="${esc(b.name || 'Brand')} logo"></div>` : ''}<div><h1>${esc(b.name || 'My brand')}</h1>${para(b.slogan, 'sub')}${txt(b.vision) ? `<p class="lead">${esc(b.vision)}</p>` : ''}</div></div>
        ${col.length ? `<ul class="swatches">${col.map(h => `<li style="background:${h};color:${parseInt(h.slice(1, 3), 16) * .3 + parseInt(h.slice(3, 5), 16) * .59 + parseInt(h.slice(5), 16) * .11 > 140 ? '#111' : '#fff'}">${h.toUpperCase()}</li>`).join('')}</ul>` : ''}${facts([['Titles', f.titles], ['Subheads', f.subs], ['Body text', f.body]])}`;
    }
  };

  const ICON = { prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', pause: 'M8 5v14M16 5v14', play: 'M8 5l11 7-11 7z', shut: 'M6 6l12 12M18 6L6 18' };
  const icon = n => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
  const CLASSIC = { deep: '#05070f', main: '#0b6f8a', bright: '#5ce1e6', pale: '#d9f7f8', pop: '#f5c842' };
  let lib = null;
  const viewer = () => window.PflxMedia ? Promise.resolve() : lib || (lib = new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/public/pflx-media-viewer.js'; s.onload = ok; s.onerror = () => { lib = null; no(); }; document.head.appendChild(s); }));
  function fonts() {
    if (document.getElementById('pflx-story-fonts') || [...document.fonts].some(f => /Audiowide/.test(f.family))) return;
    const l = document.createElement('link'); l.id = 'pflx-story-fonts'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Audiowide&family=Exo+2:wght@400;500;600;700&display=swap'; document.head.appendChild(l);
  }
  const SAFE = 'allow-scripts allow-presentation allow-popups allow-popups-to-escape-sandbox allow-forms';
  function start(el, o) { // returns the undo
    if (o.k === 'link') {
      const src = window.pflxEmbedSrc ? window.pflxEmbedSrc(o.m.url) : o.m.url; let own = true; try { own = new URL(src).host === location.host; } catch (e) {}
      if (!web(src)) return () => {};
      el.innerHTML = `<iframe title="${esc(o.alt)}" src="${esc(src)}" sandbox="${SAFE}${own ? '' : ' allow-same-origin'}" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><a href="${esc(o.m.url)}" target="_blank" rel="noopener">Open in a new tab</a>`;
      return () => el.replaceChildren();
    }
    let v = null, gone = false;
    viewer().then(() => { if (!gone) v = window.PflxMedia.mount(el, { url: o.m.url, name: o.m.name || o.m.url, mime: o.m.mime, kind: o.m.kind, title: o.alt }); },
      () => { if (!gone) el.innerHTML = `<a href="${esc(o.m.url)}" target="_blank" rel="noopener">Open the file</a>`; });
    return () => { gone = true; if (v) v.destroy(); el.replaceChildren(); };
  }

  function timelapse(sl, list) {
    const film = sl.querySelector('.film'), card = sl.querySelector('.card'), run = sl.querySelector('.run'), bar = sl.querySelector('input'), bars = [...sl.querySelectorAll('.bars i')]; let at = -1, timer = 0;
    film.innerHTML = list.map((e, i) => pic(e.img) ? `<img src="${esc(pic(e.img))}" alt="Day ${i + 1}" loading="lazy">` : `<div class="blank"><b>Day ${i + 1}</b></div>`).join('');
    const show = i => { if (i === at || !list[i]) return; at = i; const e = list[i]; bar.value = i; bar.setAttribute('aria-valuetext', `Day ${i + 1}${day(e.date) ? ', ' + day(e.date) : ''}`);
      [...film.children].forEach((c, k) => c.classList.toggle('on', k === i)); bars.forEach((b, k) => b.classList.toggle('on', k <= i));
      card.innerHTML = `<h3>Day ${i + 1}</h3>${para([day(e.date), +e.mins ? mins(e.mins) : ''].filter(Boolean).join(' · '))}${facts([['I started with', e.start], ['My goal', e.goal], ['I ended with', e.end], ['Next', e.next]])}`; };
    const set = on => { clearInterval(timer); timer = 0; if (on) { if (at >= list.length - 1) show(0); timer = setInterval(() => { if (at >= list.length - 1) set(false); else show(at + 1); }, 2200); } run.innerHTML = icon(on ? 'pause' : 'play'); run.setAttribute('aria-label', on ? 'Pause the timelapse' : 'Play the timelapse'); };
    run.onclick = () => set(!timer); bar.oninput = () => { set(false); show(+bar.value); }; set(false); show(0);
    return { go: () => { if (!still.matches && list.length > 1) set(true); }, stop: () => set(false) };
  }

  let openNow = null;
  function deck(data, list, o) { // one full-screen set of slides
    if (openNow) openNow(); fonts();
    const host = document.createElement('div'), root = host.attachShadow({ mode: 'open' }), css = document.createElement('link'), d = document.createElement('dialog'), back = document.activeElement, c = o.colors || CLASSIC, s = data.story || data, x = { media: [], cover: pic(o.cover) };
    host.className = 'pflx-story'; css.rel = 'stylesheet'; css.href = '/public/portfolio-looks/story.css';
    d.className = 'deck d-' + (/^(gallery|journal|ribbon|orbit)$/.test(o.look || '') ? o.look : 'classic'); d.setAttribute('aria-label', o.name || 'Project story');
    for (const k of Object.keys(CLASSIC)) d.style.setProperty('--' + k, c[k] || CLASSIC[k]);
    d.innerHTML = `<header><b>${esc(o.name)}</b><button type="button" class="round shut" aria-label="Close">${icon('shut')}</button></header>
      <div class="track" tabindex="0" aria-label="Slides. Use the left and right arrow keys.">${list.map(([id, label], i) => `<section class="sl sl-${id}" aria-label="${label}, ${i + 1} of ${list.length}"><div class="in">${DRAW[id](data, s, x)}</div></section>`).join('')}</div>
      <nav aria-label="Parts">${list.length > 1 ? `<button type="button" class="round prev" aria-label="Previous part">${icon('prev')}</button><ol>${list.map(([, label], i) => `<li><button type="button" data-go="${i}"><i></i><span>${label}</span></button></li>`).join('')}</ol><button type="button" class="round next" aria-label="Next part">${icon('next')}</button>` : ''}</nav>`;
    const track = d.querySelector('.track'), sl = [...d.querySelectorAll('.sl')], tabs = [...d.querySelectorAll('[data-go]')]; let at = -1, live = [], lapse = null;
    const li = list.findIndex(y => y[0] === 'log'); if (li >= 0) lapse = timelapse(sl[li], entries(s));
    const stop = () => { live.forEach(f => f()); live = []; if (lapse) lapse.stop(); };
    const enter = i => { if (i === at || !sl[i]) return; stop(); at = i;
      sl.forEach((e, k) => { e.inert = k !== i; }); tabs.forEach((t, k) => { t.toggleAttribute('aria-current', k === i); t.classList.toggle('done', k < i); });
      const p = d.querySelector('.prev'), n = d.querySelector('.next'); if (p) { p.disabled = !i; n.disabled = i === sl.length - 1; }
      sl[i].querySelectorAll('[data-m]').forEach(e => live.push(start(e, x.media[+e.dataset.m]))); if (i === li) lapse.go(); };
    const go = (i, now) => { i = Math.max(0, Math.min(sl.length - 1, i)); track.scrollTo({ left: i * track.clientWidth, behavior: now || still.matches ? 'instant' : 'smooth' }); enter(i); hold = Date.now(); };
    let hold = 0, t = 0;
    track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { if (Date.now() - hold > 120) enter(Math.round(track.scrollLeft / track.clientWidth)); }, 90); });
    const ro = new ResizeObserver(() => { if (at >= 0) track.scrollTo({ left: at * track.clientWidth, behavior: 'instant' }); }); ro.observe(track);
    const big = (u, alt) => { const b = document.createElement('dialog'); b.className = 'big'; b.innerHTML = `<button type="button" class="round shut" aria-label="Close">${icon('shut')}</button><img src="${esc(u)}" alt="${esc(alt)}">`; d.append(b); b.onclick = () => b.close(); b.addEventListener('close', e => { e.stopPropagation(); b.remove(); }); b.showModal(); };
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.closest('.big')) return; if (b.dataset.go) go(+b.dataset.go); else if (b.dataset.big) big(b.dataset.big, b.firstElementChild.alt); else if (b.matches('.prev')) go(at - 1); else if (b.matches('.next')) go(at + 1); else if (b.matches('.shut')) d.close(); });
    d.addEventListener('input', e => { const c = e.target.closest('.compare'); if (c) c.style.setProperty('--at', e.target.value + '%'); });
    d.addEventListener('keydown', e => { e.stopPropagation(); const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k && !e.target.matches('input') && !d.querySelector('.big')) { e.preventDefault(); go(at + k); } });
    let gone = false;
    const end = () => { if (gone) return; gone = true; openNow = null; stop(); ro.disconnect(); host.remove(); if (back && back.focus) back.focus(); };
    d.addEventListener('close', end); openNow = () => { if (d.open) d.close(); end(); };
    root.append(css, d); (o.into || document.body).appendChild(host);
    const ready = () => { if (gone || d.open) return; d.showModal(); track.focus({ preventScroll: true }); go(Math.max(0, list.findIndex(y => y[0] === o.at)), true); };
    css.onload = ready; css.onerror = end;
    return true;
  }
  const open = (p, o = {}) => { const l = parts(p, o.all); return l.length ? deck(whole(p), l, { cover: p.coverImage, name: p.title || 'Project', ...o }) : false; };
  const openAbout = (a, o = {}) => { const l = aboutParts(a, o.all); return l.length ? deck(a, l, { name: 'About me', ...o }) : false; };
  // Frames for a small preview strip on a card.
  const frames = p => p.story && !(p.story.hide || {}).log ? entries(p.story).map(e => pic(e.img)).filter(Boolean) : [];
  return { SECTIONS, ABOUT, parts, aboutParts, filled, kindOf, frames, open, openAbout, close: () => openNow && openNow(), fonts };
})();
