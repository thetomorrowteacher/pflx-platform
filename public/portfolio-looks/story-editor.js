// The form behind a project story and the About Me slides. preview.html opens it:
// PFLXStoryEditor.open({ mode: 'project' | 'about', value, at, link, onSave(value) })
// `link` holds the platform's own helpers, so this file never talks to a database itself:
// { image(file) -> url, file(file) -> url, creations() -> [], answers() -> { part: value }, colors }
window.PFLXStoryEditor = (() => {
  const S = window.PFLXStory, esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), txt = s => String(s ?? '').trim();
  const NEXUS = 'https://nexusstudio.thetomorrowteacher.org/';
  const WAYS = ['', 'Brainstorming', 'Worst Idea', 'Mind Mapping', 'Brainwriting', 'Questioning Assumptions', 'SCAMPER', 'Sketching'];
  const SAFE = 'Use a nickname. Never a real name, school or address.';
  // [path, label, type, hint]. Types: line, text, pic, media, link, color, plus the repeating lists below.
  const STEPS = {
    title: { tip: 'Name your project and say who it is for.', nexus: 'design', f: [['title', 'Project title', 'line', 'Required'], ['story.type', 'Project type', 'line', 'A game, a film, a product…'], ['story.audience', 'Who is it for?', 'line', 'Kids who walk home alone'], ['story.purpose', 'Why does it exist?', 'text', 'It helps them…'],
      ['description', 'Short description', 'text', 'What you built and how'], ['coverImage', 'Cover picture', 'pic'], ['story.logo', 'Project logo', 'pic'], ['tags', 'Skills', 'line', 'Game design, 3D, Art'], ['url', 'Link to the project', 'link', 'https://'], ['linkLabel', 'Words on the link button', 'line', 'View project'], ['embedUrl', 'Video or slides to show on the card', 'link', 'YouTube, Vimeo, Canva or Google Slides link']] },
    client: { tip: 'Who did you build this for? Real or made up.', warn: SAFE + ' A drawing or avatar is safer than a photo.', answers: 1, f: [['story.client.name', 'Client nickname', 'line', 'Captain Mo'], ['story.client.photo', 'Picture of your client', 'pic'], ['story.client.role', 'What do they do?', 'line', 'Student, baker, goalkeeper…'], ['story.client.age', 'Age group', 'line', 'Teen, adult, 60s'], ['story.client.place', 'Place and year', 'line', 'Neo Harbor, 2075'], ['story.client.quote', 'Something they say', 'text', 'I just want to be heard.'],
      ['story.client.traits', 'Personality', 'line', 'Shy, funny, never gives up'], ['story.client.values', 'What matters most to them?', 'text'], ['story.client.fear', 'Biggest fear', 'text'], ['story.client.conflict', 'Their problem in one sentence', 'text'], ['story.client.tech', 'What do they use now?', 'text', 'Tools, apps and systems they have'], ['story.client.limits', 'Limits', 'text', 'Money, time, rules, space'], ['story.client.stakes', 'What happens if nobody helps?', 'text'], ['story.client.help', 'Who or what can help?', 'text'], ['story.client.success', 'What does a win look like to them?', 'text']] },
    empathy: { tip: 'Step into your client’s shoes.', answers: 1, f: [['story.empathy.says', 'Says', 'text', 'What do they say a lot?'], ['story.empathy.thinks', 'Thinks', 'text', 'What is on their mind?'], ['story.empathy.does', 'Does', 'text', 'What do they do each day?'], ['story.empathy.feels', 'Feels', 'text', 'How do they feel about it?'], ['story.empathy.need', 'Problem statement', 'text', 'My client needs… because…']] },
    ideas: { tip: 'Your notes and sketches from SparkLab, the ideation development game.', answers: 1, nexus: 'whiteboard', f: [['story.ideas.notes', 'Sticky notes', 'notes'], ['story.ideas.sketches', 'Drafts and sketches', 'sketches'], ['story.ideas.big', 'The idea you chose', 'text']] },
    develop: { tip: 'Show how you built it: an infographic, a slideshow or a pitch.', nexus: 'design', f: [['story.develop.kind', 'What are you showing?', 'kind'], ['story.develop.main', 'Your infographic, slideshow or pitch', 'media', 'Canva, Google Slides or video link'], ['story.develop.about', 'Tell us about it', 'text'], ['story.develop.shots', 'Behind the scenes', 'shots']] },
    log: { tip: 'One entry for each day you build. They play as a timelapse.', answers: 1, f: [['story.log.entries', 'Growth logs', 'log']] },
    improve: { tip: 'Show what you changed after feedback. Two pictures make a slider.', nexus: 'design', f: [['story.improve.before', 'Before', 'media', 'Link'], ['story.improve.after', 'After', 'media', 'Link'], ['story.improve.feedback', 'What feedback did you get?', 'text'], ['story.improve.changed', 'What did you change?', 'text']] },
    final: { tip: 'Your trailer or marketing presentation.', nexus: 'post-production', f: [['story.final.headline', 'Headline', 'line', 'One line that sells it'], ['story.final.media', 'Trailer or presentation', 'media', 'YouTube, Vimeo, Canva or Google Slides link'], ['story.final.about', 'Tell your audience about it', 'text']] },
    character: { tip: 'Meet the character you play in PFLX.', nexus: 'characters', f: [['character.name', 'Character name', 'line'], ['character.img', 'Character picture', 'pic'], ['character.story', 'Backstory', 'text'], ['character.traits', 'Three words for your personality', 'three'], ['character.enjoy', 'Three things you enjoy', 'three'], ['character.different', 'Three things that make you different', 'three']] },
    brand: { tip: 'Your brand board.', nexus: 'design', f: [['brand.name', 'Brand name', 'line'], ['brand.slogan', 'Slogan', 'line'], ['brand.vision', 'Vision statement', 'text'], ['brand.logo', 'Logo', 'pic'], ['brand.colors', 'Brand colors', 'colors'], ['brand.fonts.titles', 'Font for titles', 'line'], ['brand.fonts.subs', 'Font for subheads', 'line'], ['brand.fonts.body', 'Font for body text', 'line']] }
  };
  const get = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
  const put = (o, p, v) => { const k = p.split('.'), l = k.pop(); let a = o; k.forEach((x, i) => { if (a[x] == null || typeof a[x] !== 'object') a[x] = /^\d+$/.test(k[i + 1] ?? l) ? [] : {}; a = a[x]; }); a[l] = v; };
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

  // Reads the text that a module or Helm copies: "Start: …", "Goal: …", one block for each entry.
  function readLogs(s) {
    const keys = { date: 'date', start: 'start', 'start of the day': 'start', goal: 'goal', "today's goal": 'goal', end: 'end', minutes: 'mins', next: 'next', 'next goal': 'next', photo: 'img' }, out = []; let e = null, last = '';
    for (const raw of String(s).split(/\r?\n/)) {
      const l = raw.trim(), m = l.match(/^([A-Za-z' ]{3,18}):\s*(.*)$/), k = m && keys[m[1].toLowerCase()];
      if (/growth log\s*\d+/i.test(l)) { e = {}; out.push(e); last = ''; continue; }
      if (k) { if (!e || (k !== 'img' && e[k] !== undefined)) { e = {}; out.push(e); } if (k === 'mins') e.mins = parseInt(m[2], 10) || ''; else if (k === 'date') { const d = new Date(m[2]); e.date = /^\d{4}-\d\d-\d\d$/.test(m[2]) ? m[2] : isNaN(d) ? '' : new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); } else e[k] = m[2]; last = k; }
      else if (l && e && last && !/^(date|mins|img)$/.test(last)) e[last] += '\n' + l;
      else if (l && !e) { e = { end: l }; out.push(e); last = 'end'; }
    }
    return out.filter(x => S.filled({ a: x.start, b: x.goal, c: x.end, d: x.next, e: x.img })).map(x => ({ ...x, date: x.date || today() }));
  }

  const CSS = `
  .pfs{width:min(1040px,94vw);height:min(820px,92vh);max-width:none;max-height:none;padding:0;border:1px solid rgba(0,240,255,.25);border-radius:20px;background:#12121c;color:#e0e6ff;font:15px/1.5 'Jura',sans-serif;overflow:hidden}
  .pfs[open]{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto}
  .pfs::backdrop{background:rgba(0,0,0,.78)}
  .pfs *{box-sizing:border-box}.pfs [hidden]{display:none!important}
  .pfs header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 24px 10px}
  .pfs h3{margin:0;color:#fff;font:700 19px 'Orbitron',sans-serif;letter-spacing:.04em}
  .pfs h4{margin:0;color:#fff;font-size:20px}
  .pfs button,.pfs .pfs-b{min-height:44px;padding:9px 16px;border-radius:10px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.05);color:#e0e6ff;font:700 14px 'Jura',sans-serif;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
  .pfs button:hover,.pfs .pfs-b:hover{background:rgba(0,240,255,.12)}
  .pfs .yes{border-color:#22c55e;background:rgba(34,197,94,.16);color:#7df0a5}
  .pfs .see{border-color:#f5c842;background:rgba(245,200,66,.1);color:#f5d978}
  .pfs .nex{border-color:#8b5cf6;background:rgba(139,92,246,.16);color:#cdbcff}
  .pfs :focus-visible{outline:2px solid #fff;outline-offset:2px}
  .pfs-steps{display:flex;gap:6px;padding:0 24px 12px;overflow-x:auto;scrollbar-width:thin}
  .pfs .pfs-steps button{flex:1 0 auto;padding:6px 12px;font-size:13px;gap:7px}
  .pfs-steps [aria-current]{border-color:#00f0ff!important;background:rgba(0,240,255,.14)!important;color:#fff!important}
  .pfs-steps .ok::before{content:"✓";color:#7df0a5}
  .pfs-body{overflow-y:auto;padding:6px 24px 28px}
  .pfs-in{max-width:760px;margin:auto}.pfs-body p{margin:4px 0 0;color:rgba(224,230,255,.82)}
  .pfs .warn{margin-top:12px;padding:10px 14px;border-radius:10px;background:rgba(245,200,66,.12);color:#f8e3a0}
  .pfs-tools{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
  .pfs label,.pfs .lab{display:block;margin:18px 0 6px;font-weight:700;color:#fff}
  .pfs :is(input,textarea,select):not([type=checkbox],[type=color],[type=file]){width:100%;min-height:44px;padding:10px 12px;border:1px solid rgba(0,240,255,.28);border-radius:10px;background:#0a1228;color:#eef2ff;font:500 16px 'Jura',sans-serif}
  .pfs textarea{min-height:84px;resize:vertical}
  .pfs ::placeholder{color:rgba(224,230,255,.52)}
  .pfs .show{display:flex;align-items:center;gap:12px;min-height:44px;margin:16px 0 0}
  .pfs input[type=checkbox]{width:22px;height:22px;accent-color:#00c8d6;flex:none}
  .pfs .med{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
  .pfs .med .now{display:flex;align-items:center;gap:12px;flex:1 1 100%}
  .pfs .med img{height:84px;max-width:150px;object-fit:cover;border-radius:10px;background:#fff}
  .pfs .med input{flex:1 1 220px;width:auto!important}
  .pfs .item{margin-top:12px;padding:14px 16px 16px;border:1px solid rgba(255,255,255,.14);border-radius:14px}
  .pfs .item>.top{display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:700}
  .pfs .pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:0 16px}
  .pfs .cols{display:flex;flex-wrap:wrap;gap:10px}.pfs input[type=color]{width:62px;height:48px;padding:3px;border:1px solid rgba(255,255,255,.3);border-radius:10px;background:none;cursor:pointer}
  .pfs footer{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:14px 24px;border-top:1px solid rgba(255,255,255,.1)}
  .pfs footer .say{flex:1;min-width:120px;color:#f8e3a0}
  .pfs-over{position:absolute;inset:0;z-index:2;background:#12121c;display:grid;grid-template-rows:auto minmax(0,1fr)}
  .pfs-over>div:first-child{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:14px 20px}.pfs-over>div:first-child b{flex:1;font-size:17px;color:#fff}
  .pfs-over iframe{width:100%;height:100%;border:0;background:#05070f}
  .pfs-list{overflow-y:auto;padding:6px 20px 24px;display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px;align-content:start}
  .pfs .pfs-list button{display:grid;gap:8px;padding:8px;text-align:left;justify-content:stretch;align-content:start}
  .pfs-list img,.pfs-list i{display:grid;place-items:center;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px;background:#0a1228;font-style:normal;color:#00f0ff}
  .pfs-list p{grid-column:1/-1;font-size:16px}
  @media(max-width:640px){.pfs{width:100vw;height:100dvh;border-radius:0;border:0}.pfs header,.pfs footer,.pfs-body{padding-inline:16px}.pfs-steps{padding-inline:16px}.pfs footer button{flex:1 1 auto;padding-inline:10px}.pfs footer .say:empty{display:none}.pfs footer .say{flex-basis:100%}}`;

  function open({ mode = 'project', value, at, link, onSave }) {
    if (document.querySelector('.pfs')) return;
    const list = mode === 'about' ? S.ABOUT : S.SECTIONS, base = mode === 'about' ? '' : 'story.', d = document.createElement('dialog'), v = JSON.parse(JSON.stringify(value || {})), isNew = mode === 'project' && !v.title;
    if (mode === 'project' && !v.story) v.story = {}; const box = mode === 'about' ? v : v.story;
    if (!box.hide) box.hide = mode === 'about' ? {} : { client: true, empathy: true }; // client parts stay private until the student shows them
    let step = list.some(x => x[0] === at) ? at : list[0][0], dirty = false, busy = 0, n = 0, over = null;
    d.className = 'pfs'; d.setAttribute('aria-labelledby', 'pfs-t');
    d.innerHTML = `<style>${CSS}</style><header><h3 id="pfs-t">${mode === 'about' ? 'About me slides' : isNew ? 'New project' : 'Edit project'}</h3><button type="button" data-a="shut">Close</button></header><div class="pfs-steps" role="group" aria-label="Parts"></div><div class="pfs-body"></div><footer></footer>`;
    const body = d.querySelector('.pfs-body'), steps = d.querySelector('.pfs-steps'), foot = d.querySelector('footer');
    const say = m => { const s = foot.querySelector('.say'); if (s) s.textContent = m; };

    // Form pieces
    const inp = (p, hint, type = 'text', more = '') => `<input id="pfs-${++n}" type="${type}" data-p="${p}" value="${esc(get(v, p) ?? '')}" placeholder="${esc(hint || '')}" autocomplete="off" ${more}>`;
    const area = (p, hint) => `<textarea id="pfs-${++n}" data-p="${p}" maxlength="1500" placeholder="${esc(hint || '')}">${esc(get(v, p) ?? '')}</textarea>`;
    const lab = (l, html) => `<div><label for="pfs-${n}">${l}</label>${html}</div>`;
    const field = (l, make) => { const h = make(); return lab(l, h); };
    function med(p, l, hint, only) { // only: 'pic' stores a plain address; otherwise { url, name, mime, kind }
      const m = only ? { url: get(v, p), kind: 'image' } : get(v, p) || {}, u = txt(m.url), img = S.kindOf(m) === 'image';
      return `<div><span class="lab" id="pfs-${++n}">${l}</span><div class="med" role="group" aria-labelledby="pfs-${n}">${u ? `<div class="now">${img ? `<img src="${esc(u.replace(/^public\//, '/public/'))}" alt="">` : `<span>${esc(m.name || u)}</span>`}<button type="button" data-a="clear" data-to="${p}" data-only="${only || ''}">Remove</button></div>` : ''}
        <button type="button" data-a="upload" data-to="${p}" data-only="${only || ''}">Upload</button><button type="button" class="nex" data-a="pick" data-to="${p}" data-only="${only || ''}">From Nexus Studio</button>${u ? '' : `<input type="url" data-link="${p}" data-only="${only || ''}" placeholder="${esc(hint || 'or paste a picture link')}" aria-label="Link for ${esc(l)}">`}</div></div>`;
    }
    const rows = (p, min) => { const a = get(v, p) || []; return Math.max(min, a.length); };
    const LISTS = {
      notes: p => `<div class="pair">${Array.from({ length: 6 }, (_, i) => `<div class="item"><div class="top">Note ${i + 1}</div>${field('SparkLab technique', () => `<select id="pfs-${++n}" data-p="${p}.${i}.how">${WAYS.map(w => `<option value="${w}"${w === (get(v, `${p}.${i}.how`) || '') ? ' selected' : ''}>${w || 'Pick one'}</option>`).join('')}</select>`)}${field('Your note', () => area(`${p}.${i}.text`))}</div>`).join('')}</div>`,
      sketches: p => Array.from({ length: 3 }, (_, i) => `<div class="item"><div class="top">Idea ${i + 1}</div>${med(`${p}.${i}.img`, 'Sketch', '', 'pic')}${field('What is it?', () => inp(`${p}.${i}.text`))}</div>`).join(''),
      shots: p => Array.from({ length: 3 }, (_, i) => `<div class="item"><div class="top">Picture ${i + 1}</div>${med(`${p}.${i}.img`, 'Draft, sketch or storyboard', '', 'pic')}${field('Caption', () => inp(`${p}.${i}.text`))}</div>`).join(''),
      log: p => `<div class="pfs-tools"><button type="button" data-a="day">Add today</button><button type="button" data-a="paste">Paste from Helm</button></div><div class="item" data-paste hidden>${field('Paste your growth logs here', () => `<textarea id="pfs-${++n}" data-logs></textarea>`)}<div class="pfs-tools"><button type="button" class="yes" data-a="read">Add these logs</button></div></div>
        ${Array.from({ length: rows(p, 0) }, (_, i) => i).sort((a, b) => txt(get(v, `${p}.${b}.date`)) < txt(get(v, `${p}.${a}.date`)) ? -1 : 1).map(i => `<div class="item"><div class="top"><span>${esc(get(v, `${p}.${i}.date`) || 'Growth log')}</span><button type="button" data-a="drop" data-i="${i}" aria-label="Remove this log">Remove</button></div><div class="pair">${field('Date', () => inp(`${p}.${i}.date`, '', 'date'))}${field('Minutes you built', () => inp(`${p}.${i}.mins`, '30', 'number', 'min="0" max="600"'))}${field('What did you have at the start?', () => area(`${p}.${i}.start`))}${field('Goal for the day', () => area(`${p}.${i}.goal`))}${field('What did you have at the end?', () => area(`${p}.${i}.end`))}${field('Next goal', () => area(`${p}.${i}.next`))}</div>${med(`${p}.${i}.img`, 'Picture of your work that day', '', 'pic')}</div>`).join('')}`,
      three: p => `<div class="pair">${[0, 1, 2].map(i => inp(`${p}.${i}`, '', 'text', `aria-label="${i + 1} of 3" maxlength="60"`)).join('')}</div>`,
      colors: p => `<div class="cols">${[0, 1, 2, 3, 4].map(i => `<input type="color" data-p="${p}.${i}" aria-label="Color ${i + 1}" value="${/^#[0-9a-f]{6}$/i.test(get(v, `${p}.${i}`) || '') ? get(v, `${p}.${i}`) : '#12121c'}">`).join('')}</div>`
    };
    const draw1 = ([p, l, t, hint]) => t === 'line' ? field(l, () => inp(p, hint, 'text', 'maxlength="160"')) : t === 'link' ? field(l, () => inp(p, hint, 'url')) : t === 'text' ? field(l, () => area(p, hint))
      : t === 'pic' ? med(p, l, hint, 'pic') : t === 'media' ? med(p, l, hint) : t === 'kind' ? field(l, () => `<select id="pfs-${++n}" data-p="${p}">${[['infographic', 'Infographic'], ['slideshow', 'Slideshow'], ['pitch', 'Pitch']].map(k => `<option value="${k[0]}"${k[0] === get(v, p) ? ' selected' : ''}>${k[1]}</option>`).join('')}</select>`) : `<div><span class="lab">${l}</span>${LISTS[t](p)}</div>`;
    steps.innerHTML = list.map(([id, l]) => `<button type="button" data-go="${id}">${l}</button>`).join('');
    const ticks = () => { for (const b of steps.children) { const id = b.dataset.go; b.className = (id === 'title' ? txt(v.title) : S.filled(box[id])) ? 'ok' : ''; if (id === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); } }; // kept in place: a click that also leaves a field would be lost if they were rebuilt
    function footer(ask) {
      const i = list.findIndex(x => x[0] === step);
      if (!ask && foot.dataset.on === step) return say('');
      foot.dataset.on = ask ? 'ask' : step; foot.innerHTML = ask ? `<span class="say" role="status">Save your changes?</span><button type="button" class="yes" data-a="save">Save</button><button type="button" data-a="lose">Close without saving</button><button type="button" data-a="stay">Keep editing</button>`
        : `<button type="button" data-a="prev"${i ? '' : ' hidden'}>Back</button><button type="button" data-a="next"${i < list.length - 1 ? '' : ' hidden'}>Next</button><span class="say" role="status"></span><button type="button" class="see" data-a="see">See my slides</button><button type="button" class="yes" data-a="save">Save</button>`;
    }
    function draw(keep) {
      const q = STEPS[step], top = keep ? body.scrollTop : 0; n = 0;
      body.innerHTML = `<div class="pfs-in"><h4>${list.find(x => x[0] === step)[1]}</h4><p>${q.tip}</p>${q.warn ? `<p class="warn">${q.warn}</p>` : ''}
        ${step === 'title' ? '' : `<label class="show"><input type="checkbox" data-show ${box.hide[step] ? '' : 'checked'}>Show this part on my public page</label>`}
        ${q.answers || q.nexus ? `<div class="pfs-tools">${q.answers ? '<button type="button" data-a="answers">Bring in my module answers</button>' : ''}${q.nexus ? '<button type="button" class="nex" data-a="nexus">Make it in Nexus Studio</button>' : ''}</div>` : ''}${q.f.map(draw1).join('')}</div>`;
      ticks(); footer(); body.scrollTop = top; if (!keep) steps.querySelector('[aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    const to = id => { step = id; draw(); body.querySelector('h4').tabIndex = -1; body.querySelector('h4').focus({ preventScroll: true }); };
    const setMedia = (p, only, m) => { put(v, p, only ? m.url : m); dirty = true; draw(true); };
    function shut() { if (busy) return say('Still uploading. One moment.'); if (dirty) return footer(true), foot.querySelector('.yes').focus(); d.close(); }

    function upload(p, only) {
      const f = document.createElement('input'); f.type = 'file'; f.accept = only ? 'image/*' : 'image/*,video/mp4,video/webm,audio/*,.pdf,.glb,.stl,.obj';
      f.onchange = async () => {
        const file = f.files[0]; if (!file) return; const img = /^image\//.test(file.type);
        if (only && !img) return say('Pick a picture.'); if (!img && file.size > 15e6) return say('That file is over 15 MB. Put it on YouTube or Canva and paste the link.');
        busy++; say('Uploading…'); let url = ''; try { url = await (img ? link.image(file) : link.file(file)); } catch (e) { console.warn('[story] upload', e); } busy--;
        if (!d.isConnected) return;
        if (!/^https?:/.test(url || '')) return say('It did not upload. Check your internet and try again.');
        setMedia(p, only, { url, name: file.name, mime: file.type, kind: img ? 'image' : window.PflxMedia ? window.PflxMedia.kind(file.name, file.type) : file.type.split('/')[0] }); say('Uploaded.');
      };
      f.click();
    }
    function cover(title, html, extra = '') { if (over) over.remove(); over = document.createElement('div'); over.className = 'pfs-over'; over.innerHTML = `<div><b>${title}</b>${extra}<button type="button" data-a="back">Back to my project</button></div>${html}`; d.append(over); over.querySelector('[data-a=back]').focus(); }
    async function pick(p, only) {
      cover('My Nexus Studio work', '<div class="pfs-list"><p>Loading…</p></div>', `<button type="button" class="nex" data-a="nexus">Make something new</button>`);
      const me = over, box = me.querySelector('.pfs-list'); let all; try { all = await link.creations(); } catch (e) { all = null; }
      if (over !== me) return;
      if (!all) { box.innerHTML = '<p>Nexus Studio did not answer. Log in to PFLX again, then try once more.</p>'; return; }
      all = all.filter(c => /^https:\/\//.test(c.url || '') && (!only || c.kind === 'image'));
      box.innerHTML = all.length ? all.map((c, i) => `<button type="button" data-i="${i}">${c.kind === 'image' ? `<img src="${esc(c.url)}" alt="" loading="lazy">` : `<i>${esc(c.kind)}</i>`}<span>${esc(c.title || c.fileName)}</span></button>`).join('') : `<p>${only ? 'No pictures yet.' : 'Nothing here yet.'} Make something in Nexus Studio, then press Send to PFLX.</p>`;
      box.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const c = all[+b.dataset.i]; me.remove(); over = null; setMedia(p, only, { url: c.url, name: c.fileName || c.title, mime: c.mime, kind: c.kind }); };
    }
    function nexus() {
      const u = NEXUS + '?studio=' + (STEPS[step].nexus || 'design');
      cover('Nexus Studio', `<iframe src="${u}" title="Nexus Studio" allow="autoplay; fullscreen; microphone; camera; clipboard-write; gamepad"></iframe>`, `<a class="pfs-b" href="${u}" target="_blank" rel="noopener">Open in a new tab</a>`);
    }
    async function answers() {
      say('Looking for your answers…'); let a = null; try { a = await link.answers(); } catch (e) { console.warn('[story] answers', e); }
      if (!d.isConnected) return; if (!a) return say('Your answers did not load. Try again in a moment.');
      const got = [];
      for (const k of ['client', 'empathy', 'ideas', 'log']) { // fills blanks only: never writes over the student's words
        if (!S.filled(a[k])) continue; let hit = false;
        const mix = (o, from) => { for (const [x, y] of Object.entries(from)) { if (y && typeof y === 'object') { if (!o[x] || typeof o[x] !== 'object') o[x] = Array.isArray(y) ? [] : {}; mix(o[x], y); } else if (txt(y) && !txt(o[x])) { o[x] = y; hit = true; } } };
        if (k === 'log') { const have = box.log = box.log || {}; have.entries = have.entries || []; for (const e of a.log.entries) if (!have.entries.some(h => txt(h.goal) === txt(e.goal) && txt(h.end) === txt(e.end))) { have.entries.push(e); hit = true; } }
        else mix(box[k] = box[k] || {}, a[k]);
        if (hit) { got.push(S.SECTIONS.find(x => x[0] === k)[1].toLowerCase()); box.hide[k] = true; }
      }
      if (!got.length) return say('No new module answers found.');
      dirty = true; draw(true); say(`Added to: ${got.join(', ')}. Only you can see them until you tick Show.`);
    }
    function save() {
      if (busy) return say('Still uploading. One moment.');
      if (mode === 'project' && !txt(v.title)) { to('title'); say('Give your project a title first.'); return body.querySelector('[data-p=title]').focus(); }
      for (const k of ['url', 'embedUrl']) { const u = txt(v[k]); if (u && !/^https?:\/\//i.test(u)) { if (/^[\w-]+(\.[\w-]+)+/.test(u)) v[k] = 'https://' + u; else { to('title'); return say('Links start with https://'); } } }
      if (mode === 'project') { if (txt(v.embedUrl)) { if (!/^(video|slides|iframe)$/.test(v.mediaType || '')) v.mediaType = /youtu|vimeo/.test(v.embedUrl) ? 'video' : 'slides'; } else if (v.embedHtml) v.mediaType = 'html'; else v.mediaType = v.coverImage ? 'image' : 'none'; }
      onSave(v); d.close();
    }
    const ACT = { shut, save, lose: () => d.close(), stay: () => footer(), prev: () => to(list[list.findIndex(x => x[0] === step) - 1][0]), next: () => to(list[list.findIndex(x => x[0] === step) + 1][0]), nexus, answers,
      see: () => { const o = { all: true, at: step, colors: link.colors, look: link.look, into: d }; if (!(mode === 'about' ? S.openAbout(v, o) : S.open(v, o))) say('Fill in one part first.'); },
      back: () => { over.remove(); over = null; }, day: () => { const p = 'story.log.entries', a = get(v, p) || []; a.push({ date: today(), start: '', goal: '', end: '', next: '', mins: '' }); put(v, p, a); dirty = true; draw(true); },
      paste: () => { const b = body.querySelector('[data-paste]'); b.hidden = !b.hidden; if (!b.hidden) b.querySelector('textarea').focus(); },
      read: () => { const r = readLogs(body.querySelector('[data-logs]').value); if (!r.length) return say('No logs found in that text.'); put(v, 'story.log.entries', [...(get(v, 'story.log.entries') || []), ...r]); dirty = true; draw(true); say(r.length === 1 ? 'Added 1 log.' : `Added ${r.length} logs.`); } };
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.closest('.pflx-story')) return; if (b.dataset.go) return to(b.dataset.go);
      const a = b.dataset.a, p = b.dataset.to, only = b.dataset.only; if (a === 'clear') { put(v, p, only ? '' : {}); dirty = true; draw(true); } else if (a === 'upload') upload(p, only); else if (a === 'pick') pick(p, only); else if (a === 'drop') { get(v, 'story.log.entries').splice(+b.dataset.i, 1); dirty = true; draw(true); } else if (ACT[a]) ACT[a](); });
    d.addEventListener('input', e => { const t = e.target; if (t.dataset.p) { put(v, t.dataset.p, t.type === 'number' ? (t.value === '' ? '' : Math.max(0, +t.value)) : t.value); dirty = true; } else if (t.dataset.show !== undefined) { box.hide[step] = !t.checked; dirty = true; } });
    d.addEventListener('change', e => { const t = e.target; if (t.dataset.link !== undefined) { const u = txt(t.value); if (!u) return; if (!/^https:\/\//i.test(u)) return say('Links start with https://'); setMedia(t.dataset.link, t.dataset.only, { url: u, kind: '' }); } else if (t.dataset.p) ticks(); });
    d.addEventListener('keydown', e => e.stopPropagation()); // the platform's own shortcuts stay out of the form
    d.addEventListener('cancel', e => { if (e.target !== d) return; e.preventDefault(); if (over) ACT.back(); else shut(); });
    d.addEventListener('close', e => { if (e.target === d) { S.close(); d.remove(); } });
    document.body.appendChild(d); draw(); d.showModal();
  }
  return { open, readLogs };
})();
