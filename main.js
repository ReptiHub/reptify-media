// Lazy-load video: don't start until the intro animation is done.
// The clip is ~23MB and only ever renders at 0.08 opacity as hero texture — it is decoration,
// never content, so anyone who would pay for it is skipped entirely and simply gets the plain
// grey hero: phones and small tablets, metered/Save-Data connections, and reduced-motion users.
const wantsHeroVideo = () =>
  !matchMedia('(max-width: 900px)').matches &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches &&
  !navigator.connection?.saveData;

if (wantsHeroVideo()) {
  setTimeout(() => {
    const heroVideo = document.querySelector('.hero-video');
    if (heroVideo && !heroVideo.src) {
      const source = document.createElement('source');
      source.src = 'assets/hero-bg.mp4';
      source.type = 'video/mp4';
      heroVideo.appendChild(source);
      heroVideo.load();
      heroVideo.playbackRate = 0.5;
    }
  }, 5000);
}

// Reveal on scroll
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) {
      e.target.classList.add('in');
      io.unobserve(e.target);
    }
  });
}, { threshold: 0.2 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// Solutions: light up as each row crosses mid-viewport
const solIo = new IntersectionObserver((entries) => {
  entries.forEach((e) => e.target.classList.toggle('active', e.isIntersecting));
}, { rootMargin: '-35% 0% -35% 0%' });
document.querySelectorAll('.solution').forEach((el) => solIo.observe(el));

// Giant banner lines slide horizontally with scroll (Monolog-style)
const banners = document.querySelectorAll('.banner-line');
const slideBanners = () => {
  banners.forEach((el) => {
    const r = el.getBoundingClientRect();
    const progress = 1 - (r.top + r.height) / (innerHeight + r.height); // 0 entering → 1 leaving
    el.style.transform = `translateX(${(0.5 - progress) * 24}%)`;
  });
};
addEventListener('scroll', slideBanners, { passive: true });
slideBanners();

// Header ribbon: dense flowing wave of dots, a full-width band under the nav
const flow = document.querySelector('.hero-flow');
// the ribbon is currently switched off in CSS for this hero variant — without this check the
// rAF loop still runs forever against a zero-width canvas, burning a callback every frame
if (flow && getComputedStyle(flow).display !== 'none') {
  const ctx = flow.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const fit = () => {
    flow.width = flow.clientWidth * dpr;
    flow.height = flow.clientHeight * dpr;
  };
  fit();

  // track the CTA button's real position so the ribbon can thicken toward it — measured
  // live rather than assumed, so it stays correct if the button ever moves
  const navBtn = document.querySelector('.nav .btn-box');
  let btnX = 0.92;
  const updateBtnX = () => {
    if (!navBtn) return;
    const r = navBtn.getBoundingClientRect();
    const canvasRect = flow.getBoundingClientRect();
    if (!canvasRect.width) return;
    btnX = (r.left + r.width / 2 - canvasRect.left) / canvasRect.width;
  };
  updateBtnX();
  addEventListener('resize', () => { fit(); updateBtnX(); }, { passive: true });
  document.fonts.ready.then(updateBtnX); // webfont swap can resize the button and shift its center

  const ROWS = 30;
  let t = 0;
  const draw = () => {
    const w = flow.width, h = flow.height;
    ctx.clearRect(0, 0, w, h);
    // dot spacing targets ~9 CSS px regardless of monitor width — a fixed column count
    // spread across a much wider canvas (e.g. a 27" display) just thins out the dots and
    // dilutes the density bump below, so the column count has to scale with actual width
    const COLS = Math.round(w / (9 * dpr));
    for (let r = 0; r < ROWS; r++) {
      const p = r * 0.18;
      for (let i = 0; i <= COLS; i++) {
        const x = i / COLS;
        // layered waves at different frequencies/phases create the folded-silk look —
        // the envelope modulates amplitude along x so folds bunch up and release.
        // every term here is sin(k*x - w*t) — that specific form is what travels in the
        // +x direction as t grows; mixing in any sin(k*x + w*t) term (as the previous
        // version did) fights the others and reads as drifting toward the logo instead
        const envelope = 0.5 + 0.5 * Math.sin(x * 2.6 + p * 0.6 - t * 0.35);
        // gaussian bump centered on the CTA button — narrow and strong so it reads as an
        // obvious concentration even on a very wide canvas, not just a gentle gradient
        const towardBtn = Math.exp(-Math.pow((x - btnX) * 4.2, 2));
        // baseline sits near the very top of the canvas (behind the nav) so the pattern
        // visibly touches the top edge instead of centering with empty space above it
        const y = 0.16
          + Math.sin(x * 6.2 - t + p) * 0.15 * envelope * (1 + 0.4 * towardBtn)
          + Math.sin(x * 2.1 - t * 0.5 + p * 1.3) * 0.12 * envelope
          + (r / ROWS) * 0.22;
        const a = (0.16 + 0.5 * envelope) * (0.35 + 0.65 * Math.abs(Math.sin(x * 3.4 + p - t * 0.4)))
          * (1 + 2.2 * towardBtn);
        ctx.fillStyle = `rgba(12,14,17,${a.toFixed(3)})`;
        ctx.fillRect(x * w, y * h, 1.6 * dpr, 1.6 * dpr);
      }
    }
    t += 0.012;
  };

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    draw();
  } else {
    const loop = () => { draw(); requestAnimationFrame(loop); };
    loop();
  }
}

// REPRESENT → REPT, then EDIFY → IFY joins REPT, forming REPTIFY (runs once on entry)
const wm = document.querySelector('.hero-wordmark');
const intro = wm?.querySelector('.wm-intro');

