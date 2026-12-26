(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const hero = $('.hero');

  /* 1. Animasi pembuka */
  const intro = $('#intro'), video = $('#introVideo'), bar = $('#introBar');
  let done = false, watchdog;
  function finishIntro() {
    if (done) return;
    done = true;
    clearTimeout(watchdog);
    intro.classList.add('leave');
    document.body.classList.remove('locked');
    setTimeout(() => hero.classList.add('ready'), 250);
    setTimeout(() => { video.pause(); intro.remove(); }, 1100);
  }
  if (reduce) { intro.remove(); hero.classList.add('ready'); }
  else {
    document.body.classList.add('locked');
    // warna latar mengikuti adegan video agar menyatu di layar ponsel
    const scenes = [[0, '#f2ebe0'], [3.05, '#20140f'], [7.1, '#f2ebe0'], [10.4, '#e5c496'], [14, '#f2ebe0']];
    const tick = () => {
      if (done) return;
      const t = video.currentTime;
      intro.style.backgroundColor = scenes.filter(s => t >= s[0]).pop()[1];
      bar.style.transform = `scaleX(${t / (video.duration || 18)})`;
      requestAnimationFrame(tick);
    };
    tick();
    video.addEventListener('ended', finishIntro);
    video.addEventListener('error', finishIntro);
    $('#skip').addEventListener('click', finishIntro);
    // jika pemutaran otomatis diblokir atau jaringan lambat, langsung ke beranda
    video.play().catch(finishIntro);
    watchdog = setTimeout(() => { if (video.currentTime < .2) finishIntro(); }, 7000);
  }

  /* 2. Transisi sapuan saat berpindah halaman */
  const curtain = $('#curtain'), menu = $('#menu'), burger = $('#burger'), nav = $('#nav');
  const closeMenu = () => { menu.classList.remove('open'); burger.setAttribute('aria-expanded', false); };
  burger.addEventListener('click', () => burger.setAttribute('aria-expanded', menu.classList.toggle('open')));
  addEventListener('keydown', e => e.key === 'Escape' && closeMenu());
  let busy = false;
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const target = $(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    closeMenu();
    const go = () => {
      // bagian "sticky" tidak dapat diukur langsung
      const y = target.id === 'beranda' ? 0 : target.getBoundingClientRect().top + scrollY;
      scrollTo(0, y);
      history.replaceState(null, '', '#' + target.id);
    };
    if (reduce) return go();
    if (busy) return;
    busy = true;
    curtain.className = 'curtain in';
    setTimeout(() => { go(); curtain.className = 'curtain out'; }, 750);
    setTimeout(() => { curtain.className = 'curtain'; busy = false; }, 1550);
  }));

  /* Kata demi kata pada pengantar */
  const st = $('#statement');
  st.innerHTML = st.textContent.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(' ');
  const words = $$('span', st);

  /* 3. Animasi box berdasarkan guliran */
  const unbox = $('#box'), stage = $('#stage'), boxEl = $('#boxEl'), items = $$('#items li');
  // [engsel x1,y1,x2,y2], [ujung saat tertutup], [ujung saat terbuka]
  const flaps = [
    ['.flap-back', [80,80,260,80], [240,95,60,95], [282,38,102,38]],
    ['.flap-left', [40,110,80,80], [130,80,90,110], [42,62,2,92]],
    ['.flap-right', [220,110,260,80], [210,80,170,110], [304,100,264,130]],
    ['.flap-front', [40,110,220,110], [240,95,60,95], [202,152,22,152]],
  ].map(([s, ...f]) => [$(s), ...f]);
  const tape = $('.tape'), hint = $('#unboxHint');
  const back$ = x => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2); // efek memantul
  function drawBox(p) {
    const w = stage.clientWidth, h = stage.clientHeight;
    const rx = Math.min(w * (w <= 900 ? .34 : .39), 540);
    const centerY = h * (w <= 900 ? .64 : .66);
    const ry = Math.min(centerY - (w <= 900 ? 260 : 270), h * .36);
    const shake = p > .06 && p < .18 ? Math.sin(p * 320) * 5 : 0;
    boxEl.style.transform = `rotate(${shake}deg) scale(${.8 + .2 * clamp(p / .1)})`;
    const open = clamp((p - .16) / .12);
    flaps.forEach(([el, hinge, shut, wide]) => {
      const tip = shut.map((v, i) => v + (wide[i] - v) * open - (i % 2 ? Math.sin(open * Math.PI) * 45 : 0));
      el.setAttribute('points', [...hinge, ...tip].join(' '));
    });
    tape.style.opacity = 1 - clamp(open * 3);
    items.forEach((li, i) => {
      const t = clamp((p - .24 - i * .055) / .24);
      const e = t ? back$(t) : 0;
      const d = li.dataset;
      const x = d.x * rx * e;
      const y = d.y * (d.y < 0 ? ry : h * .22) * e - (d.y < 0 ? 0 : Math.sin(t * Math.PI) * h * .12);
      li.style.transform = `translate(${x}px,${y}px) rotate(${d.r * e}deg) scale(${.35 + .65 * t})`;
      li.style.opacity = clamp(t * 5);
      li.style.zIndex = t > .45 ? 4 : 2;
      li.lastElementChild.style.opacity = t > .9 ? 1 : 0;
    });
    hint.textContent = p > .85 ? 'Kopi, makanan, dan dessert dalam satu kemasan.' : 'Gulir ke bawah untuk membuka box.';
  }

  /* Guliran */
  const marquee = $('#marquee');
  let last = 0, offset = 0, speed = 0, prevT = 0;
  function onScroll() {
    const y = scrollY, vh = innerHeight;
    nav.classList.toggle('hide', y > last && y > 300 && !menu.classList.contains('open'));
    speed += Math.min(Math.abs(y - last), 60) * .12;
    last = y;
    const r = st.getBoundingClientRect();
    const n = reduce ? words.length : clamp((vh * .85 - r.top) / (r.height + vh * .3)) * words.length;
    words.forEach((w, i) => w.classList.toggle('on', i < n));
    const u = unbox.getBoundingClientRect();
    drawBox(reduce ? 1 : clamp(-u.top / (u.height - stage.clientHeight)));
    if (!reduce && innerWidth > 900) {
      const k = clamp(y / vh);
      $('.hero-copy').style.transform = `translateY(${k * -60}px)`;
      $('.hero-art').style.scale = 1 - k * .18;
    }
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  if (!reduce) requestAnimationFrame(function run(t) {
    const dt = Math.min(t - prevT, 50); prevT = t;
    const half = marquee.firstElementChild.offsetWidth;
    offset = (offset + dt * .05 + speed) % (half || 1);
    speed *= .9;
    marquee.style.transform = `translateX(${-offset}px)`;
    requestAnimationFrame(run);
  });

  /* 4. Interaksi kursor */
  if (fine && !reduce) {
    const cursor = $('#cursor'), preview = $('#preview'), use = $('use', preview);
    let mx = 0, my = 0, cx = 0, cy = 0, px = 0, py = 0;
    addEventListener('pointermove', e => {
      mx = e.clientX; my = e.clientY; cursor.style.opacity = 1;
      $$('#heroArt [data-depth]').forEach(el => {
        const d = el.dataset.depth;
        el.style.translate = `${(mx / innerWidth - .5) * d}px ${(my / innerHeight - .5) * d}px`;
      });
    });
    (function follow() {
      cx += (mx - cx) * .25; cy += (my - cy) * .25; px += (mx - px) * .12; py += (my - py) * .12;
      cursor.style.transform = `translate(${cx}px,${cy}px)`;
      preview.style.transform = `translate(${px + 40}px,${py}px) rotate(${clamp((mx - px) / 12, -14, 14)}deg)`;
      requestAnimationFrame(follow);
    })();
    $$('a,button').forEach(el => {
      el.addEventListener('pointerenter', () => cursor.classList.add('big'));
      el.addEventListener('pointerleave', () => cursor.classList.remove('big'));
    });
    $$('.rows li').forEach(li => {
      li.addEventListener('pointerenter', () => { use.setAttribute('href', '#' + li.dataset.preview); preview.classList.add('show'); });
      li.addEventListener('pointerleave', () => preview.classList.remove('show'));
    });
    addEventListener('scroll', () => { if (!$('.rows li:hover')) preview.classList.remove('show'); }, { passive: true });
    $$('.magnetic').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.translate = `${(e.clientX - r.left - r.width / 2) * .25}px ${(e.clientY - r.top - r.height / 2) * .35}px`;
      });
      b.addEventListener('pointerleave', () => b.style.translate = '');
    });
  }
})();
