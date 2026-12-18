/* Motion + interaction layer */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; // gentler, not static
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);
  const QS = new URLSearchParams(location.search);
  const SHOT = QS.get("shot");

  /* ---------- 3D wall: duplicate tiles for a seamless loop (clones use posters only) ---------- */
  function prepareWall() {
    $$(".wall-track").forEach(track => {
      Array.from(track.children).forEach(fig => {
        const c = fig.cloneNode(true);
        const v = c.querySelector("video");
        if (v) { const img = document.createElement("img"); img.src = v.getAttribute("poster"); img.alt = ""; v.replaceWith(img); }
        track.appendChild(c);
      });
    });
  }

  /* ---------- lazy videos (always) ---------- */
  function lazyVideos() {
    if (SHOT) return; // review mode: posters only
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        const v = e.target;
        if (e.isIntersecting) {
          if (v.hasAttribute("data-lazy")) {
            v.querySelectorAll("source[data-src]").forEach(s => { s.src = s.dataset.src; s.removeAttribute("data-src"); });
            v.removeAttribute("data-lazy"); v.load();
          }
          const p = v.play(); if (p && p.catch) p.catch(() => {});
        } else if (!v.paused) v.pause();
      });
    }, { rootMargin: "200px 0px" });
    $$("video").forEach(v => io.observe(v));
  }

  /* ---------- split headings into lines ---------- */
  function splitLines() {
    $$(".reveal-lines").forEach(h => {
      const parts = h.innerHTML.split(/<br\s*\/?>/i);
      h.innerHTML = parts.map(p => `<span class="rl"><span>${p.trim()}</span></span>`).join("");
    });
  }

  function timecode(frames) {
    const f = Math.floor(frames) % 24, s = Math.floor(frames / 24);
    const pad = n => String(n).padStart(2, "0");
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f)}`;
  }

  /* ---------- fallback (no GSAP) ---------- */
  if (!hasGSAP) {
    document.addEventListener("DOMContentLoaded", () => {
      const l = $(".loader"); if (l) l.remove();
      prepareWall(); lazyVideos();
      $$("[data-count]").forEach(n => n.textContent = n.dataset.count);
    });
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  let lenis = null;
  if (SHOT) { window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 16); setInterval(() => gsap.ticker.tick(), 16); gsap.globalTimeline.timeScale(5); window.addEventListener("scroll", () => ScrollTrigger.update(), { passive: true }); } // headless review: drive ticker by timers

  document.addEventListener("DOMContentLoaded", () => {
    splitLines();
    prepareWall();
    lazyVideos();
    setupScroll();
    setupCursor();
    setupMagnetic();
    setupTilt();
    wallMotion();
    runLoader().then(() => {
      heroIntro();
      setupScenes();
      ScrollTrigger.refresh();
      if (SHOT) {
        if (QS.get("mode")) window.Extras.setMode(QS.get("mode"));
        const t = document.querySelector(SHOT);
        const y = (t ? t.getBoundingClientRect().top + window.scrollY : 0) + (+(QS.get("dy") || 0));
        if (lenis) lenis.scrollTo(y, { immediate: true }); else window.scrollTo(0, y);
        ScrollTrigger.update();
        if (QS.get("demo")) { for (let i = 0; i < +QS.get("demo"); i++) setTimeout(() => window.Sim.newRequest(), 50 + i * 3400); }
        if (QS.get("days")) setTimeout(() => { for (let i = 0; i < +QS.get("days"); i++) document.getElementById("btnDay").click(); }, +QS.get("dayAt") || 100);
        if (QS.get("ask")) setTimeout(() => { document.getElementById("chatInput").value = QS.get("ask"); document.getElementById("chatForm").requestSubmit(); }, +QS.get("askAt") || 300);
      }
    });
  });
  window.addEventListener("load", () => { window.dispatchEvent(new Event("resize")); ScrollTrigger.refresh(); });
  // the live demo grows as tasks arrive: keep every scene trigger in the right place
  document.addEventListener("DOMContentLoaded", () => {
    let lastH = 0, tid = 0;
    new ResizeObserver(() => {
      const h = document.body.scrollHeight;
      if (Math.abs(h - lastH) < 4) return;
      lastH = h; clearTimeout(tid); tid = setTimeout(() => ScrollTrigger.refresh(), 250);
    }).observe(document.querySelector("main"));
  });

  /* ---------- smooth scroll, nav state, progress ---------- */
  function setupScroll() {
    if (!reduce && window.Lenis) {
      lenis = new Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      lenis.stop();
    }
    $$('a[href^="#"]').forEach(a => a.addEventListener("click", e => {
      const id = a.getAttribute("href"); const t = id === "#top" ? 0 : $(id);
      if (t === null) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(t, { duration: 1.6, offset: 0 }); else window.scrollTo({ top: t === 0 ? 0 : t.getBoundingClientRect().top + window.scrollY, behavior: "smooth" });
    }));
    const tc = $(".nav-hud .tc"), nav = $(".nav"), bar = $(".progress i");
    const upd = () => {
      const y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
      tc.textContent = timecode(y / 6);
      nav.classList.toggle("scrolled", y > window.innerHeight * 0.6);
      bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    };
    window.addEventListener("scroll", upd, { passive: true }); upd();
  }

  /* ---------- loader ---------- */
  function runLoader() {
    return new Promise(resolve => {
      const L = $(".loader");
      if (!L) return resolve();
      if (SHOT) { L.remove(); if (lenis) lenis.start(); return resolve(); }
      const num = $(".lc-num", L), bar = $(".loader-bar i", L), tc = $(".loader-foot .mono", L);
      const o = { v: 0 };
      const paint = () => { num.textContent = String(Math.round(o.v)).padStart(2, "0"); bar.style.width = o.v + "%"; tc.textContent = "TC " + timecode(o.v * 1.4); };
      const ready = new Promise(r => { if (document.readyState === "complete") r(); else window.addEventListener("load", r, { once: true }); setTimeout(r, 2600); });
      const tl = gsap.timeline();
      tl.to(o, { v: 82, duration: 1.2, ease: "power2.inOut", onUpdate: paint });
      ready.then(() => {
        gsap.timeline({ delay: Math.max(0, tl.duration() - tl.time()) }).to(o, { v: 100, duration: .5, ease: "power2.out", onUpdate: paint })
          .to(L, { clipPath: "inset(0 0 100% 0)", duration: 1.05, ease: "expo.inOut", delay: .15 })
          .add(() => { L.remove(); if (lenis) lenis.start(); resolve(); }, "-=.45");
      });
    });
  }

  /* ---------- hero video wall: endless vertical reels + camera follow ---------- */
  function wallMotion() {
    const wall = $(".wall-3d"); if (!wall) return;
    const cols = $$(".wall-col").map(c => ({ track: $(".wall-track", c), speed: +c.dataset.speed || 30, y: 0 }));
    cols.forEach((c, i) => c.y = -i * 120);
    let vel = 0;
    if (lenis) lenis.on("scroll", e => { vel = e.velocity; });
    gsap.ticker.add((time, dt) => {
      const k = Math.min(dt, 50) / 1000 * (reduce ? 0.6 : 1);
      cols.forEach(c => {
        const half = c.track.scrollHeight / 2; if (!half) return;
        c.y -= (c.speed + Math.sign(c.speed) * Math.min(Math.abs(vel) * 6, 220)) * k;
        if (c.y <= -half) c.y += half; if (c.y > 0) c.y -= half;
        c.track.style.transform = `translate3d(0,${c.y}px,0)`;
      });
      vel *= 0.9;
    });
    if (finePointer) {
      const rx = gsap.quickTo(wall, "rotateX", { duration: 1.4, ease: "power3" }), ry = gsap.quickTo(wall, "rotateY", { duration: 1.4, ease: "power3" });
      gsap.set(wall, { rotateX: 14, rotateY: -26, rotateZ: 4, z: -60 });
      window.addEventListener("mousemove", e => {
        if (window.scrollY > window.innerHeight) return;
        const px = e.clientX / window.innerWidth - .5, py = e.clientY / window.innerHeight - .5;
        rx(14 - py * 8); ry(-26 + px * 12);
      }, { passive: true });
    }
  }

  /* ---------- hero ---------- */
  function heroIntro() {
    const H = $(".hero");
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    tl.fromTo(".hero-video", { scale: 1.35 }, { scale: 1.08, duration: 2.6 }, 0)
      .fromTo(".letterbox", { height: 0 }, { height: "6.5vh", duration: 1.4, ease: "expo.inOut" }, 0)
      .from(".wall-col", { yPercent: 30, opacity: 0, duration: 2, stagger: .14 }, .2)
      .to(".crop", { opacity: 1, duration: .8, stagger: .06 }, .5)
      .from(".hero .scene-tag", { y: 20, opacity: 0, duration: 1 }, .35)
      .from(".hero-title .w", { yPercent: 112, rotate: 4, duration: 1.4, stagger: .07 }, .3)
      .from(".hero-sub", { y: 26, opacity: 0, duration: 1.2 }, .8)
      .from(".hero-cta .btn", { y: 26, opacity: 0, duration: 1.1, stagger: .08 }, .9)
      .from(".hero-stats > div", { y: 30, opacity: 0, duration: 1.1, stagger: .08 }, 1);
    $$(".hero-stats [data-count]").forEach(n => {
      const o = { v: 0 };
      tl.to(o, { v: +n.dataset.count, duration: 1.8, ease: "power3.out", onUpdate: () => n.textContent = Math.round(o.v) }, 1.05);
    });

    // scroll out: camera push, wall drifts, letterbox closes like an iris
    const st = { trigger: H, start: "top top", end: "bottom top", scrub: true };
    gsap.to(".hero-media", { yPercent: 22, scale: 1.08, ease: "none", scrollTrigger: st });
    gsap.to(".wall", { yPercent: -12, xPercent: 8, scale: 1.1, ease: "none", scrollTrigger: st });
    gsap.to(".hero-inner", { yPercent: -18, opacity: 0, ease: "none", scrollTrigger: { ...st, end: "70% top" } });
    gsap.to(".hero-stats", { y: -40, opacity: 0, ease: "none", scrollTrigger: { ...st, end: "60% top" } });
    gsap.fromTo(".letterbox", { height: "6.5vh" }, { height: "22vh", ease: "none", immediateRender: false, scrollTrigger: st });
  }

  /* ---------- scenes ---------- */
  function setupScenes() {
    $$(".reveal-lines").forEach(h => {
      gsap.from(h.querySelectorAll(".rl > span"), { yPercent: 110, duration: 1.3, ease: "expo.out", stagger: .1, scrollTrigger: { trigger: h, start: "top 85%" } });
    });
    $$("section:not(.hero) .scene-tag, .sec-head .lead, .wf-side .btn, .matrix-copy, .docs-list li").forEach(n => {
      gsap.from(n, { y: 24, opacity: 0, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: n, start: "top 90%" } });
    });

    marquee();

    // requirements bento: film-cut wipes + inner parallax
    $$(".b-card").forEach((c, i) => {
      gsap.fromTo(c, { clipPath: "inset(0 0 100% 0 round 20px)", y: 60 }, { clipPath: "inset(0 0 0% 0 round 20px)", y: 0, duration: 1.4, ease: "expo.out", delay: (i % 5) * .08, scrollTrigger: { trigger: ".bento", start: "top 80%" } });
      const m = c.querySelector(".b-media img, .b-media video");
      if (m) gsap.fromTo(m, { yPercent: -5 }, { yPercent: 5, ease: "none", scrollTrigger: { trigger: c, start: "top bottom", end: "bottom top", scrub: true } });
    });

    filmStrip();
    systemSteps();

    // n8n workflow: frame rises, then runs itself once
    gsap.set(".wf-frame, .app", { transformPerspective: 1600 }); gsap.set(".mod", { transformPerspective: 900 });
    gsap.from(".wf-frame", { y: 80, rotateX: 10, opacity: 0, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: ".wf-frame", start: "top 85%" } });
    ScrollTrigger.create({ trigger: ".wf-frame", start: "top 60%", once: true, onEnter: () => setTimeout(() => window.Extras && window.Extras.runFlow(), 500) });

    // demo app
    gsap.from(".app", { y: 80, rotateX: 8, opacity: 0, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: ".app", start: "top 85%" } });
    ScrollTrigger.create({ trigger: ".app", start: "top 55%", once: true, onEnter: () => window.Sim && window.Sim.newRequest() });
    ScrollTrigger.create({ trigger: ".demo", start: "top bottom", endTrigger: ".agent", end: "bottom top", onLeave: () => window.Sim && window.Sim.stopAuto(), onLeaveBack: () => window.Sim && window.Sim.stopAuto() });

    // agent
    gsap.fromTo(".agent-media video", { yPercent: -8 }, { yPercent: 8, ease: "none", scrollTrigger: { trigger: ".agent", start: "top bottom", end: "bottom top", scrub: true } });
    gsap.from(".chat", { y: 70, opacity: 0, duration: 1.3, ease: "expo.out", scrollTrigger: { trigger: ".agent-inner", start: "top 75%" } });
    gsap.from(".report", { y: 50, opacity: 0, duration: 1.3, ease: "expo.out", delay: .15, scrollTrigger: { trigger: ".agent-inner", start: "top 70%" } });

    // optimize Odoo: tiles flip in, then the view switches to the plan once
    gsap.from(".mod", { rotateX: -70, y: 40, opacity: 0, duration: 1.1, ease: "expo.out", stagger: { each: .05, grid: "auto", from: "start" }, scrollTrigger: { trigger: ".mods", start: "top 80%" } });
    gsap.from(".opt-video", { clipPath: "inset(0 100% 0 0 round 18px)", duration: 1.6, ease: "expo.inOut", scrollTrigger: { trigger: ".opt-video", start: "top 88%" } });
    gsap.from(".meter", { y: 30, opacity: 0, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: ".meter", start: "top 90%" } });
    if (!SHOT) {
      let touched = false;
      $$(".seg button").forEach(b => b.addEventListener("click", () => touched = true));
      ScrollTrigger.create({ trigger: ".mods", start: "top 45%", once: true, onEnter: () => setTimeout(() => { if (!touched) window.Extras.setMode("plan"); }, 1600) });
    }

    // areas
    $$(".area").forEach((a, i) => {
      gsap.fromTo(a, { clipPath: "inset(100% 0 0 0)", y: 40 }, { clipPath: "inset(0% 0 0 0)", y: 0, duration: 1.3, ease: "expo.out", delay: i * .08, scrollTrigger: { trigger: ".areas", start: "top 82%" } });
      gsap.fromTo(a.querySelector(".area-img img"), { yPercent: -6 }, { yPercent: 6, ease: "none", scrollTrigger: { trigger: a, start: "top bottom", end: "bottom top", scrub: true } });
    });
    gsap.from(".mdot", { scale: 0, duration: .8, ease: "back.out(2)", stagger: .05, clearProps: "transform,scale,translate,rotate", scrollTrigger: { trigger: ".matrix", start: "top 78%" } });

    docsFan();

    // plan
    gsap.to(".tl-line line", { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: ".timeline", start: "top 75%", end: "bottom 55%", scrub: true } });
    $$(".stage").forEach((s, i) => {
      gsap.from(s, { y: 50, opacity: 0, duration: 1.1, ease: "expo.out", delay: i * .08, scrollTrigger: { trigger: ".timeline", start: "top 80%" } });
      ScrollTrigger.create({ trigger: ".timeline", start: () => `top+=${i * 40} 70%`, end: "bottom top", toggleClass: { targets: s, className: "on" } });
    });
    gsap.from(".total > div", { y: 30, opacity: 0, duration: 1, stagger: .07, ease: "expo.out", scrollTrigger: { trigger: ".total", start: "top 88%" } });

    // finale: Ken Burns on the city, title rises
    gsap.fromTo(".finale-img", { scale: 1.25, xPercent: -3 }, { scale: 1.02, xPercent: 2, ease: "none", scrollTrigger: { trigger: ".finale", start: "top bottom", end: "bottom bottom", scrub: true } });
    gsap.from(".finale-title .ln", { yPercent: 60, opacity: 0, duration: 1.5, ease: "expo.out", stagger: .12, scrollTrigger: { trigger: ".finale", start: "top 65%" } });
    gsap.from(".finale .lead, .finale .btn", { y: 30, opacity: 0, duration: 1.2, ease: "expo.out", stagger: .1, scrollTrigger: { trigger: ".finale", start: "top 55%" } });
    gsap.from(".credits > div", { y: 24, opacity: 0, duration: 1, ease: "expo.out", stagger: .08, scrollTrigger: { trigger: ".credits", start: "top 95%" } });
  }

  /* ---------- docs: pages fan out in 3D ---------- */
  function docsFan() {
    const d = [$(".doc.d1"), $(".doc.d2"), $(".doc.d3")]; if (!d[0]) return;
    const s = window.innerWidth < 700 ? 0.42 : 1;
    const END = [
      { x: -170 * s, y: 30, z: 60, rotateY: -14, rotateX: 6, rotateZ: -6 },
      { x: 15 * s, y: -20, z: -40, rotateY: -20, rotateX: 6, rotateZ: 2 },
      { x: 165 * s, y: -60, z: -140, rotateY: -26, rotateX: 6, rotateZ: 9 }
    ];
    d.forEach((el, i) => {
      gsap.fromTo(el, { x: 0, y: 160, z: -200, rotateX: 62, rotateY: 0, rotateZ: 0, opacity: 0 },
        { ...END[i], opacity: 1, ease: "power2.out", scrollTrigger: { trigger: ".docs-stage", start: "top 92%", end: "center 55%", scrub: 1 } });
    });
    if (finePointer) {
      const st = $(".docs-stage");
      st.addEventListener("mousemove", e => {
        const r = st.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5;
        d.forEach((el, i) => gsap.to(el, { rotateY: END[i].rotateY + px * 14, x: END[i].x + px * (i - 1) * 40, duration: .9, ease: "power3", overwrite: "auto" }));
      });
    }
  }

  /* ---------- marquee driven by scroll velocity ---------- */
  function marquee() {
    const track = $(".marquee-track");
    if (!track) return;
    let x = 0, v = 0, dir = -1;
    if (lenis) lenis.on("scroll", e => { v = e.velocity; if (e.direction) dir = e.direction > 0 ? -1 : 1; });
    gsap.ticker.add(() => {
      const half = track.scrollWidth / 2;
      x += dir * (reduce ? 0.25 : (0.6 + Math.min(Math.abs(v) * 0.35, 14)));
      if (x <= -half) x += half; if (x > 0) x -= half;
      track.style.transform = `translate3d(${x}px,0,0)`;
      v *= 0.92;
    });
  }

  /* ---------- film strip: pinned horizontal scroll + 3D swing ---------- */
  function filmStrip() {
    const sec = $(".strip-sec"), track = $(".film-track");
    if (!sec || !track) return;
    const frames = $$(".frame", track);
    if (window.innerWidth < 700) { $(".film").style.overflowX = "auto"; return; }
    const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
    const tween = gsap.to(track, {
      x: () => -dist(), ease: "none",
      scrollTrigger: {
        trigger: sec, start: "top top", end: () => "+=" + (dist() + window.innerHeight * .35), pin: ".strip-pin", scrub: 1, invalidateOnRefresh: true,
        onUpdate: self => {
          const sk = gsap.utils.clamp(-14, 14, self.getVelocity() / -220);
          gsap.to(frames, { rotateY: sk, duration: .6, ease: "power3.out", overwrite: true });
        }
      }
    });
    frames.forEach(f => {
      const m = f.querySelector(".frame-img img, .frame-img video");
      if (m) gsap.fromTo(m, { xPercent: -7 }, { xPercent: 7, ease: "none", scrollTrigger: { trigger: f, containerAnimation: tween, start: "left right", end: "right left", scrub: true } });
    });
  }

  /* ---------- system steps -> 3D ---------- */
  function systemSteps() {
    const steps = $$(".step");
    const cap = $(".sc-txt");
    const caps = ["Correo y Excel · entra la solicitud", "n8n · recibe y aplica reglas", "IA · lee, resume y prioriza", "Odoo · crea y asigna la tarea", "Equipo · recordatorios y resumen"];
    const set = i => {
      steps.forEach((s, k) => s.classList.toggle("on", k === i));
      if (cap) cap.textContent = caps[i];
      window.__coreStep = i;
      if (window.Core3D) window.Core3D.setStep(i);
    };
    steps.forEach((s, i) => ScrollTrigger.create({ trigger: s, start: "top 60%", end: "bottom 60%", onToggle: self => self.isActive && set(i) }));
    set(0);
  }

  /* ---------- cursor ---------- */
  function setupCursor() {
    if (!finePointer) return;
    document.documentElement.classList.add("has-cursor");
    const C = $(".cursor"), dot = $(".cursor-dot"), ring = $(".cursor-ring"), label = $(".cursor-ring em");
    const xd = gsap.quickTo(dot, "x", { duration: .12 }), yd = gsap.quickTo(dot, "y", { duration: .12 });
    const xr = gsap.quickTo(ring, "x", { duration: .5, ease: "power3" }), yr = gsap.quickTo(ring, "y", { duration: .5, ease: "power3" });
    window.addEventListener("mousemove", e => { C.classList.add("ready"); xd(e.clientX); yd(e.clientY); xr(e.clientX); yr(e.clientY); });
    document.addEventListener("mouseleave", () => C.classList.remove("ready"));
    const hov = "button, input, label.switch, .mdot, .nav a, .btn";
    document.addEventListener("mouseover", e => {
      const t = e.target;
      C.classList.toggle("hover", !!t.closest(hov));
      const v = t.closest(".frame:not(.frame-end), .area, .b-card");
      C.classList.toggle("view", !!v && !t.closest(hov));
      if (v) label.textContent = v.classList.contains("area") ? "ÁREA" : v.classList.contains("b-card") ? "VER" : "TOMA";
    });
  }

  /* ---------- magnetic buttons ---------- */
  function setupMagnetic() {
    if (!finePointer) return;
    $$(".magnetic").forEach(b => {
      const xt = gsap.quickTo(b, "x", { duration: .6, ease: "elastic.out(1,.4)" }), yt = gsap.quickTo(b, "y", { duration: .6, ease: "elastic.out(1,.4)" });
      b.addEventListener("mousemove", e => { const r = b.getBoundingClientRect(); xt((e.clientX - r.left - r.width / 2) * .35); yt((e.clientY - r.top - r.height / 2) * .45); });
      b.addEventListener("mouseleave", () => { xt(0); yt(0); });
    });
  }

  /* ---------- 3D tilt cards ---------- */
  function setupTilt() {
    if (!finePointer) return;
    $$(".tilt").forEach(c => {
      const rx = gsap.quickTo(c, "rotateX", { duration: .7, ease: "power3" }), ry = gsap.quickTo(c, "rotateY", { duration: .7, ease: "power3" });
      c.addEventListener("mousemove", e => {
        const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        rx((.5 - py) * 12); ry((px - .5) * 14);
        c.style.setProperty("--gx", px * 100 + "%"); c.style.setProperty("--gy", py * 100 + "%");
      });
      c.addEventListener("mouseleave", () => { rx(0); ry(0); });
    });
  }
})();
