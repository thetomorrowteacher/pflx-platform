/* PFLX Media Viewer v1 (for v302, Nexus Studio imports)
 * One embedded viewer for every file a student can hand in or publish:
 * video, audio, images/GIFs, PDF, HTML games, STL / G-code / OBJ / GLB 3D models, plain text.
 *
 *   PflxMedia.kind('song.wav')                    -> 'audio'
 *   var v = PflxMedia.mount(el, {url, name, mime}) -> {kind, destroy()}
 *   PflxMedia.open({url, name, mime, title})       -> full-screen pop-up viewer
 *   PflxMedia.card({url, name, mime, title})       -> HTMLElement: inline viewer + expand button
 *
 * HTML games run in an iframe sandbox WITHOUT allow-same-origin, so a student's game can
 * play but can never read PFLX logins, localStorage or the database.
 * three.js is only downloaded the first time a 3D file is opened.
 */
(function (root) {
  'use strict';
  if (root.PflxMedia && root.PflxMedia.version >= 1) return;

  var EXT = {
    image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg', 'bmp'],
    video: ['mp4', 'mov', 'm4v', 'webm', 'ogv'],
    audio: ['mp3', 'wav', 'aac', 'm4a', 'ogg', 'oga', 'flac', 'aau', 'aiff', 'aif', 'opus'],
    pdf: ['pdf'],
    html: ['html', 'htm'],
    model: ['stl', 'gcode', 'gco', 'nc', 'obj', 'glb', 'gltf'],
    text: ['txt', 'md', 'csv', 'json', 'js', 'css', 'py']
  };
  var MIME = [
    [/^image\//, 'image'], [/^video\//, 'video'], [/^audio\//, 'audio'],
    [/pdf$/, 'pdf'], [/html/, 'html'], [/^model\/|stl|gcode/, 'model'],
    [/^text\/|json$/, 'text']
  ];
  // three.js r160 is self-hosted beside this file (public/vendor/three) so 3D works on
  // school networks that block CDNs. Override with PflxMedia.threeBase if it moves.
  var SCRIPT_SRC = (document.currentScript && document.currentScript.src) || '';

  function ext(name) {
    var s = String(name || '').split(/[?#]/)[0];
    var m = /\.([a-z0-9]+)$/i.exec(s);
    return m ? m[1].toLowerCase() : '';
  }
  function kind(nameOrUrl, mime) {
    var e = ext(nameOrUrl);
    for (var k in EXT) if (EXT[k].indexOf(e) >= 0) return k;
    if (mime) for (var i = 0; i < MIME.length; i++) if (MIME[i][0].test(mime)) return MIME[i][1];
    return 'file';
  }
  function el(tag, css, attrs) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (attrs) for (var a in attrs) n.setAttribute(a, attrs[a]);
    return n;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var BOX = 'position:relative;width:100%;height:100%;min-height:220px;background:#05070f;border-radius:10px;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#cfe8ff;font:13px system-ui,sans-serif;';
  function note(box, msg, url) {
    box.innerHTML = '<div style="padding:18px;text-align:center;opacity:.85">' + esc(msg) +
      (url ? '<br><a href="' + esc(url) + '" target="_blank" rel="noopener" style="color:#4fd1ff">Open the file</a>' : '') + '</div>';
  }

  /* ---------- renderers ---------- */
  function renderImage(box, o) {
    var img = el('img', 'max-width:100%;max-height:100%;object-fit:contain;display:block', { src: o.url, alt: o.title || o.name || '' , loading: 'lazy' });
    img.onerror = function () { note(box, 'This image could not load.', o.url); };
    box.appendChild(img);
  }
  function renderVideo(box, o) {
    var v = el('video', 'width:100%;height:100%;object-fit:contain;background:#000', { controls: '', playsinline: '', preload: 'metadata', src: o.url });
    v.onerror = function () {
      note(box, ext(o.name || o.url) === 'mov'
        ? 'This browser cannot play this .mov file. Export it as MP4 in Nexus Studio for everyone to see it.'
        : 'This video could not play here.', o.url);
    };
    box.appendChild(v);
  }
  function renderAudio(box, o) {
    var wrap = el('div', 'width:100%;padding:24px;box-sizing:border-box;text-align:center');
    wrap.innerHTML = '<div style="font-size:40px;line-height:1">&#x1F3B5;</div><div style="margin:10px 0 14px;font-weight:600">' + esc(o.title || o.name || 'Audio') + '</div>';
    var a = el('audio', 'width:100%', { controls: '', preload: 'metadata', src: o.url });
    a.onerror = function () { note(box, 'This audio file could not play in this browser.', o.url); };
    wrap.appendChild(a);
    box.appendChild(wrap);
  }
  function renderPdf(box, o) {
    var f = el('iframe', 'width:100%;height:100%;border:0;background:#fff', { src: o.url + '#view=FitH', title: o.title || 'PDF' });
    box.appendChild(f);
  }
  function renderHtml(box, o, state) {
    note(box, 'Loading...');
    var p = o.html != null ? Promise.resolve(o.html) : fetch(o.url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    });
    p.then(function (src) {
      if (state.dead) return;
      // <base> lets a single-file game still load images that sit next to it.
      var base = o.url ? '<base href="' + esc(o.url.replace(/[^/]*$/, '')) + '">' : '';
      src = /<head[^>]*>/i.test(src) ? src.replace(/<head[^>]*>/i, function (m) { return m + base; }) : base + src;
      box.innerHTML = '';
      var f = el('iframe', 'width:100%;height:100%;border:0;background:#fff', {
        sandbox: 'allow-scripts allow-pointer-lock allow-popups allow-forms allow-modals',
        allow: 'autoplay; fullscreen; gamepad; accelerometer; gyroscope',
        title: o.title || 'Interactive project'
      });
      f.srcdoc = src;
      box.appendChild(f);
    }).catch(function () { if (!state.dead) note(box, 'This project could not load.', o.url); });
  }
  function renderText(box, o, state) {
    fetch(o.url).then(function (r) { return r.text(); }).then(function (t) {
      if (state.dead) return;
      box.style.alignItems = 'stretch';
      box.innerHTML = '<pre style="margin:0;padding:16px;width:100%;overflow:auto;white-space:pre-wrap;font:12px/1.5 ui-monospace,monospace;color:#d8e6ff">' + esc(t.slice(0, 200000)) + '</pre>';
    }).catch(function () { if (!state.dead) note(box, 'This file could not load.', o.url); });
  }

  var threePromise = null;
  function loadThree() {
    if (!threePromise) {
      var base = api.threeBase || (SCRIPT_SRC ? SCRIPT_SRC.replace(/[^/]*$/, '') + 'vendor/three/' : '/public/vendor/three/');
      threePromise = Promise.all([
        import(base + 'three.module.min.js'),
        import(base + 'OrbitControls.js'),
        import(base + 'STLLoader.js'),
        import(base + 'GCodeLoader.js'),
        import(base + 'OBJLoader.js'),
        import(base + 'GLTFLoader.js')
      ]).then(function (m) {
        return { THREE: m[0], OrbitControls: m[1].OrbitControls, STLLoader: m[2].STLLoader,
          GCodeLoader: m[3].GCodeLoader, OBJLoader: m[4].OBJLoader, GLTFLoader: m[5].GLTFLoader };
      });
      threePromise.catch(function () { threePromise = null; });
    }
    return threePromise;
  }
  function renderModel(box, o, state) {
    note(box, 'Loading 3D viewer...');
    var e = ext(o.name || o.url);
    loadThree().then(function (L) {
      if (state.dead) return;
      var T = L.THREE;
      box.innerHTML = '';
      var w = box.clientWidth || 480, h = box.clientHeight || 320;
      var renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
      renderer.setSize(w, h);
      renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
      box.appendChild(renderer.domElement);
      var scene = new T.Scene();
      scene.add(new T.HemisphereLight(0xdfefff, 0x1a2030, 1.1));
      var sun = new T.DirectionalLight(0xffffff, 1.4); sun.position.set(3, 5, 4); scene.add(sun);
      var cam = new T.PerspectiveCamera(45, w / h, 0.01, 10000);
      var ctl = new L.OrbitControls(cam, renderer.domElement);
      ctl.enableDamping = true; ctl.autoRotate = true; ctl.autoRotateSpeed = 1.2;
      renderer.domElement.addEventListener('pointerdown', function () { ctl.autoRotate = false; });
      var hint = el('div', 'position:absolute;left:10px;bottom:8px;font-size:11px;opacity:.6;pointer-events:none');
      hint.textContent = 'Drag to rotate - scroll or pinch to zoom';
      box.appendChild(hint);

      function frame(obj) {
        var bb = new T.Box3().setFromObject(obj), size = bb.getSize(new T.Vector3()), c = bb.getCenter(new T.Vector3());
        obj.position.sub(c);
        var r = Math.max(size.x, size.y, size.z) || 1;
        cam.position.set(r * 1.1, r * 0.8, r * 1.4);
        cam.near = r / 100; cam.far = r * 100; cam.updateProjectionMatrix();
        ctl.target.set(0, 0, 0); ctl.update();
        var grid = new T.GridHelper(r * 2, 20, 0x2a6f8f, 0x15303f);
        grid.position.y = -size.y / 2; scene.add(grid);
      }
      function add(obj) { if (state.dead) return; scene.add(obj); frame(obj); }
      var mat = new T.MeshStandardMaterial({ color: 0x4fd1ff, metalness: 0.15, roughness: 0.55 });
      var fail = function () { if (!state.dead) note(box, 'This 3D file could not load.', o.url); };

      if (e === 'stl') new L.STLLoader().load(o.url, function (g) {
        g.computeVertexNormals();
        var m = new T.Mesh(g, mat); m.rotation.x = -Math.PI / 2; add(m);
      }, undefined, fail);
      else if (e === 'gcode' || e === 'gco' || e === 'nc') new L.GCodeLoader().load(o.url, function (g) {
        g.traverse(function (c) { if (c.material && c.name !== 'layer') c.material.color && c.material.color.set(0x4fd1ff); });
        add(g);
      }, undefined, fail);
      else if (e === 'obj') new L.OBJLoader().load(o.url, function (g) {
        g.traverse(function (c) { if (c.isMesh && !c.material.map) c.material = mat; }); add(g);
      }, undefined, fail);
      else new L.GLTFLoader().load(o.url, function (g) { add(g.scene); }, undefined, fail);

      var ro = root.ResizeObserver ? new ResizeObserver(function () {
        var W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
        renderer.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix();
      }) : null;
      if (ro) ro.observe(box);
      (function loop() {
        if (state.dead) return;
        state.raf = requestAnimationFrame(loop);
        ctl.update(); renderer.render(scene, cam);
      })();
      state.cleanup = function () {
        if (ro) ro.disconnect();
        cancelAnimationFrame(state.raf);
        ctl.dispose(); renderer.dispose();
        renderer.forceContextLoss && renderer.forceContextLoss();
      };
    }).catch(function () { if (!state.dead) note(box, 'The 3D viewer could not load. Check the connection and try again.', o.url); });
  }

  var R = { image: renderImage, video: renderVideo, audio: renderAudio, pdf: renderPdf, html: renderHtml, model: renderModel, text: renderText };

  function mount(target, o) {
    o = o || {};
    var k = o.kind || kind(o.name || o.url, o.mime);
    var box = el('div', BOX);
    box.className = 'pflx-media pflx-media-' + k;
    box.setAttribute('data-kind', k);
    target.appendChild(box);
    var state = { dead: false };
    if (!o.url && o.html == null) note(box, 'No file attached.');
    else if (R[k]) R[k](box, o, state);
    else note(box, 'This file type cannot be previewed yet.', o.url);
    return {
      kind: k, el: box,
      destroy: function () {
        state.dead = true;
        if (state.cleanup) try { state.cleanup(); } catch (e) {}
        box.querySelectorAll('video,audio').forEach(function (m) { try { m.pause(); m.removeAttribute('src'); m.load(); } catch (e) {} });
        if (box.parentNode) box.parentNode.removeChild(box);
      }
    };
  }

  var openViewer = null;
  function open(o) {
    close();
    var ov = el('div', 'position:fixed;inset:0;z-index:2147483000;background:rgba(3,6,14,.92);display:flex;flex-direction:column;padding:14px;box-sizing:border-box;backdrop-filter:blur(6px)', { role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title || o.name || 'Viewer' });
    var bar = el('div', 'display:flex;align-items:center;gap:10px;color:#e8f4ff;font:600 14px system-ui,sans-serif;margin-bottom:10px');
    bar.innerHTML = '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(o.title || o.name || '') + '</span>';
    var full = el('button', 'background:none;border:1px solid #2b4b66;color:#cfe8ff;border-radius:8px;padding:6px 10px;cursor:pointer', { type: 'button', 'aria-label': 'Full screen' });
    full.textContent = 'Full screen';
    var x = el('button', 'background:none;border:1px solid #2b4b66;color:#cfe8ff;border-radius:8px;padding:6px 12px;cursor:pointer', { type: 'button', 'aria-label': 'Close viewer' });
    x.textContent = 'Close';
    bar.appendChild(full); bar.appendChild(x);
    var stage = el('div', 'flex:1;min-height:0');
    ov.appendChild(bar); ov.appendChild(stage);
    document.body.appendChild(ov);
    var v = mount(stage, o);
    v.el.style.minHeight = '0';
    full.onclick = function () { (v.el.requestFullscreen || v.el.webkitRequestFullscreen || function () {}).call(v.el); };
    var prevFocus = document.activeElement;
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    x.onclick = close;
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    openViewer = { close: function () {
      document.removeEventListener('keydown', onKey);
      v.destroy(); if (ov.parentNode) ov.parentNode.removeChild(ov);
      if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (e) {}
    } };
    x.focus();
    return openViewer;
  }
  function close() { if (openViewer) { var c = openViewer; openViewer = null; c.close(); } }

  var ICON = { image: '&#x1F5BC;', video: '&#x1F3AC;', audio: '&#x1F3B5;', pdf: '&#x1F4C4;', html: '&#x1F3AE;', model: '&#x1F9CA;', text: '&#x1F4DD;', file: '&#x1F4CE;' };
  var LABEL = { image: 'Image', video: 'Video', audio: 'Audio', pdf: 'PDF', html: 'Playable', model: '3D model', text: 'Text', file: 'File' };
  /* Inline card for submissions and portfolios: live viewer plus a pop-up button. */
  function card(o, opts) {
    opts = opts || {};
    var k = o.kind || kind(o.name || o.url, o.mime);
    var c = el('div', 'background:#0a1020;border:1px solid #1c3550;border-radius:12px;overflow:hidden;color:#e8f4ff;font:13px system-ui,sans-serif');
    c.className = 'pflx-media-card';
    var head = el('div', 'display:flex;align-items:center;gap:8px;padding:8px 10px');
    head.innerHTML = '<span aria-hidden="true">' + ICON[k] + '</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600">' +
      esc(o.title || o.name || LABEL[k]) + '</span><span style="font-size:11px;opacity:.6">' + LABEL[k] + (o.source === 'nexus' ? ' - Nexus Studio' : '') + '</span>';
    var btn = el('button', 'background:#12304a;border:0;color:#bfe9ff;border-radius:7px;padding:5px 9px;cursor:pointer;font-size:12px', { type: 'button', 'aria-label': 'Open larger' });
    btn.textContent = 'Expand';
    btn.onclick = function () { open(o); };
    head.appendChild(btn);
    var stage = el('div', 'height:' + (opts.height || (k === 'audio' ? 150 : 300)) + 'px');
    c.appendChild(head); c.appendChild(stage);
    // Heavy kinds (games, 3D) wait for a click inline so a portfolio page with many items stays fast.
    if ((k === 'html' || k === 'model') && !opts.autoload) {
      var play = el('button', 'width:100%;height:100%;background:radial-gradient(circle,#123 0%,#05070f 70%);border:0;color:#cfe8ff;font:600 14px system-ui;cursor:pointer', { type: 'button' });
      play.innerHTML = '<div style="font-size:34px">' + ICON[k] + '</div>' + (k === 'html' ? 'Play here' : 'View in 3D');
      play.onclick = function () { stage.innerHTML = ''; c._viewer = mount(stage, o); };
      stage.appendChild(play);
    } else c._viewer = mount(stage, o);
    return c;
  }

  var api = root.PflxMedia = { version: 1, threeBase: null, kind: kind, ext: ext, mount: mount, open: open, close: close, card: card, EXT: EXT, _loadThree: loadThree };
})(typeof window !== 'undefined' ? window : this);