// MEDIA docks right after REPTIFY's own (unstretched) rendered width, then fills the
// remaining space to the right edge — runs regardless of reduced-motion, since the final
// SVG's layout needs to be correct even for users who skip the intro animation entirely.
if (wm) {
  document.fonts.ready.then(() => {
    const reptifyText = wm.querySelector('.wm-final-reptify');
    const mediaText = wm.querySelector('.wm-final-media');
    if (!reptifyText || !mediaText) return;
    const reptifyEnd = reptifyText.getComputedTextLength();
    const gap = 20; // viewBox units, ~one space-width at this scale
    const rightGap = 6; // right margin to match left space before R
    mediaText.setAttribute('x', reptifyEnd + gap);
    mediaText.setAttribute('textLength', Math.max(1000 - reptifyEnd - gap - rightGap, 10));
  });
}

if (intro && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // wait for Clash Display to finish loading — measuring letter widths against the
  // fallback font would lock max-width too narrow and clip the real glyphs later
  document.fonts.ready.then(runWordmarkIntro);
}
function runWordmarkIntro() {
  wm.classList.add('animating');
  const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'; // decelerate, no overshoot — one clean slide, no extra motion

  const edify = intro.querySelector('.wm-edify');
  const sq1 = [...intro.querySelectorAll('.squeeze-1')]; // R E S E N
  const sq2 = [...edify.querySelectorAll('.squeeze-2')]; // E D

  const stagger = (els, stepMs) => els.forEach((el, i) => {
    el.style.maxWidth = el.offsetWidth + 'px'; // preset so the later collapse has a value to transition from
    const d = `${i * stepMs}ms`;
    el.style.transitionDelay = d; // staggers the max-width collapse (layout reflow)
    el.style.animationDelay = d;  // staggers the bump-and-dissolve keyframe (visual)
  });
  stagger(sq1, 80);
  stagger(sq2, 100);

  // dissolves a group of letters by writing max-width and the bump animation directly
  // (inline style change, not a CSS class toggle — animates through the .transition rule)
  const dissolve = (els) => els.forEach((el) => {
    el.style.animationName = 'letter-bump';
    el.style.animationDuration = '0.4s';
    el.style.animationTimingFunction = 'cubic-bezier(0.4, 0, 0.2, 1)';
    el.style.animationFillMode = 'forwards';
    el.style.maxWidth = '0px'; // el.style.animationDelay / transitionDelay already staggered above
  });

  // measure the live gap against the final SVG's actually-rendered glyphs, at rest
  // (translate:none), so the correction is exact regardless of how this browser renders
  // the webfont — a hardcoded offset would only be right in the browser it was tuned in
  intro.style.transform = 'none';
  const introRect = intro.children[0].getBoundingClientRect(); // "REP", first letter group
  const svgRect = wm.querySelector('.wm-final-reptify').getBoundingClientRect();
  const dx = svgRect.left - introRect.left;
  const dy = svgRect.bottom - introRect.bottom;
  const home = (x) => `translate(${x + dx}px, ${dy}px)`; // every intro.style.transform goes through this

  // both words start hidden off to the side, no transition yet
  intro.style.transform = home(-(intro.scrollWidth + 80));
  intro.classList.add('play');
  edify.style.transform = `translateX(${-edify.offsetWidth}px)`; // tucked behind REPT

  setTimeout(() => { // REPRESENT slides in fast
    intro.style.transition = `transform 0.5s ${EASE_OUT}`;
    intro.style.transform = home(0);
  }, 250);

  setTimeout(() => { // R E S E N dissolve quickly
    dissolve(sq1);
  }, 820);

  setTimeout(() => { // EDIFY slides in from behind REPT
    edify.classList.add('reveal');
    edify.style.transition = `transform 0.5s ${EASE_OUT}`;
    edify.style.transform = 'translateX(0)';
  }, 1650);

  setTimeout(() => { // E D dissolve — I F Y reflow left to dock, forming REPTIFY
    dissolve(sq2);
  }, 2250);

  setTimeout(() => { // REPTIFY has been settled and swapped for ~380ms — now MEDIA fades in
    wm.classList.add('media-revealed');
  }, 3200);

  setTimeout(() => { // crossfade to full REPTIFY MEDIA wordmark (cleanup)
    wm.classList.remove('animating');
    wm.classList.add('done');
  }, 2820);

  setTimeout(() => { // descend to bottom after animation completes
    wm.classList.add('descended');
  }, 3700);

  setTimeout(() => { // once wordmark reaches bottom: show logo and start button
    document.getElementById('nav')?.classList.add('logo-revealed');
  }, 4100);

  setTimeout(() => { // brief pause then reveal hero content and menu smoothly
    document.querySelector('.hero')?.classList.add('bull-revealed');
    document.querySelector('.hero')?.classList.add('title-revealed');
    document.querySelector('.hero')?.classList.add('content-revealed');
    document.getElementById('nav')?.classList.add('menu-revealed');
  }, 4300);

  setTimeout(() => { // video fades in smoothly
    document.querySelector('.hero')?.classList.add('video-revealed');
  }, 4800);

  setTimeout(() => { // particles fade in last for premium touch
    document.querySelector('.hero')?.classList.add('flow-revealed');
  }, 5200);
}

// Nav background after scroll + hide particles on scroll
const nav = document.getElementById('nav');
const heroFlow = document.querySelector('.hero-flow');
addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', scrollY > 40);
  if (heroFlow) heroFlow.style.opacity = scrollY > 100 ? '0' : '';
}, { passive: true });

// Footer clock + year
const clock = document.getElementById('clock');
const tick = () => {
  clock.textContent = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) +
    ' — ' + Intl.DateTimeFormat().resolvedOptions().timeZone;
};
if (clock) { tick(); setInterval(tick, 30000); }
const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();
