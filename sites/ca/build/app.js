(() => {
  'use strict';
  const root = document.documentElement;
  root.classList.add('js');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---- header colours follow the section under it; story steps follow the scroll ---- */
  const bar = $('#bar'), secs = $$('[data-head]'), word = $('.hero-word');
  const story = $('#how'), fill = $('#st-fill'), num = $('#st-num'), dots = $$('.track li');
  const stage = $('.stage'), touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  let tops = [], sTop = 0, sLen = 1, step = 0, vh = innerHeight, vw = innerWidth;

  function measure() {
    vh = innerHeight; vw = innerWidth;
    const pin = vh >= 540;   /* short screens read the story as a plain list */
    root.classList.toggle('pin', pin);
    tops = secs.map(s => [s.getBoundingClientRect().top + scrollY, s.dataset.head]);
    sTop = story.getBoundingClientRect().top + scrollY;
    sLen = Math.max(1, story.offsetHeight - (pin ? stage.offsetHeight : vh));   /* the pinned stage keeps one height while a phone's address bar slides, so the steps do not jitter */
  }
  function frame() {
    ticking = false;
    const y = scrollY;
    let theme = 'light';
    for (const [t, h] of tops) { if (y + 36 >= t) theme = h; else break; }
    if (bar.dataset.theme !== theme) bar.dataset.theme = theme;
    bar.classList.toggle('scrolled', y > 24);
    if (!still && !touch && y < vh) word.style.setProperty('--py', (y * .22).toFixed(1) + 'px');

    const p = Math.min(1, Math.max(0, (y - sTop) / sLen));
    const s = Math.min(4, 1 + Math.floor(p * 4));
    fill.style.transform = 'scaleX(' + Math.min(1, p * 4 / 3).toFixed(4) + ')';
    if (s !== step) {
      step = s;
      story.dataset.step = s;
      num.textContent = '0' + s;
      dots.forEach((d, i) => d.classList.toggle('on', i < s));
    }
  }
  let ticking = false;
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', onScroll, { passive: true });
  /* on phones the address bar hiding fires resize all the time: only re-measure when the size really changed */
  addEventListener('resize', () => { if (innerWidth !== vw || Math.abs(innerHeight - vh) > 120) measure(); onScroll(); });
  addEventListener('orientationchange', () => setTimeout(() => { measure(); onScroll(); }, 300));
  /* the dots of the story are shortcuts to each step */
  dots.forEach((d, i) => d.addEventListener('click', () => scrollTo({ top: sTop + sLen * (i + .45) / 4, behavior: still ? 'auto' : 'smooth' })));
  addEventListener('load', () => { measure(); onScroll(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); onScroll(); });
  measure(); frame();

  /* ---- things fade up once when they enter the screen ---- */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
    $$('.rv').forEach(el => io.observe(el));
  } else $$('.rv').forEach(el => el.classList.add('in'));

  /* ---- hero: the film plays in the phone, and the pieces around it follow the film's timeline ---- */
  const art = $('#hero-art'), typed = $('#typed'), vid = $('#hero-vid');
  const SAY = 'We sell healthy dog treats', ASK = 'About your business';
  if (!still && art && vid) {
    const watch = 'IntersectionObserver' in window;
    let heroOn = !watch, raf = 0;
    const sync = () => {
      const t = vid.currentTime;
      const n = t < 3.95 ? 0 : Math.min(SAY.length, Math.ceil((t - 3.95) / 1.1 * SAY.length));
      const txt = n ? SAY.slice(0, n) : ASK;
      if (typed.textContent !== txt) { typed.textContent = txt; typed.classList.toggle('ph', !n); }
      art.classList.toggle('think', t > 6.8 && t < 9.6);
      art.classList.toggle('live', t > 13.8 && t < 19.3);
      art.classList.toggle('c1', t > 14.55 && t < 19.3);
      art.classList.toggle('c2', t > 15.35 && t < 19.3);
      raf = (heroOn && !vid.paused) ? requestAnimationFrame(sync) : 0;
    };
    let filmLoaded = false;
    const go = () => {
      if (heroOn && !document.hidden) {
        if (!filmLoaded) {
          const src = vid.dataset.src;
          if (src) { vid.src = src; filmLoaded = true; vid.load(); }
        }
        vid.play().then(() => { if (!raf) raf = requestAnimationFrame(sync); }).catch(() => {});
      } else vid.pause();
    };
    if (watch) new IntersectionObserver(es => { heroOn = es[es.length - 1].isIntersecting; go(); }).observe(vid);
    document.addEventListener('visibilitychange', go);
    go();
  }

  /* ---- control panel demo: drag the daily limit, switch the ad on and off ---- */
  const panel = $('#panel');
  if (panel) {
    const range = $('#limit'), out = $('#lim-out'), wk = $('#lim-wk'), sw = $('#p-sw'), btn = $('#p-btn'), state = $('#p-state');
    const fmt = n => '$' + Math.round(n).toLocaleString('en-CA');
    let shown = +range.value, tw = 0, touched = false;
    const paint = v => {
      range.style.setProperty('--p', ((v - range.min) / (range.max - range.min) * 100).toFixed(2) + '%');
      wk.textContent = fmt(v * 7);
      cancelAnimationFrame(tw);
      const from = shown, t0 = performance.now();
      if (still) { shown = v; out.textContent = fmt(v); return; }
      (function step(now) { const k = Math.min(1, (now - t0) / 220); shown = from + (v - from) * (1 - Math.pow(1 - k, 3)); out.textContent = fmt(shown); if (k < 1) tw = requestAnimationFrame(step); else { shown = v; out.textContent = fmt(v); } })(t0);
      out.classList.remove('bump'); void out.offsetWidth; out.classList.add('bump');
    };
    const set = v => { range.value = v; paint(+range.value); };
    range.addEventListener('input', () => { touched = true; paint(+range.value); });
    $('#lim-dn').addEventListener('click', () => { touched = true; set(+range.value - 5); });
    $('#lim-up').addEventListener('click', () => { touched = true; set(+range.value + 5); });
    const live = on => { panel.classList.toggle('on', on); sw.setAttribute('aria-checked', on); state.textContent = on ? 'Live' : 'Paused'; btn.textContent = on ? 'Pause this ad' : 'Approve and go live'; };
    sw.addEventListener('click', () => { touched = true; live(!panel.classList.contains('on')); });
    btn.addEventListener('click', () => { touched = true; live(!panel.classList.contains('on')); });
    paint(+range.value);
    /* a short hint the first time the panel is seen: the limit moves up and back, then the ad goes live */
    if (!still && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; io.disconnect();
        const seq = [[700, 30], [1250, 45], [1900, 20]];
        seq.forEach(([ms, v]) => setTimeout(() => { if (!touched) set(v); }, ms));
        setTimeout(() => { if (!touched) live(true); }, 2600);
      }, { threshold: .6 });
      io.observe(panel);
    }
  }

  /* ---- example ads: an endless moving row on desktop, a row you swipe on phones. A tile plays only while it is on screen. ---- */
  const rail = $('#rail'), trackEl = $('.rail-track');
  let resumeTiles = () => {};
  if (rail && trackEl && !still) {
    const swipe = touch || innerWidth <= 700;
    if (!swipe) {
      $$('.tile', trackEl).forEach(t => { const c = t.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.inert = true; trackEl.appendChild(c); });
      rail.classList.add('go');
    }
    if ('IntersectionObserver' in window) {
      const playing = [];
      resumeTiles = () => playing.forEach(t => { const v = t.querySelector('video'); if (v) v.play().catch(() => {}); });
      const stop = t => { const v = t.querySelector('video'); if (v) v.pause(); const k = playing.indexOf(t); if (k > -1) playing.splice(k, 1); };
      const io = new IntersectionObserver(es => es.forEach(e => {
        const t = e.target; let v = t.querySelector('video');
        if (!e.isIntersecting) { stop(t); return; }
        if (!v) {
          v = document.createElement('video');
          v.muted = true; v.loop = true; v.playsInline = true;
          v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto';
          v.addEventListener('playing', () => t.classList.add('live'), { once: true });
          v.src = t.dataset.v; (t.querySelector('button') || t).insertBefore(v, t.querySelector('.play'));
        }
        v.play().catch(() => {});
        playing.push(t);
        while (swipe && playing.length > 2) stop(playing[0]);   /* phones decode at most two clips at once */
      }), swipe ? { root: rail, threshold: .4 } : { rootMargin: '0px 60px' });
      const tiles = $$('.tile', trackEl);
      if (swipe) {   /* only start once the row itself is on screen */
        new IntersectionObserver(es => { if (es[0].isIntersecting) tiles.forEach(t => io.observe(t)); else { tiles.forEach(t => { io.unobserve(t); stop(t); }); } }, { threshold: .15 }).observe(rail);
      } else tiles.forEach(t => io.observe(t));
    }
  }

  /* ---- example ads open in a small player with sound; the page behind stays visible ---- */
  const viewer = $('#viewer'), vv = $('#v-video'), vx = $('#v-x');
  if (viewer && vv && trackEl) {
    let from = null, cleanup = 0;
    const background = $$('body > header, body > main, body > footer, body > nav').filter(el => el !== viewer);
    const setBackground = inert => background.forEach(el => { el.inert = inert; });
    const openAd = (id, el) => {
      clearTimeout(cleanup);
      from = el;
      vv.poster = 'assets/ads/' + id + '.webp';
      vv.src = 'assets/ads/' + id + '-full.mp4';
      viewer.hidden = false; void viewer.offsetWidth; viewer.classList.add('open');
      setBackground(true);
      if (rail) rail.classList.add('hold');
      $$('.tile video').forEach(v => v.pause());
      const hv = $('#hero-vid'); if (hv) hv.pause();
      vv.muted = false; vv.play().catch(() => {});
      vx.focus();
    };
    const closeAd = () => {
      if (!viewer.classList.contains('open')) return;
      viewer.classList.remove('open'); vv.pause();
      cleanup = setTimeout(() => { viewer.hidden = true; vv.removeAttribute('src'); vv.load(); }, 320);
      setBackground(false);
      if (rail) rail.classList.remove('hold');
      resumeTiles();
      if (from) from.focus({ preventScroll: true });
    };
    const vp = $('#v-play'), vs = $('#v-snd');
    const sync = () => {
      vp.setAttribute('aria-label', vv.paused ? 'Play' : 'Pause'); vp.dataset.s = vv.paused ? 'play' : 'pause';
      vs.setAttribute('aria-label', vv.muted ? 'Unmute' : 'Mute'); vs.dataset.s = vv.muted ? 'off' : 'on';
    };
    ['play', 'pause', 'volumechange'].forEach(t => vv.addEventListener(t, sync));
    vp.addEventListener('click', () => { if (vv.paused) vv.play().catch(() => {}); else vv.pause(); });
    vs.addEventListener('click', () => { vv.muted = !vv.muted; });
    vv.addEventListener('click', () => vp.click());
    sync();
    trackEl.addEventListener('click', e => { const b = e.target.closest('.tile button'); if (b) openAd(b.dataset.id, b); });
    viewer.addEventListener('click', e => { if (e.target === viewer) closeAd(); });
    vx.addEventListener('click', closeAd);
    viewer.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); closeAd(); return; }
    if (e.key !== 'Tab') return;
    const focusable = $$('button, video, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', viewer)
      .filter(el => !el.disabled && !el.hidden);
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }, true);
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && viewer.classList.contains('open')) {
        e.preventDefault();
        e.stopPropagation();
        closeAd();
      }
    }, true);
  }

  /* ---- phone menu ---- */
  const mBtn = $('#menu-btn'), menu = $('#menu'), shade = $('#menu-shade');
  if (mBtn && menu) {
    const setMenu = on => {
      if (on) { menu.hidden = false; shade.hidden = false; void menu.offsetWidth; }
      menu.classList.toggle('open', on); shade.classList.toggle('open', on); bar.classList.toggle('menu-open', on);
      mBtn.setAttribute('aria-expanded', on);
      if (!on) setTimeout(() => { if (!menu.classList.contains('open')) { menu.hidden = true; shade.hidden = true; } }, 520);
    };
    mBtn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
    shade.addEventListener('click', () => setMenu(false));
    menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); mBtn.focus(); } });
    addEventListener('resize', () => { if (innerWidth > 900 && menu.classList.contains('open')) setMenu(false); });
  }

  /* ---- phone bottom action: shown after the first screen, hidden where the page already offers the same button ---- */
  const dock = $('#dock');
  if (dock) dock.inert = true;
  if (dock && 'IntersectionObserver' in window) {
    const seen = new Set();
    const io = new IntersectionObserver(es => {
      es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
      const show = seen.size === 0 && scrollY > 200;
      dock.classList.toggle('show', show);
      dock.inert = !show;
    }, { threshold: 0 });
    [$('.linkbar'), story, $('.cta'), $('.pricing'), $('.foot')].forEach(el => el && io.observe(el));   /* the story and pricing need the whole screen, so the button steps aside there too */
  }
})();

/* in-page links scroll smoothly from here, not from CSS: a CSS-smoothed jump leaves every other scroll (and any test that scrolls an element into view) mid-animation */
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  const id = a && a.getAttribute('href').slice(1);
  const t = id && id !== 'main' && document.getElementById(id);
  if (!t) return;
  e.preventDefault();
  t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  history.pushState(null, '', '#' + id);
  if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
  t.focus({ preventScroll: true });
});
