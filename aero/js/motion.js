/* Motion layer: Lenis smooth scroll + GSAP ScrollTrigger reveals.
   Principles: motion shows hierarchy, never decorates; everything is readable without JS;
   prefers-reduced-motion gets no movement at all. */
(() => {
  const d = document, H = d.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header = d.querySelector('header');

  // Compact menu for phones
  const nav = d.querySelector('nav');
  if (nav) {
    const btn = d.createElement('button');
    btn.className = 'nav-btn'; btn.type = 'button'; btn.textContent = 'Menu';
    btn.setAttribute('aria-expanded', 'false');
    const setOpen = o => { nav.classList.toggle('open', o); btn.setAttribute('aria-expanded', String(o)); btn.textContent = o ? 'Close' : 'Menu'; };
    btn.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
    nav.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
    nav.appendChild(btn);
  }

  const bar = d.createElement('div');
  bar.className = 'progress';
  bar.setAttribute('aria-hidden', 'true');
  d.body.appendChild(bar);

  // Nav: highlight the section in view (works with or without motion)
  const navLinks = [...d.querySelectorAll('nav a[href^="#"]')].filter(a => a.hash.length > 1 && a.hash !== '#top');
  const targets = navLinks.map(a => d.querySelector(a.hash)).filter(Boolean);
  const setActive = () => {
    let cur = null;
    targets.forEach(t => { if (t.getBoundingClientRect().top < innerHeight * 0.4) cur = t; });
    navLinks.forEach(a => a.classList.toggle('on', !!cur && a.hash === '#' + cur.id));
  };
  addEventListener('scroll', setActive, { passive: true }); setActive();

  if (reduced || !window.gsap || !window.ScrollTrigger || !window.Lenis) {
    H.classList.remove('m');
    const upd = () => { const m = H.scrollHeight - innerHeight; bar.style.transform = `scaleX(${m > 0 ? scrollY / m : 0})`; };
    addEventListener('scroll', upd, { passive: true }); upd();
    return;
  }
  window.__motionOK = true;
  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);

  // Smooth scroll, driven by GSAP's ticker so ScrollTrigger stays in sync
  const lenis = new Lenis({ lerp: 0.1, anchors: { offset: -60 } });
  window.__lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  d.querySelectorAll('.seq ol, .scroll').forEach(el => el.setAttribute('data-lenis-prevent-horizontal', ''));

  // Header gets out of the way when reading down, returns on scroll up
  lenis.on('scroll', ({ direction, scroll }) => header && header.classList.toggle('hide', direction === 1 && scroll > 480));
  gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

  const ease = 'expo.out';

  // Hero: name rises out of a mask, then the supporting lines.
  // Wait for the webfont (at most 500 ms) so the letters are split once, in the right font.
  const startHero = () => {
    const lead = d.querySelector('.lead');
    const tl = gsap.timeline({ defaults: { ease } });
    if (lead) {
      const tn = [...lead.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
      let nm = null;
      if (tn) { nm = d.createElement('span'); nm.className = 'nm'; nm.textContent = tn.textContent.trim(); lead.replaceChild(nm, tn); }
      const sub = lead.querySelector('span:not(.nm)');
      if (nm && window.SplitText) {
        const split = SplitText.create(nm, { type: 'chars,lines', mask: 'lines', aria: 'auto' });
        tl.from(split.chars, { yPercent: 110, duration: 1.2, stagger: 0.022 }, 0.1);
      } else if (nm) tl.from(nm, { y: 40, autoAlpha: 0, duration: 1.1 }, 0.1);
      if (sub) tl.from(sub, { y: 16, autoAlpha: 0, duration: 1 }, 0.55);
    }
    const who = d.querySelector('.who');
    if (who) tl.from(who, { y: 14, autoAlpha: 0, duration: 1 }, 0.7);
    const heroFigs = d.querySelectorAll('.hero .figs > div');
    if (heroFigs.length) tl.from(heroFigs, { y: 24, autoAlpha: 0, duration: 1, stagger: 0.08 }, 0.85);
    H.classList.add('ready');
    ScrollTrigger.refresh();
  };
  const fontsReady = d.fonts && d.fonts.ready ? Promise.race([d.fonts.ready, new Promise(r => setTimeout(r, 500))]) : Promise.resolve();
  fontsReady.then(startHero);

  const cover = d.querySelector('.cover');
  if (cover) gsap.fromTo(cover, { '--py': '0px' }, { '--py': '90px', ease: 'none', scrollTrigger: { trigger: cover, start: 'top top', end: 'bottom top', scrub: true } });

  // Rules draw left to right as their headings arrive
  d.querySelectorAll('.sec-h, h3').forEach(h => {
    const cells = h.matches('.sec-h') ? [...h.children] : [h];
    gsap.fromTo(cells, { '--s': 0 }, { '--s': 1, duration: 1, ease, stagger: 0.1, scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
    gsap.from(cells, { y: 12, autoAlpha: 0, duration: 0.8, ease, stagger: 0.06, scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
  });

  // Content blocks rise in as they enter, in reading order
  const inHero = el => el.closest('.hero, .cover, header');
  const blocks = [...d.querySelectorAll([
    '.figs > div', '.k4 > div', '.seq li', '.promo', '.work > a', '.next', '.in > figure'
].join(','))].filter(el => !inHero(el));
  gsap.set(blocks, { autoAlpha: 0, y: 16 });
  ScrollTrigger.batch(blocks, {
    start: 'top 90%', once: true,
    onEnter: b => gsap.to(b, { autoAlpha: 1, y: 0, duration: 0.8, ease, stagger: 0.06, overwrite: true })
  });

  // Images fade in only once they have actually loaded (no empty box, then a pop).
  // Opacity and transform only, so the browser never repaints the image.
  d.querySelectorAll('figure img, .seq img, .work img').forEach(img => {
    if (inHero(img)) return;
    gsap.set(img, { opacity: 0, scale: 1.03 });
    const show = () => gsap.to(img, { opacity: 1, scale: 1, duration: 0.9, ease, overwrite: true });
    ScrollTrigger.create({
      trigger: img, start: 'top 95%', once: true,
      onEnter: () => {
        if (img.complete && img.naturalWidth) show();
        else { img.addEventListener('load', show, { once: true }); img.addEventListener('error', show, { once: true }); setTimeout(show, 2000); }
      }
    });
  });

  // Headline numbers count up to their value
  d.querySelectorAll('.figs strong, .k4 strong').forEach(s => {
    const label = s.textContent.replace(/\s+/g, ' ').trim();
    const walker = d.createTreeWalker(s, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(n => {
      const parts = n.textContent.split(/(\d+(?:\.\d+)?)/);
      if (parts.length < 2) return;
      const frag = d.createDocumentFragment();
      parts.forEach((p, i) => {
        if (i % 2) {
          const sp = d.createElement('span'); sp.className = 'cv'; sp.textContent = p;
          sp.dataset.v = p; sp.dataset.dp = (p.split('.')[1] || '').length;
          frag.appendChild(sp);
        } else if (p) frag.appendChild(d.createTextNode(p));
      });
      n.replaceWith(frag);
    });
    const nums = [...s.querySelectorAll('span[data-v]')];
    if (nums.length) {
      const sr = d.createElement('span'); sr.className = 'sr'; sr.textContent = label;
      [...s.childNodes].forEach(c => { if (c.nodeType === 1) c.setAttribute('aria-hidden', 'true'); });
      const wrap = d.createElement('span'); wrap.className = 'cvw'; wrap.setAttribute('aria-hidden', 'true');
      while (s.firstChild) wrap.appendChild(s.firstChild);
      s.append(sr, wrap);
    }
    nums.forEach(sp => {
      const v = parseFloat(sp.dataset.v), dp = +sp.dataset.dp, o = { x: 0 };
      sp.textContent = (0).toFixed(dp);
      gsap.to(o, {
        x: v, duration: 1.8, ease: 'power3.out', delay: inHero(s) ? 1 : 0,
        scrollTrigger: { trigger: s, start: 'top 92%', once: true },
        onUpdate: () => { sp.textContent = o.x.toFixed(dp); }
      });
    });
  });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
