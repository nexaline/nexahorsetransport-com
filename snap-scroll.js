/* Nexa: desktop section-by-section scrolling (v1.54).
   One wheel gesture, Arrow, Page Up/Down or Space moves exactly one section. Desktops only (fine pointer, big enough
   screen); phones and tablets keep normal touch scrolling. A small switch lets visitors pick "Sections" or "Smooth".
   The choice is remembered on this browser only. Respects "reduce motion". */
(function () {
  var root = document.documentElement;
  var desk = window.matchMedia("(min-width: 1024px) and (min-height: 600px) and (hover: hover) and (pointer: fine)");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var KEY = "nexaScrollMode";
  function getMode() { try { return localStorage.getItem(KEY) === "smooth" ? "smooth" : "snap"; } catch (e) { return "snap"; } }
  function setMode(m) { try { localStorage.setItem(KEY, m); } catch (e) {} apply(); }
  function snapOn() { return desk.matches && getMode() === "snap" && !root.classList.contains("embed"); }

  function sections() {
    var list = Array.prototype.slice.call(document.querySelectorAll("main > section:not([hidden])")).filter(function (s) { return s.offsetHeight > 0; });
    return list;
  }
  // where each stop is: the first section starts at the very top of the page; the last stop shows the footer
  function stops() {
    var y = window.scrollY, out = [];
    sections().forEach(function (s, i) {
      var top = i === 0 ? 0 : Math.round(s.getBoundingClientRect().top + y);
      out.push({ top: top, el: s });
    });
    var max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (!out.length || max - out[out.length - 1].top > 8) out.push({ top: max, el: null });
    return out.map(function (o) { o.top = Math.min(o.top, max); return o; });
  }
  function currentIndex(list) {
    var y = window.scrollY + 4, idx = 0;
    for (var i = 0; i < list.length; i++) if (list[i].top <= y) idx = i;
    return idx;
  }

  var animating = false, raf = 0;
  // gentle start, long soft landing, so the page glides instead of jumping
  function ease(t) { return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2; }
  function easeSoft(t) { return -(Math.cos(Math.PI * t) - 1) / 2 * 0.35 + ease(t) * 0.65; }
  function scrollToY(target, done) {
    cancelAnimationFrame(raf);
    var start = window.scrollY, dist = target - start;
    if (Math.abs(dist) < 2 || reduce.matches) { window.scrollTo(0, target); animating = false; if (done) done(); return; }
    var dur = Math.min(1100, Math.max(780, Math.abs(dist) * 0.5)), t0 = performance.now();
    animating = true;
    root.classList.add("snap-moving");
    (function step(now) {
      var t = Math.min(1, (now - t0) / dur);
      window.scrollTo(0, Math.round(start + dist * easeSoft(t)));
      if (t < 1) raf = requestAnimationFrame(step);
      else { animating = false; root.classList.remove("snap-moving"); onScrollSpy(); if (done) done(); }
    })(t0);
  }

  // dir: +1 down, -1 up
  function go(dir) {
    var list = stops(), i = currentIndex(list), y = window.scrollY, vh = window.innerHeight;
    var cur = list[i];
    // a section taller than the screen (an opened question, many horses on the form): first show the rest of it
    if (cur && cur.el) {
      var bottom = cur.top + cur.el.offsetHeight;
      if (dir > 0 && bottom - (y + vh) > 24) { scrollToY(Math.min(bottom - vh, y + Math.round(vh * 0.85))); return; }
      if (dir < 0 && y - cur.top > 24) { scrollToY(Math.max(cur.top, y - Math.round(vh * 0.85))); return; }
    }
    var next = Math.max(0, Math.min(list.length - 1, i + dir));
    // going up from part-way into a section returns to that section's top first (handled above); otherwise one stop
    if (dir < 0 && Math.abs(y - cur.top) > 4 && y > cur.top) next = i;
    if (next === i && Math.abs(list[next].top - y) < 2) return;
    goTo(next, dir);
  }
  // arriving content rises softly into place while the page glides, so the move reads as one smooth motion
  function goTo(n, dir) {
    var list = stops(); if (!list[n]) return;
    var el = list[n].el;
    if (el && !reduce.matches) {
      el.style.setProperty("--enter-y", (dir < 0 ? -1 : 1) * 36 + "px");
      el.classList.add("snap-enter");
      void el.offsetWidth;
      requestAnimationFrame(function () { el.classList.remove("snap-enter"); });
    }
    setActive(n);
    scrollToY(list[n].top);
  }

  // dots on the right: where you are, and a click goes straight to a section
  var NAMES = { home: "Home", "com-hero": "Home", services: "How we can help", why: "Why Nexa", equipment: "Your horse's trailer",
    route: "Route map", map: "Route map", popular: "Popular states", how: "How it works", booking: "Booking / Estimate",
    about: "Meet the team", faq: "Questions owners ask" };
  var dots, dotButtons = [], activeIdx = -1;
  function sectionName(s, i) {
    var key = s.id || (s.classList.contains("com-hero") ? "com-hero" : "");
    if (NAMES[key]) return NAMES[key];
    var h = s.querySelector("h2, h1"); return h ? h.textContent.trim().replace(/\s+/g, " ").slice(0, 32) : "Section " + (i + 1);
  }
  function buildDots() {
    dots = document.createElement("nav");
    dots.className = "section-dots";
    dots.setAttribute("aria-label", "Page sections");
    var list = sections();
    list.forEach(function (s, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "section-dot";
      b.setAttribute("aria-label", sectionName(s, i));
      b.innerHTML = '<span class="section-dot-label">' + sectionName(s, i).replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</span>";
      b.addEventListener("click", function () { var cur = activeIdx; goTo(i, i >= cur ? 1 : -1); });
      dots.appendChild(b); dotButtons.push(b);
    });
    document.body.appendChild(dots);
  }
  function setActive(n) {
    var secCount = dotButtons.length;
    var idx = Math.min(n, secCount - 1);
    if (idx === activeIdx) return;
    activeIdx = idx;
    dotButtons.forEach(function (b, i) { b.classList.toggle("is-active", i === idx); if (i === idx) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
  }
  var spy = 0;
  function onScrollSpy() {
    if (animating || spy) return;
    spy = requestAnimationFrame(function () {
      spy = 0;
      var list = sections(), mid = window.scrollY + window.innerHeight * 0.45, idx = 0;
      list.forEach(function (s, i) { var top = i === 0 ? 0 : s.getBoundingClientRect().top + window.scrollY; if (top <= mid) idx = i; });
      setActive(idx);
    });
  }

  // One gesture = one move, however many lines the mouse wheel is set to scroll and however long a trackpad keeps
  // sending events: after a move, wait until the wheel has been quiet for a moment before the next move.
  var lastWheel = 0, locked = false, quietTimer = 0;
  function canScrollInside(el, dy) {
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      if (el.matches && el.matches(".gm-style, .gm-style *, iframe, select, [data-no-snap]")) return true;
      var cs = getComputedStyle(el);
      if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 2) {
        if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
        if (dy < 0 && el.scrollTop > 0) return true;
      }
    }
    return false;
  }
  function onWheel(e) {
    if (!snapOn() || e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    if (document.querySelector(".terms-modal:not([hidden]), .mnav[open], dialog[open]")) return;
    if (canScrollInside(e.target, e.deltaY)) return;
    e.preventDefault();
    wheelDelta(e.deltaY);
  }
  function wheelDelta(dy) {
    var now = performance.now();
    clearTimeout(quietTimer);
    quietTimer = setTimeout(function () { locked = false; }, 220);
    if (locked || animating) { lastWheel = now; return; }
    if (Math.abs(dy) < 1) return;
    locked = true; lastWheel = now;
    go(dy > 0 ? 1 : -1);
  }
  function typing(el) {
    return el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || (el.closest && el.closest(".gm-style, [data-no-snap]")));
  }
  function onKey(e) {
    if (!snapOn() || e.altKey || e.ctrlKey || e.metaKey || typing(document.activeElement)) return;
    if (document.querySelector(".terms-modal:not([hidden]), dialog[open]")) return;
    var dir = 0;
    if (e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) dir = 1;
    else if (e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey)) dir = -1;
    else if (e.key === "Home") { e.preventDefault(); goTo(0, -1); return; }
    else if (e.key === "End") { e.preventDefault(); var l = stops(); scrollToY(l[l.length - 1].top); return; }
    if (!dir) return;
    e.preventDefault();
    if (animating || e.repeat && performance.now() - lastWheel < 450) return;
    lastWheel = performance.now();
    go(dir);
  }

  // the switch: "Sections" or "Smooth" (desktop only)
  var box;
  function buildSwitch() {
    box = document.createElement("div");
    box.className = "scroll-mode";
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "Scrolling");
    box.innerHTML = '<span class="scroll-mode-label">Scroll</span>' +
      '<button type="button" data-mode="snap" title="One section at a time">Sections</button>' +
      '<button type="button" data-mode="smooth" title="Normal scrolling">Smooth</button>';
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-mode]"); if (b) setMode(b.getAttribute("data-mode"));
    });
    document.body.appendChild(box);
  }
  function apply() {
    var on = snapOn();
    root.classList.toggle("snap-on", on);
    root.classList.toggle("desk", desk.matches && !root.classList.contains("embed"));
    root.classList.toggle("short", desk.matches && window.innerHeight < 820);
    if (box) Array.prototype.forEach.call(box.querySelectorAll("button"), function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === getMode()));
    });
    // header and trust bar sizes, so the first screen (header + hero + trust bar) is exactly one screen
    var h = document.querySelector(".site-header"), t = document.querySelector(".trust-bar");
    if (h) root.style.setProperty("--hdr", h.offsetHeight + "px");
    if (t) root.style.setProperty("--trust", t.offsetHeight + "px");
    tellFrames();
  }

  // The booking form on .com and on the province pages is a frame from nexahorsetransport.ca. A wheel turned over it
  // would scroll the page by itself; the frame passes the wheel up instead (only while the page uses Sections).
  var FRAME_ORIGINS = ["https://nexahorsetransport.ca", "https://www.nexahorsetransport.ca"];
  function tellFrames() {
    Array.prototype.forEach.call(document.querySelectorAll("iframe.booking-embed"), function (f) {
      FRAME_ORIGINS.concat([location.origin]).forEach(function (o) { try { f.contentWindow.postMessage({ nexaSnap: snapOn(), desk: desk.matches, vh: window.innerHeight }, o); } catch (e) {} });
    });
  }
  function initEmbed() {
    var parentSnap = false;
    window.addEventListener("message", function (e) {
      if (e.source !== window.parent || !e.data || typeof e.data.nexaSnap !== "boolean") return;
      parentSnap = e.data.nexaSnap;
      // the form sizes itself to the visitor's screen, not to the frame
      root.classList.toggle("embed-desk", !!e.data.desk);
      if (e.data.vh) root.style.setProperty("--pvh", e.data.vh + "px");
      root.classList.toggle("embed-short", !!e.data.desk && e.data.vh < 820);
    });
    window.addEventListener("wheel", function (e) {
      if (!parentSnap || e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX) || canScrollInside(e.target, e.deltaY)) return;
      e.preventDefault();
      window.parent.postMessage({ nexaWheel: e.deltaY }, "*");
    }, { passive: false });
  }
  window.addEventListener("message", function (e) {
    if (!e.data || typeof e.data.nexaWheel !== "number") return;
    if (FRAME_ORIGINS.indexOf(e.origin) < 0 && e.origin !== location.origin) return;
    if (snapOn()) wheelDelta(e.data.nexaWheel);
  });

  function init() {
    if (root.classList.contains("embed")) { if (window.parent !== window) initEmbed(); return; }
    buildSwitch();
    buildDots();
    apply();
    onScrollSpy();
    window.addEventListener("scroll", onScrollSpy, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", apply);
    Array.prototype.forEach.call(document.querySelectorAll("iframe.booking-embed"), function (f) { f.addEventListener("load", function () { setTimeout(tellFrames, 300); }); });
    setTimeout(tellFrames, 1500);
    if (desk.addEventListener) desk.addEventListener("change", apply);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
