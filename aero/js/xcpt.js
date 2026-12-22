// Scroll-controlled CpT sweep. The simulation is a half car, so each slice is
// stored once and drawn twice, mirrored about the centerline.
(() => {
  const root = document.querySelector('.xcpt');
  if (!root) return;
  const N = 164, W = 680, H = 808;
  const $ = s => root.querySelector(s);
  const canvas = $('canvas'), ctx = canvas.getContext('2d'), range = $('input'), name = $('.xc-name'), note = $('.xc-note');
  const stops = [...root.querySelectorAll('.xc-stops button')];
  const from = stops.map(b => +b.dataset.from);
  const pinned = () => getComputedStyle($('.xc-stage')).position === 'sticky';
  const frames = new Array(N);
  const ok = i => frames[i] && frames[i].complete && frames[i].naturalWidth;
  let cur = -1, drawn = -1, active = -1, queued = false;

  function draw() {
    queued = false;
    let k = -1;
    for (let d = 0; d < N && k < 0; d++) k = ok(cur - d) ? cur - d : ok(cur + d) ? cur + d : -1;
    if (k < 0 || k === drawn) return;
    drawn = k;
    ctx.drawImage(frames[k], W, 0);
    ctx.setTransform(-1, 0, 0, 1, W, 0);
    ctx.drawImage(frames[k], 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    root.classList.add('live');
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  function set(i) {
    i = Math.max(0, Math.min(N - 1, Math.round(i)));
    if (i === cur) return;
    cur = i;
    range.value = i;
    let s = 0;
    from.forEach((f, n) => { if (i >= f) s = n; });
    if (s !== active) {
      active = s;
      stops.forEach((b, n) => b.setAttribute('aria-pressed', n === s));
      name.textContent = stops[s].textContent;
      note.textContent = stops[s].dataset.note;
    }
    range.setAttribute('aria-valuetext', stops[s].textContent + ', slice ' + (i + 1) + ' of ' + N);
    queue();
  }

  // Page scroll is the single source of truth while the stage is pinned
  const span = () => {
    const stage = $('.xc-stage'), top = parseFloat(getComputedStyle(stage).top) || 0;
    return { start: root.getBoundingClientRect().top + scrollY - top, len: root.offsetHeight - stage.offsetHeight };
  };
  const onScroll = () => {
    if (!pinned()) return;
    const s = span();
    set((scrollY - s.start) / s.len * (N - 1));
  };
  function go(i, smooth) {
    if (!pinned()) return set(i);
    const s = span(), y = s.start + i / (N - 1) * s.len, l = window.__lenis;
    if (l) l.scrollTo(y, smooth ? { duration: 1.2 } : { immediate: true });
    else scrollTo(0, y);
  }
  range.addEventListener('input', () => go(+range.value, false));
  stops.forEach(b => b.addEventListener('click', () => go(+b.dataset.at, true)));
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);

  // Load when the reader gets near: a coarse pass first, then fill in between
  const load = () => {
    const order = [];
    [16, 8, 4, 2, 1].forEach(step => { for (let i = 0; i < N; i += step) if (!order.includes(i)) order.push(i); });
    let n = 0;
    const next = () => {
      if (n >= N) return;
      const i = order[n++], im = new Image();
      im.onload = () => { if (Math.abs(i - cur) <= Math.abs(drawn - cur) || drawn < 0) queue(); next(); };
      im.onerror = next;
      im.src = 'img/xcpt/' + String(i).padStart(3, '0') + '.webp';
      frames[i] = im;
    };
    for (let c = 0; c < 8; c++) next();
  };
  const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: '1500px 0px' });
  io.observe(root);
  set(+range.value);
  onScroll();
})();
