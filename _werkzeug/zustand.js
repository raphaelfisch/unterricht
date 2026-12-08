(function () {
  'use strict';
  if (window.__zst) return;
  var W = window, D = document;
  var me = D.currentScript;
  var MODUS = (me && me.getAttribute('data-modus')) || 'voll'; // 'voll' | 'leicht'
  var KEY = 'zustand:' + location.pathname;
  var MAXLOG = 40000;

  // ---------- Speicher (nur solange der Tab offen ist) ----------
  var ss = null;
  try { ss = W.sessionStorage; ss.setItem('__zst', '1'); ss.removeItem('__zst'); } catch (e) { ss = null; }
  var navType = 'navigate';
  try {
    var ne = performance.getEntriesByType('navigation')[0];
    if (ne && ne.type) navType = ne.type;
    else if (performance.navigation) navType = ['navigate', 'reload', 'back_forward'][performance.navigation.type] || 'navigate';
  } catch (e) {}
  var alt = null;
  if (ss && navType !== 'navigate') { try { alt = JSON.parse(ss.getItem(KEY) || 'null'); } catch (e) { alt = null; } }
  if (!alt || alt.v !== 1) alt = null;
  if (MODUS !== 'voll' && alt) alt.log = [];
  var st = alt || { v: 1, seed: (Math.floor(Math.random() * 4294967296)) >>> 0, log: [], scroll: null, extra: null };
  var replaying = !!(alt && alt.log && alt.log.length) && MODUS === 'voll';
  var recording = MODUS === 'voll';
  if (alt && 'scrollRestoration' in history) { try { history.scrollRestoration = 'manual'; } catch (e) {} }
  if (!alt) { st.u0 = location.href; st.hs0 = history.state === undefined ? null : history.state; }
  // Beim Abspielen mit derselben Adresse beginnen wie beim ersten Öffnen
  if (replaying && st.u0) { try { history.replaceState(st.hs0, '', st.u0); } catch (e) {} }

  // ---------- localStorage: beim Abspielen vom gleichen Stand ausgehen ----------
  if (MODUS === 'voll') {
    st.ls0 = st.ls0 || {};
    var ls = null;
    try { ls = W.localStorage; } catch (e) {}
    if (ls) {
      var SP = Storage.prototype, oGet = SP.getItem, oSet = SP.setItem, oRem = SP.removeItem;
      if (replaying) {
        for (var lk in st.ls0) {
          try { if (st.ls0[lk] === null) oRem.call(ls, lk); else oSet.call(ls, lk, st.ls0[lk]); } catch (e) {}
        }
      }
      var touch = function (store, k) {
        if (store !== ls) return;
        k = String(k);
        if (!(k in st.ls0)) { try { st.ls0[k] = oGet.call(ls, k); } catch (e) { st.ls0[k] = null; } }
      };
      SP.getItem = function (k) { touch(this, k); return oGet.apply(this, arguments); };
      SP.setItem = function (k) { touch(this, k); return oSet.apply(this, arguments); };
      SP.removeItem = function (k) { touch(this, k); return oRem.apply(this, arguments); };
    }
  }

  // ---------- Zufall: gleiche Zahlen nach dem Neuladen ----------
  var rs = 0;
  var evIdx = -1, tCount = 0;
  function seedAt(n) { rs = (st.seed ^ Math.imul(n + 7, 0x9E3779B1)) >>> 0; evIdx = n; tCount = 0; }
  // Zufall in Timern: abhängig vom letzten Ereignis und der Nummer des Timers
  function seedTimer() { tCount++; rs = (st.seed ^ Math.imul(evIdx + 7, 0x9E3779B1) ^ Math.imul(tCount, 0x85EBCA6B)) >>> 0; }
  function rnd() {
    rs = (rs + 0x6D2B79F5) | 0;
    var t = Math.imul(rs ^ (rs >>> 15), 1 | rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  if (MODUS === 'voll') { seedAt(-1); Math.random = rnd; }

  // ---------- Uhr ----------
  var realPerf = performance.now.bind(performance);
  var realDateNow = Date.now;
  var vNow = 0, offset = 0;
  var d0 = st.d0 || (realDateNow() - realPerf());
  st.d0 = d0;
  function now() { return replaying ? vNow : realPerf() + offset; }
  if (MODUS === 'voll') {
    try { Object.defineProperty(performance, 'now', { configurable: true, writable: true, value: now }); } catch (e) { performance.now = now; }
    Date.now = function () { return replaying ? Math.round(d0 + vNow) : realDateNow(); };
  }

  // ---------- Timer (beim Abspielen virtuell) ----------
  var rST = W.setTimeout.bind(W), rCT = W.clearTimeout.bind(W);
  var rSI = W.setInterval.bind(W), rCI = W.clearInterval.bind(W);
  var rRAF = W.requestAnimationFrame ? W.requestAnimationFrame.bind(W) : function (f) { return rST(function () { f(realPerf()); }, 16); };
  var rCAF = W.cancelAnimationFrame ? W.cancelAnimationFrame.bind(W) : rCT;
  var nextId = 1, timers = {}, rafQ = [], rafs = {}, tseq = 0, lastEvT = -1;
  // Timer, die beim Aufzeichnen erst nach einem späteren Klick liefen, behalten ihre Reihenfolge
  var fireAt = {};
  if (replaying) st.log.forEach(function (en) { if (en.k === 'f') fireAt[en.n] = en.t; });
  function callFn(fn, args) { if (typeof fn === 'function') fn.apply(W, args || []); }
  function liveTimeout(id, t, ms) {
    t.due0 = now() + Math.max(0, ms);
    t.real = rST(function () {
      if (timers[id] !== t) return;
      delete timers[id];
      if (recording && lastEvT > t.due0 && st.log.length < MAXLOG) st.log.push({ k: 'f', n: t.n, t: Math.round(now() * 10) / 10 });
      seedTimer(); callFn(t.fn, t.args);
    }, Math.max(0, ms));
  }
  function liveInterval(id, t) {
    t.real = rSI(function () { if (timers[id] !== t) return; seedTimer(); callFn(t.fn, t.args); }, t.iv);
  }
  if (MODUS === 'voll') {
    W.setTimeout = function (fn, ms) {
      var id = nextId++, t = { fn: fn, args: [].slice.call(arguments, 2), iv: 0, due: 0, real: null, n: ++tseq };
      ms = Math.max(0, +ms || 0);
      timers[id] = t;
      if (replaying) t.due = fireAt[t.n] !== undefined ? Math.max(vNow, fireAt[t.n]) : vNow + ms; else liveTimeout(id, t, ms);
      return id;
    };
    W.setInterval = function (fn, ms) {
      var id = nextId++, t = { fn: fn, args: [].slice.call(arguments, 2), iv: Math.max(4, +ms || 0), due: 0, real: null, n: ++tseq };
      timers[id] = t;
      if (replaying) t.due = vNow + t.iv; else liveInterval(id, t);
      return id;
    };
    W.clearTimeout = W.clearInterval = function (id) {
      var t = timers[id];
      if (!t) return;
      if (t.real != null) { rCT(t.real); rCI(t.real); }
      delete timers[id];
    };
    W.requestAnimationFrame = function (fn) {
      var id = nextId++;
      if (replaying) { rafQ.push({ id: id, fn: fn }); rafs[id] = 1; }
      else rafs[id] = rRAF(function () { if (!rafs[id]) return; delete rafs[id]; fn(now()); });
      return id;
    };
    W.cancelAnimationFrame = function (id) {
      var r = rafs[id];
      if (r === undefined) return;
      if (r !== 1) rCAF(r);
      delete rafs[id];
    };
  }

  function runFrame() {
    var q = rafQ; rafQ = [];
    for (var i = 0; i < q.length; i++) {
      if (!rafs[q[i].id]) continue;
      delete rafs[q[i].id];
      try { q[i].fn(vNow); } catch (e) { err(e); }
    }
  }
  // Timer und Bilder bis zur Zeit T abarbeiten; nach jedem Schritt kurz abgeben (Microtasks, z. B. Promises)
  function advance(T, done) {
    if (T < vNow) T = vNow;
    var nf = fast ? 1 : 6;
    var frameStep = Math.max(16, (T - vNow) / nf), nextFrame = vNow + Math.min(16, frameStep), guard = 0;
    var loop = function () {
      var nid = null, nd = Infinity;
      for (var k in timers) {
        var t = timers[k];
        if (t.real == null && t.due < nd) { nd = t.due; nid = k; }
      }
      var fd = rafQ.length ? nextFrame : Infinity;
      if ((nd > T && fd > T) || ++guard > 6000) {
        if (guard > 6000) for (var k2 in timers) if (timers[k2].iv && timers[k2].due <= T) timers[k2].due = T + timers[k2].iv;
        vNow = T;
        done();
        return;
      }
      if (nd <= fd) {
        var tt = timers[nid];
        vNow = Math.max(vNow, nd);
        if (tt.iv) tt.due = vNow + tt.iv; else delete timers[nid];
        seedTimer();
        try { callFn(tt.fn, tt.args); } catch (e) { err(e); }
      } else {
        vNow = Math.max(vNow, fd);
        nextFrame = vNow + frameStep;
        runFrame();
      }
      yieldNow(loop);
    };
    loop();
  }
  var fast = false;
  function goLive() {
    offset = vNow - realPerf();
    replaying = false;
    for (var k in timers) {
      var t = timers[k];
      if (t.real != null) continue;
      if (t.iv) liveInterval(+k, t); else liveTimeout(+k, t, t.due - vNow);
    }
    var q = rafQ; rafQ = [];
    q.forEach(function (r) {
      if (!rafs[r.id]) return;
      rafs[r.id] = rRAF(function () { if (!rafs[r.id]) return; delete rafs[r.id]; r.fn(now()); });
    });
  }

  // ---------- Beim Abspielen: keine neuen Verlaufseinträge, kein Vollbild ----------
  var rPush = history.pushState.bind(history), rRepl = history.replaceState.bind(history);
  history.pushState = function (s, t, u) { if (replaying) return rRepl(s, t, u); return rPush(s, t, u); };
  W.setzeHash = function (h) {
    h = String(h).replace(/^#/, '');
    if (replaying) { if (location.hash.slice(1) !== h) rRepl(history.state, '', '#' + h); }
    else if (location.hash.slice(1) !== h) location.hash = h;
  };
  ['requestFullscreen', 'webkitRequestFullscreen'].forEach(function (n) {
    var o = Element.prototype[n];
    if (!o) return;
    Element.prototype[n] = function () { if (replaying) return Promise.resolve(); return o.apply(this, arguments); };
  });
  [W.WebGLRenderingContext, W.WebGL2RenderingContext].forEach(function (C) {
    if (!C) return;
    ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear'].forEach(function (n) {
      var o = C.prototype[n];
      if (!o) return;
      C.prototype[n] = function () { if (replaying) return; return o.apply(this, arguments); };
    });
  });
  ['setPointerCapture', 'releasePointerCapture'].forEach(function (n) {
    var o = Element.prototype[n];
    if (!o) return;
    Element.prototype[n] = function () { try { return o.apply(this, arguments); } catch (e) {} };
  });

  // ---------- Elemente wiederfinden ----------
  function pathOf(el) {
    if (el === W) return { w: 1 };
    if (el === D) return { d: 1 };
    if (!el || el.nodeType !== 1) return null;
    var p = [], cur = el;
    while (cur && cur.nodeType === 1) {
      if (cur.id && D.getElementById(cur.id) === cur) return { id: cur.id, p: p };
      if (cur === D.documentElement) return { h: 1, p: p };
      var par = cur.parentNode;
      if (!par || !par.children) return null;
      p.unshift([].indexOf.call(par.children, cur));
      cur = par;
    }
    return null;
  }
  function fromPath(o) {
    if (!o) return null;
    if (o.w) return W;
    if (o.d) return D;
    var el = o.id ? D.getElementById(o.id) : D.documentElement;
    for (var i = 0; el && i < o.p.length; i++) el = el.children[o.p[i]];
    return el || null;
  }

  // ---------- Aufzeichnen ----------
  var lastMove = {}, dirty = false;
  function isFormField(el) {
    if (!el || !el.tagName) return false;
    var tn = el.tagName;
    if (tn === 'SELECT' || tn === 'TEXTAREA' || tn === 'OPTION' || tn === 'LABEL') return true;
    if (tn === 'INPUT') return !/^(button|submit|reset|image)$/i.test(el.type || '');
    return false;
  }
  function rel(e, el) {
    var r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    return [
      r.width ? (e.clientX - r.left) / r.width : 0, r.height ? (e.clientY - r.top) / r.height : 0,
      e.clientX - r.left, e.clientY - r.top
    ];
  }
  function mods(e) { return (e.ctrlKey ? 1 : 0) | (e.shiftKey ? 2 : 0) | (e.altKey ? 4 : 0) | (e.metaKey ? 8 : 0); }
  var evIndex = st.log.length;
  var pending = {};
  function flushPending() {
    var a = [];
    for (var k in pending) { a.push(pending[k]); }
    pending = {};
    a.sort(function (x, y) { return x.t - y.t; });
    a.forEach(function (en) { if (st.log.length < MAXLOG) { en.l = 1; st.log.push(en); } });
  }
  function push(entry, later) {
    if (!recording || replaying) return;
    if (st.log.length >= MAXLOG) return;
    if (later) { entry.t = Math.round(now() * 10) / 10; pending[later] = entry; return; }
    if (entry.k === 'p' || entry.k === 't') delete pending[entry.y];
    flushPending();
    entry.t = Math.round(now() * 10) / 10;
    lastEvT = entry.t;
    seedAt(st.log.length);
    st.log.push(entry);
    evIndex = st.log.length;
    markDirty();
  }
  function onEv(e) {
    if (!e.isTrusted || replaying || !recording) return;
    if (e.target && e.target.closest && e.target.closest('[data-zst-ignore]')) return;
    var ty = e.type, tg = e.target;
    if (ty === 'click' || ty === 'dblclick' || ty === 'contextmenu') {
      if (isFormField(tg) || (tg.closest && tg.closest('label'))) return;
      push({ k: 'm', y: ty, g: pathOf(tg), r: rel(e, tg), b: e.button, s: mods(e), dt: e.detail });
    } else if (ty === 'input' || ty === 'change') {
      if (!isFormField(tg)) return;
      push({ k: 'i', y: ty, g: pathOf(tg), val: tg.value, c: !!tg.checked });
    } else if (ty === 'keydown' || ty === 'keyup') {
      if (/^(Shift|Control|Alt|Meta|CapsLock|Tab)$/.test(e.key) && ty === 'keyup') return;
      push({ k: 'k', y: ty, g: pathOf(tg), key: e.key, code: e.code, s: mods(e), rp: e.repeat ? 1 : 0 });
    } else if (ty.indexOf('pointer') === 0 || ty.indexOf('mouse') === 0) {
      if (/(enter|leave|over|out)$/.test(ty)) {
        if (!e.buttons) return; // nur während des Ziehens wichtig
      } else if (/down$/.test(ty)) {
        // Hover-Stand vor dem Drücken mitnehmen
        var mv = ty === 'pointerdown' ? 'pointermove' : 'mousemove';
        push({ k: 'p', y: mv, g: pathOf(tg), r: rel(e, tg), b: mv === 'pointermove' ? -1 : 0, bs: 0, s: mods(e),
          pid: e.pointerId || 0, pt: e.pointerType || '', pr: e.isPrimary ? 1 : 0 });
      }
      var later = null;
      if (/move$/.test(ty)) {
        if (!e.buttons) return;
        var lm = lastMove[ty] || 0, n = realPerf();
        if (n - lm < 30) later = ty; else lastMove[ty] = n;
      }
      push({ k: 'p', y: ty, g: pathOf(tg), r: rel(e, tg), b: e.button, bs: e.buttons, s: mods(e),
        pid: e.pointerId || 0, pt: e.pointerType || '', pr: e.isPrimary ? 1 : 0 }, later);
    } else if (ty === 'wheel') {
      push({ k: 'w', g: pathOf(tg), r: rel(e, tg), dx: e.deltaX, dy: e.deltaY, dz: e.deltaZ, dm: e.deltaMode, s: mods(e) });
    } else if (ty.indexOf('touch') === 0) {
      var laterT = null;
      if (ty === 'touchmove') {
        var lt = lastMove.t || 0, n2 = realPerf();
        if (n2 - lt < 30) laterT = 'touchmove'; else lastMove.t = n2;
      }
      var ts = function (list) {
        var a = [];
        for (var i = 0; i < list.length; i++) {
          var t = list[i], el = t.target;
          a.push({ id: t.identifier, g: pathOf(el), r: rel(t, el) });
        }
        return a;
      };
      push({ k: 't', y: ty, g: pathOf(tg), tt: ts(e.touches), ct: ts(e.changedTouches), s: mods(e) }, laterT);
    } else if (ty === 'popstate' || ty === 'hashchange') {
      push({ k: 'h', y: ty, u: location.href, hs: history.state === undefined ? null : history.state });
    }
  }
  if (MODUS === 'voll') {
    ['click', 'dblclick', 'contextmenu', 'input', 'change', 'keydown', 'keyup',
      'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup',
      'pointerleave', 'pointerenter', 'mouseleave', 'mouseenter', 'pointerout', 'pointerover', 'mouseout', 'mouseover',
      'wheel', 'touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (t) {
      W.addEventListener(t, onEv, { capture: true, passive: true });
    });
    W.addEventListener('popstate', onEv, true);
    W.addEventListener('hashchange', onEv, true);
  }

  // ---------- Abspielen ----------
  var canTouch = false;
  try { new Touch({ identifier: 1, target: D.documentElement, clientX: 0, clientY: 0 }); canTouch = true; } catch (e) {}
  function pos(el, r) {
    var b = el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    var x = b.width ? b.left + r[0] * b.width : b.left + r[2];
    var y = b.height ? b.top + r[1] * b.height : b.top + r[3];
    return { x: x, y: y };
  }
  function flags(s) { return { ctrlKey: !!(s & 1), shiftKey: !!(s & 2), altKey: !!(s & 4), metaKey: !!(s & 8) }; }
  function mk(Ctor, type, o) { try { return new Ctor(type, o); } catch (e) { return null; } }
  function play(en) {
    if (en.k === 'h') {
      var oldU = location.href;
      if (oldU !== en.u || en.y === 'popstate') {
        try { rRepl(en.hs, '', en.u); } catch (e) {}
        var ev0 = en.y === 'hashchange'
          ? mk(HashChangeEvent, 'hashchange', { oldURL: oldU, newURL: en.u })
          : mk(PopStateEvent, 'popstate', { state: en.hs });
        if (ev0) W.dispatchEvent(ev0);
      }
      return;
    }
    var el = fromPath(en.g);
    if (!el) return;
    var f = flags(en.s || 0), o, ev = null;
    if (en.k === 'm' || en.k === 'p') {
      var p = el === W || el === D ? { x: 0, y: 0 } : pos(el, en.r);
      var nb = /(enter|leave)$/.test(en.y);
      o = { bubbles: !nb, cancelable: !nb, composed: true, view: W, clientX: p.x, clientY: p.y,
        screenX: p.x, screenY: p.y, button: en.b || 0, buttons: en.bs || 0, detail: en.dt || 1,
        ctrlKey: f.ctrlKey, shiftKey: f.shiftKey, altKey: f.altKey, metaKey: f.metaKey };
      if (en.y.indexOf('pointer') === 0) {
        o.pointerId = en.pid || 1; o.pointerType = en.pt || 'mouse'; o.isPrimary = !!en.pr;
        o.width = 1; o.height = 1; o.pressure = en.bs ? 0.5 : 0;
        ev = W.PointerEvent ? mk(PointerEvent, en.y, o) : null;
      } else ev = mk(MouseEvent, en.y, o);
    } else if (en.k === 'i') {
      if ('checked' in el && (el.type === 'checkbox' || el.type === 'radio')) setProp(el, 'checked', en.c);
      else if ('value' in el) setProp(el, 'value', en.val);
      ev = mk(Event, en.y, { bubbles: true, cancelable: en.y !== 'input' });
    } else if (en.k === 'k') {
      ev = mk(KeyboardEvent, en.y, { bubbles: true, cancelable: true, composed: true, key: en.key, code: en.code,
        repeat: !!en.rp, ctrlKey: f.ctrlKey, shiftKey: f.shiftKey, altKey: f.altKey, metaKey: f.metaKey });
    } else if (en.k === 'w') {
      var pw = pos(el, en.r);
      ev = mk(WheelEvent, 'wheel', { bubbles: true, cancelable: true, composed: true, clientX: pw.x, clientY: pw.y,
        deltaX: en.dx, deltaY: en.dy, deltaZ: en.dz, deltaMode: en.dm,
        ctrlKey: f.ctrlKey, shiftKey: f.shiftKey, altKey: f.altKey, metaKey: f.metaKey });
    } else if (en.k === 't') {
      if (!canTouch) return;
      var mt = function (a) {
        return a.map(function (x) {
          var te = fromPath(x.g) || el, pp = pos(te, x.r);
          return new Touch({ identifier: x.id, target: te, clientX: pp.x, clientY: pp.y, pageX: pp.x, pageY: pp.y, screenX: pp.x, screenY: pp.y });
        });
      };
      var touches = mt(en.tt), changed = mt(en.ct);
      ev = mk(TouchEvent, en.y, { bubbles: true, cancelable: true, composed: true, touches: touches,
        targetTouches: touches.filter(function (t) { return t.target === el; }), changedTouches: changed,
        ctrlKey: f.ctrlKey, shiftKey: f.shiftKey, altKey: f.altKey, metaKey: f.metaKey });
    }
    if (ev) el.dispatchEvent(ev);
  }
  function setProp(el, name, v) {
    var proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    var d = Object.getOwnPropertyDescriptor(proto, name);
    if (d && d.set) d.set.call(el, v); else el[name] = v;
  }
  var errs = 0;
  function err(e) { errs++; if (W.console && console.warn) console.warn('[Zustand]', e); }

  var extras = [];
  // zwischen den Schritten kurz an den Browser zurückgeben (z. B. für React)
  var mc = W.MessageChannel ? new MessageChannel() : null, mcQ = [];
  if (mc) mc.port1.onmessage = function () { var f = mcQ.shift(); if (f) f(); };
  function yieldNow(f) { if (mc) { mcQ.push(f); mc.port2.postMessage(0); } else rST(f, 0); }
  var blocker = null;
  function block(on) {
    if (on) {
      blocker = D.createElement('div');
      blocker.setAttribute('data-zst-ignore', '');
      blocker.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:transparent;cursor:progress';
      (D.body || D.documentElement).appendChild(blocker);
    } else if (blocker && blocker.parentNode) blocker.parentNode.removeChild(blocker);
  }
  function replayAll() {
    var log = st.log, i = 0, t0 = realPerf();
    block(true);
    var step = function () {
      while (i < log.length && log[i].k === 'f') i++;
      if (!fast && realPerf() - t0 > 4000) fast = true;
      if (!note && realPerf() - t0 > 400) showNote();
      if (i >= log.length || realPerf() - t0 > 30000) { finish(); return; }
      var en = log[i];
      advance(en.t, function () {
        if (!en.l) seedAt(i);
        try { play(en); } catch (e) { err(e); }
        if (W.__zstTrace) { try { W.__zstTrace(i, en); } catch (e) {} }
        i++;
        yieldNow(step);
      });
    };
    step();
  }
  var note = null;
  function showNote() {
    addCss();
    note = D.createElement('div');
    note.className = 'zst-note';
    note.setAttribute('data-zst-ignore', '');
    note.textContent = 'Stand wird wiederhergestellt …';
    (D.body || D.documentElement).appendChild(note);
  }
  function finish() {
    fast = false;
    // bis zu dem Moment weiterlaufen lassen, in dem die Seite verlassen wurde
    advance(Math.max(vNow + 50, st.tEnd || 0), finish2);
  }
  function finish2() {
    block(false);
    if (note && note.parentNode) note.parentNode.removeChild(note);
    goLive();
    try { W.dispatchEvent(new Event('resize')); } catch (e) {}
    extras.forEach(function (x) {
      if (st.extra && st.extra[x.name] !== undefined) { try { x.set(st.extra[x.name]); } catch (e) { err(e); } }
    });
    restoreScroll();
    save();
  }

  // ---------- Scrollposition ----------
  function captureScroll() {
    var s = { x: W.scrollX || 0, y: W.scrollY || 0, el: [] };
    var all = D.body ? D.body.getElementsByTagName('*') : [];
    for (var i = 0; i < all.length && s.el.length < 40; i++) {
      var el = all[i];
      if (el.scrollTop > 0 || el.scrollLeft > 0) s.el.push({ g: pathOf(el), t: el.scrollTop, l: el.scrollLeft });
    }
    st.scroll = s;
  }
  function restoreScroll() {
    var s = st.scroll;
    if (!s) return;
    var apply = function () {
      (s.el || []).forEach(function (x) { var el = fromPath(x.g); if (el) { el.scrollTop = x.t; el.scrollLeft = x.l; } });
      if (s.x || s.y) W.scrollTo(s.x, s.y);
    };
    apply(); rRAF(function () { rRAF(apply); }); rST(apply, 350);
  }

  // ---------- Speichern ----------
  var saveT = null;
  function save() {
    if (!ss) return;
    saveT = null;
    if (!replaying) { flushPending(); st.tEnd = Math.round(now() * 10) / 10; }
    try {
      extras.forEach(function (x) { st.extra = st.extra || {}; try { st.extra[x.name] = x.get(); } catch (e) {} });
      ss.setItem(KEY, JSON.stringify(st));
    } catch (e) {
      if (st.log.length > 50) { st.log = st.log.slice(0); recording = false; }
    }
  }
  function markDirty() { if (!saveT && ss) saveT = rST(save, 300); }
  var scrollT = null;
  W.addEventListener('scroll', function () {
    if (replaying) return;
    if (scrollT) return;
    scrollT = rST(function () { scrollT = null; captureScroll(); markDirty(); }, 400);
  }, true);
  function flush() { if (replaying) return; captureScroll(); save(); }
  W.addEventListener('pagehide', flush);
  D.addEventListener('visibilitychange', function () { if (D.visibilityState === 'hidden') flush(); });

  // ---------- Öffentliche Hilfen ----------
  W.__zst = {
    get replaying() { return replaying; },
    // Werkzeug kann zusätzlichen Zustand anmelden, der beim Abspielen nicht exakt entsteht (z. B. Animationen)
    extra: function (name, get, set) { extras.push({ name: name, get: get, set: set }); },
    vergessen: function () { st.log = []; st.scroll = null; st.extra = null; save(); }
  };

  // ---------- Schöne Hinweise statt Browserfenster ----------
  var CSS = '.zst-ov{position:fixed;inset:0;z-index:2147483600;background:rgba(12,18,30,.55);display:flex;align-items:center;justify-content:center;padding:20px;opacity:0;transition:opacity .18s;font-family:"Segoe UI",system-ui,-apple-system,sans-serif}' +
    '.zst-ov.on{opacity:1}.zst-box{background:#fff;color:#1d2433;border-radius:16px;max-width:440px;width:100%;padding:22px 24px 18px;box-shadow:0 18px 50px rgba(0,0,0,.35);transform:translateY(8px);transition:transform .18s}' +
    '.zst-ov.on .zst-box{transform:none}.zst-t{margin:0 0 8px;font-size:19px;font-weight:700}.zst-m{margin:0;font-size:17px;line-height:1.45;white-space:pre-line}' +
    '.zst-b{display:flex;gap:10px;justify-content:flex-end;margin-top:20px;flex-wrap:wrap}.zst-b button{font:inherit;font-size:16px;font-weight:600;min-height:44px;padding:0 18px;border-radius:10px;cursor:pointer;border:1px solid #c9d1e0;background:#f2f4f8;color:#1d2433}' +
    '.zst-b button.zst-ok{background:#2856c7;border-color:#2856c7;color:#fff}.zst-b button:focus-visible{outline:3px solid #ffc94a;outline-offset:2px}' +
    '.zst-pull{position:fixed;left:50%;top:0;z-index:2147483500;width:44px;height:44px;margin-left:-22px;border-radius:50%;background:#fff;color:#2856c7;box-shadow:0 4px 16px rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center;transform:translateY(-60px);pointer-events:none}' +
    '.zst-pull svg{width:24px;height:24px;transition:transform .15s}.zst-pull.ready svg{transform:rotate(180deg)}.zst-pull.spin svg{animation:zstspin .8s linear infinite}@keyframes zstspin{to{transform:rotate(360deg)}}' +
    '.zst-note{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483647;background:#fff;color:#1d2433;font:600 15px "Segoe UI",system-ui,sans-serif;padding:10px 18px;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.25)}';
  function addCss() {
    if (D.getElementById('zst-css')) return;
    var s = D.createElement('style'); s.id = 'zst-css'; s.textContent = CSS; (D.head || D.documentElement).appendChild(s);
  }
  W.hinweis = function (text, opt) {
    opt = opt || {};
    addCss();
    return new Promise(function (res) {
      var ov = D.createElement('div');
      ov.className = 'zst-ov'; ov.setAttribute('data-zst-ignore', '');
      ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
      var box = D.createElement('div'); box.className = 'zst-box';
      if (opt.titel) { var h = D.createElement('p'); h.className = 'zst-t'; h.textContent = opt.titel; box.appendChild(h); }
      var m = D.createElement('p'); m.className = 'zst-m'; m.textContent = text; box.appendChild(m);
      var bar = D.createElement('div'); bar.className = 'zst-b';
      var done = function (v) {
        D.removeEventListener('keydown', key, true);
        ov.classList.remove('on'); rST(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 200);
        res(v);
      };
      if (opt.abbrechen) {
        var bc = D.createElement('button'); bc.type = 'button'; bc.textContent = opt.abbrechen;
        bc.onclick = function () { done(false); }; bar.appendChild(bc);
      }
      var bo = D.createElement('button'); bo.type = 'button'; bo.className = 'zst-ok'; bo.textContent = opt.ok || 'OK';
      bo.onclick = function () { done(true); }; bar.appendChild(bo);
      box.appendChild(bar); ov.appendChild(box);
      ov.addEventListener('click', function (e) { if (e.target === ov) done(!opt.abbrechen); });
      var key = function (e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(!opt.abbrechen); }
        else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(true); }
      };
      D.addEventListener('keydown', key, true);
      (D.body || D.documentElement).appendChild(ov);
      rRAF(function () { ov.classList.add('on'); bo.focus(); });
    });
  };
  W.alert = function (msg) { if (!replaying) W.hinweis(String(msg == null ? '' : msg)); };

  // ---------- Herunterziehen zum Aktualisieren ----------
  function blocks(el) {
    for (var cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      if (cur.hasAttribute('data-pull')) return cur.getAttribute('data-pull') === 'nein';
      var cs = getComputedStyle(cur);
      if (cur.scrollTop > 0) return true;
      if (cur.tagName === 'INPUT' && cur.type === 'range') return true;
      if (cur.tagName === 'TEXTAREA' || cur.tagName === 'SELECT') return true;
      if (cur.tagName === 'CANVAS') {
        // grosse Zeichenflächen gehören dem Werkzeug, kleine Vorschaubilder nicht
        var cr = cur.getBoundingClientRect();
        if (cr.width * cr.height > 0.15 * W.innerWidth * W.innerHeight) return true;
      }
      var ta = cs.touchAction;
      if (ta && ta !== 'auto' && ta !== 'manipulation' && ta.indexOf('pan-y') < 0) return true;
      if (cur.isContentEditable) return true;
    }
    return (W.scrollY || 0) > 0;
  }
  function initPull() {
    if (!('ontouchstart' in W) && !(navigator.maxTouchPoints > 0)) return;
    // überall gleich: eigenes Herunterziehen statt Browser-Variante (die es z. B. auf dem Surface nicht gibt)
    D.documentElement.style.overscrollBehaviorY = 'none';
    if (D.body) D.body.style.overscrollBehaviorY = 'none';
    var y0 = null, x0 = 0, act = false, ready = false, ind = null, gone = false;
    var arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
    var spin = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg>';
    function show(dy) {
      if (!ind) { addCss(); ind = D.createElement('div'); ind.className = 'zst-pull'; ind.innerHTML = arrow; D.body.appendChild(ind); }
      var d = Math.min(dy * 0.5, 90);
      ind.style.transition = 'none';
      ind.style.transform = 'translateY(' + (d - 50) + 'px)';
      ind.style.opacity = Math.min(1, d / 40);
      ready = d >= 62;
      ind.classList.toggle('ready', ready);
    }
    function hide() {
      if (!ind) return;
      ind.style.transition = 'transform .2s, opacity .2s';
      ind.style.transform = 'translateY(-60px)'; ind.style.opacity = '0';
    }
    D.addEventListener('touchstart', function (e) {
      y0 = null; act = false; ready = false;
      if (gone || e.touches.length !== 1 || replaying) return;
      if (blocks(e.target)) return;
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX;
    }, { passive: true, capture: true });
    D.addEventListener('touchmove', function (e) {
      if (y0 === null) return;
      if (e.touches.length !== 1) { y0 = null; hide(); return; }
      var dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
      if (!act) {
        if (dy < -6 || dx > 24) { y0 = null; return; }
        if (dy > 12 && dy > dx * 1.5) act = true; else return;
      }
      show(Math.max(0, dy));
    }, { passive: true, capture: true });
    var end = function () {
      if (y0 === null) return;
      y0 = null;
      if (act && ready) {
        gone = true;
        ind.innerHTML = spin; ind.classList.remove('ready'); ind.classList.add('spin');
        ind.style.transition = 'transform .2s'; ind.style.transform = 'translateY(16px)';
        flush();
        rST(function () { location.reload(); }, 120);
      } else hide();
      act = false;
    };
    D.addEventListener('touchend', end, { passive: true, capture: true });
    D.addEventListener('touchcancel', function () { y0 = null; act = false; hide(); }, { passive: true, capture: true });
  }

  // ---------- Start ----------
  function start() {
    try { initPull(); } catch (e) { err(e); }
    if (replaying) {
      try { replayAll(); } catch (e) { err(e); block(false); if (replaying) goLive(); }
    } else {
      restoreScroll();
      save();
    }
  }
  if (D.readyState === 'complete') rST(start, 0);
  else W.addEventListener('load', function () { rST(start, 0); });
})();
