/* =========================================================
   PULSO — interacciones y animaciones
   GSAP + ScrollTrigger + Lenis (smooth scroll)
   ========================================================= */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  // ?motion=1 fuerza las animaciones aunque el sistema tenga "reducir movimiento" activado
  const forceMotion = new URLSearchParams(location.search).get('motion') === '1';
  if (forceMotion) document.documentElement.classList.add('force-motion');
  const reduce = !forceMotion && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  /* ---------- Datos: disciplinas ---------- */
  const disciplines = [
    { n: '01', name: 'Fuerza', type: 'gym', desc: 'Técnica de levantamiento con progresión semanal. Sentadilla, peso muerto, press.', dur: '60 min', lvl: 'Todos los niveles' },
    { n: '02', name: 'Salsa & Bachata', type: 'dance', desc: 'Del paso básico a las vueltas en pareja. No necesitas venir acompañado/a.', dur: '75 min', lvl: 'Inicial / Intermedio' },
    { n: '03', name: 'Funcional', type: 'gym', desc: 'Circuitos con kettlebells, TRX y peso corporal para moverte mejor cada día.', dur: '50 min', lvl: 'Todos los niveles' },
    { n: '04', name: 'Urbano', type: 'dance', desc: 'Hip hop, dancehall y coreografías comerciales con mucha actitud.', dur: '60 min', lvl: 'Todos los niveles' },
    { n: '05', name: 'HIIT', type: 'gym', desc: 'Intervalos de alta intensidad. 45 minutos que valen por dos horas.', dur: '45 min', lvl: 'Intermedio' },
    { n: '06', name: 'Contemporáneo', type: 'dance', desc: 'Técnica, suelo e improvisación. Expresión pura a través del cuerpo.', dur: '75 min', lvl: 'Todos los niveles' },
    { n: '07', name: 'Movilidad', type: 'gym', desc: 'Flexibilidad, control articular y prevención de lesiones.', dur: '45 min', lvl: 'Todos los niveles' },
    { n: '08', name: 'Heels', type: 'dance', desc: 'Coreografía en tacos: confianza, línea y presencia escénica.', dur: '60 min', lvl: 'Intermedio' },
  ];

  /* ---------- Datos: horario (ejemplo) ---------- */
  const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const schedule = {
    0: [['06:30', 'Fuerza', 'gym', 'Coach A', 4], ['08:00', 'Funcional', 'gym', 'Coach D', 7], ['18:00', 'Salsa & Bachata', 'dance', 'Coach B', 3], ['19:30', 'HIIT', 'gym', 'Coach D', 2], ['20:30', 'Urbano', 'dance', 'Coach C', 6]],
    1: [['07:00', 'Movilidad', 'gym', 'Coach A', 8], ['12:30', 'HIIT express', 'gym', 'Coach D', 5], ['18:30', 'Contemporáneo', 'dance', 'Coach B', 4], ['19:30', 'Fuerza', 'gym', 'Coach A', 3], ['20:30', 'Heels', 'dance', 'Coach C', 1]],
    2: [['06:30', 'Fuerza', 'gym', 'Coach A', 5], ['08:00', 'Funcional', 'gym', 'Coach D', 6], ['18:00', 'Urbano', 'dance', 'Coach C', 2], ['19:30', 'Salsa & Bachata', 'dance', 'Coach B', 7], ['20:30', 'HIIT', 'gym', 'Coach D', 4]],
    3: [['07:00', 'Movilidad', 'gym', 'Coach A', 9], ['12:30', 'Funcional', 'gym', 'Coach D', 3], ['18:30', 'Heels', 'dance', 'Coach C', 2], ['19:30', 'Fuerza', 'gym', 'Coach A', 5], ['20:30', 'Contemporáneo', 'dance', 'Coach B', 6]],
    4: [['06:30', 'HIIT', 'gym', 'Coach D', 3], ['08:00', 'Fuerza', 'gym', 'Coach A', 4], ['18:00', 'Salsa & Bachata', 'dance', 'Coach B', 1], ['19:30', 'Urbano', 'dance', 'Coach C', 5], ['20:30', 'Social de salsa', 'dance', 'Todo el equipo', 12]],
    5: [['08:30', 'Funcional en grupo', 'gym', 'Coach D', 6], ['10:00', 'Urbano familiar', 'dance', 'Coach C', 4], ['11:30', 'Taller coreográfico', 'dance', 'Coach B', 8], ['12:30', 'Fuerza open', 'gym', 'Coach A', 10]],
  };

  /* ---------- Render disciplinas ---------- */
  const track = $('#discTrack');
  track.innerHTML = disciplines.map(d => `
    <article class="dcard" data-hover data-cursor="${d.type === 'gym' ? 'Entrena' : 'Baila'}">
      <div class="ph" data-label="${d.name} · 800×1100"></div>
      <div class="dcard__top">
        <span class="dcard__type ${d.type === 'dance' ? 'dcard__type--dance' : ''}">${d.type === 'gym' ? 'Gym' : 'Danza'}</span>
        <span class="dcard__n">${d.n}</span>
      </div>
      <div class="dcard__body">
        <h3>${d.name}</h3>
        <p>${d.desc}</p>
        <div class="dcard__meta"><span>⏱ ${d.dur}</span><span>${d.lvl}</span></div>
      </div>
    </article>`).join('');

  /* ---------- Horario ---------- */
  const daysEl = $('#days'), slotsEl = $('#slots');
  let curDay = Math.min(Math.max(new Date().getDay() - 1, 0), 5);
  let curFilter = 'all';
  daysEl.innerHTML = DAYS.map((d, i) => `<button class="day" role="tab" data-day="${i}" data-hover><b>${d}</b><span>${['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][i]}</span></button>`).join('');
  const renderSlots = (animate = true) => {
    $$('.day', daysEl).forEach(b => { const on = +b.dataset.day === curDay; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on); });
    const rows = schedule[curDay].filter(r => curFilter === 'all' || r[2] === curFilter);
    slotsEl.innerHTML = rows.length ? rows.map(([t, name, type, coach, spots]) => `
      <div class="slot">
        <span class="slot__time">${t}</span>
        <span class="slot__name">${name}<small>${coach}</small></span>
        <span class="slot__tag ${type === 'dance' ? 'slot__tag--dance' : ''}">${type === 'gym' ? 'Gym' : 'Danza'}</span>
        <span class="slot__spots"><b>${spots}</b> cupos</span>
      </div>`).join('') : '<p class="slots__empty">No hay clases de este tipo este día.</p>';
    if (hasGSAP && animate && !reduce) gsap.from($$('.slot', slotsEl), { y: 24, opacity: 0, duration: .6, stagger: .06, ease: 'power3.out' });
  };
  daysEl.addEventListener('click', e => { const b = e.target.closest('.day'); if (!b) return; curDay = +b.dataset.day; renderSlots(); });
  $$('.filter__btn').forEach(b => b.addEventListener('click', () => {
    $$('.filter__btn').forEach(x => x.classList.toggle('is-active', x === b));
    curFilter = b.dataset.filter; renderSlots();
  }));
  renderSlots(false);

  /* ---------- Menú móvil ---------- */
  const burger = $('#burger'), menu = $('#menu');
  const toggleMenu = (open) => {
    burger.setAttribute('aria-expanded', open); menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', !open);
  };
  burger.addEventListener('click', () => toggleMenu(burger.getAttribute('aria-expanded') !== 'true'));
  $$('a', menu).forEach(a => a.addEventListener('click', () => toggleMenu(false)));

  /* ---------- Formulario (demo) ---------- */
  $('#form').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.currentTarget; let ok = true;
    ['f-name', 'f-phone'].forEach(id => {
      const el = $('#' + id), bad = !el.value.trim();
      el.parentElement.classList.toggle('is-error', bad); if (bad) ok = false;
    });
    const msg = $('#formOk');
    if (!ok) { msg.textContent = 'Completa tu nombre y teléfono, por favor.'; return; }
    msg.textContent = `¡Gracias, ${$('#f-name').value.trim().split(' ')[0]}! Te escribiremos por WhatsApp para agendar tu clase gratis.`;
    f.reset();
  });

  /* ---------- Testimonios ---------- */
  const quotes = $$('.tst__q'); let tIdx = 0, tTimer;
  $('#tstTotal').textContent = String(quotes.length).padStart(2, '0');
  const showQuote = (i) => {
    const prev = quotes[tIdx]; tIdx = (i + quotes.length) % quotes.length; const next = quotes[tIdx];
    $('#tstNow').textContent = String(tIdx + 1).padStart(2, '0');
    if (hasGSAP && !reduce) {
      gsap.to(prev, { opacity: 0, y: -30, duration: .5, ease: 'power2.in', onComplete: () => prev.classList.remove('is-active') });
      next.classList.add('is-active');
      gsap.fromTo(next.querySelector('p'), { opacity: 0, y: 50, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)', duration: 1, delay: .35, ease: 'expo.out' });
      gsap.fromTo(next, { opacity: 1, y: 0 }, { opacity: 1, y: 0 });
      gsap.fromTo(next.querySelector('footer'), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .8, delay: .55, ease: 'power3.out' });
      gsap.fromTo('#tstBar', { scaleX: 0 }, { scaleX: 1, duration: 6, ease: 'none' });
    } else { prev.classList.remove('is-active'); next.classList.add('is-active'); }
  };
  const autoplay = () => { clearInterval(tTimer); tTimer = setInterval(() => showQuote(tIdx + 1), 6000); };
  $('#tstNext').addEventListener('click', () => { showQuote(tIdx + 1); autoplay(); });
  $('#tstPrev').addEventListener('click', () => { showQuote(tIdx - 1); autoplay(); });

  /* ---------- Cursor personalizado ---------- */
  if (finePointer) {
    const cur = $('#cursor'), lab = $('#cursorLabel');
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    addEventListener('mousemove', e => { x = e.clientX; y = e.clientY; }, { passive: true });
    const loop = () => { cx += (x - cx) * .2; cy += (y - cy) * .2; cur.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); };
    loop();
    document.addEventListener('mouseover', e => {
      const t = e.target.closest('[data-hover]');
      if (!t) { cur.classList.remove('is-hover', 'is-label'); return; }
      if (t.dataset.cursor) { lab.textContent = t.dataset.cursor; cur.classList.add('is-label'); cur.classList.remove('is-hover'); }
      else { cur.classList.add('is-hover'); cur.classList.remove('is-label'); }
    });
  }

  /* ---------- Bento: luz que sigue al mouse ---------- */
  $$('.bento__cell').forEach(c => c.addEventListener('mousemove', e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));

  /* ---------- Sin GSAP: mostrar todo y salir ---------- */
  const loader = $('#loader');
  if (!hasGSAP || reduce) {
    loader.remove(); document.body.classList.remove('is-loading');
    $$('[data-count]').forEach(el => el.textContent = el.dataset.count);
    $$('.bento__cell').forEach(c => c.classList.add('is-in'));
    $$('.manifesto__text').forEach(el => el.style.opacity = 1);
    let rIdx = 0; const rots = $$('.rot');
    setInterval(() => { rots[rIdx].classList.remove('is-active'); rIdx = (rIdx + 1) % rots.length; rots[rIdx].classList.add('is-active'); }, 2400);
    autoplay();
    return;
  }

  /* =========================================================
     A partir de aquí: animaciones con GSAP
     ========================================================= */
  gsap.registerPlugin(ScrollTrigger);
  document.body.classList.add('is-loading');

  /* ---------- Smooth scroll (Lenis) ---------- */
  let lenis = null;
  if (typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({ lerp: .09, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); if (id.length < 2 && id !== '#top') return;
    const target = id === '#top' ? 0 : $(id); if (target === null) return;
    e.preventDefault();
    lenis ? lenis.scrollTo(target, { duration: 1.6 }) : (target === 0 ? scrollTo({ top: 0, behavior: 'smooth' }) : target.scrollIntoView({ behavior: 'smooth' }));
  }));

  /* ---------- Split de palabras ---------- */
  const splitWords = (root, cls = 'wi') => {
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const i = document.createElement('span'); i.className = cls; i.textContent = part;
            w.appendChild(i); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(root);
    return $$('.' + cls, root);
  };

  /* ---------- Estados iniciales ---------- */
  gsap.set('.hero__title .line__in', { yPercent: 110 });
  gsap.set('.hero__media', { clipPath: 'inset(46% 0% 46% 0%)' });
  gsap.set('.hero__media .ph', { scale: 1.35 });
  gsap.set(['.hero__kicker', '.hero__lead', '.hero__ctas', '.hero__badge', '.hero__scroll'], { opacity: 0, y: 30 });
  gsap.set('.nav', { yPercent: -100 });

  /* ---------- Loader ---------- */
  const count = { v: 0 };
  const tlLoad = gsap.timeline();
  tlLoad
    .to('.loader__word span', { y: 0, duration: 1, stagger: .07, ease: 'expo.out' })
    .to('.loader__bar i', { scaleX: 1, duration: 1.6, ease: 'power2.inOut' }, 0.2)
    .to(count, { v: 100, duration: 1.6, ease: 'power2.inOut', onUpdate: () => $('#loaderCount').textContent = Math.round(count.v) }, 0.2)
    .to('.loader__word span', { y: '-105%', duration: .7, stagger: .05, ease: 'expo.in' }, '+=.15')
    .to(loader, { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.inOut' }, '-=.25')
    .add(() => { loader.remove(); document.body.classList.remove('is-loading'); lenis && lenis.start(); heroIntro(); }, '-=.5');

  /* ---------- Intro del hero: la imagen se abre y el texto sube ---------- */
  function heroIntro() {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.to('.hero__media', { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'expo.inOut' })
      .to('.hero__media .ph', { scale: 1, duration: 2.2 }, '<.2')
      .to('.hero__title .line__in', { yPercent: 0, duration: 1.3, stagger: .1 }, '-=1.4')
      .to(['.hero__kicker', '.hero__lead', '.hero__ctas', '.hero__badge', '.hero__scroll'], { opacity: 1, y: 0, duration: 1, stagger: .08 }, '-=1')
      .to('.nav', { yPercent: 0, duration: 1, clearProps: 'transform' }, '-=1')
      .add(startRotator, '-=.4');
    autoplay();
  }

  /* ---------- Palabra rotativa ---------- */
  function startRotator() {
    const rots = $$('.rot'); let i = 0;
    rots.forEach((r, k) => { if (k) gsap.set(r, { yPercent: 100, opacity: 0 }); else gsap.set(r, { yPercent: 0, opacity: 1 }); r.classList.remove('is-active'); });
    gsap.set('.rot', { clearProps: 'transform' });
    rots.forEach((r, k) => gsap.set(r, { yPercent: k ? 100 : 0, opacity: k ? 0 : 1 }));
    setInterval(() => {
      const a = rots[i]; i = (i + 1) % rots.length; const b = rots[i];
      gsap.to(a, { yPercent: -100, opacity: 0, duration: .8, ease: 'expo.inOut' });
      gsap.fromTo(b, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .8, ease: 'expo.inOut' });
    }, 2400);
  }

  /* ---------- Hero parallax al hacer scroll ---------- */
  gsap.to('.hero__media .ph', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero__content', { yPercent: -25, opacity: .2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  /* ---------- Nav: ocultar al bajar ---------- */
  let lastY = 0;
  ScrollTrigger.create({
    start: 0, end: 'max', onUpdate: self => {
      const y = self.scroll(); const nav = $('#nav');
      nav.classList.toggle('is-scrolled', y > 40);
      nav.classList.toggle('is-hidden', y > lastY && y > 400);
      lastY = y;
    }
  });

  /* ---------- Marquee acelera con la velocidad de scroll ---------- */
  const mq = $('.marquee__track');
  ScrollTrigger.create({
    trigger: '.marquee', start: 'top bottom', end: 'bottom top',
    onUpdate: s => { const v = gsap.utils.clamp(-6, 6, s.getVelocity() / 300); gsap.to(mq, { skewX: -v, duration: .4, overwrite: true }); }
  });

  /* ---------- Títulos: palabras que suben ---------- */
  $$('[data-split]').forEach(el => {
    const words = splitWords(el);
    gsap.from(words, { yPercent: 110, rotate: 4, duration: 1.1, stagger: .045, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
  $$('.eyebrow').forEach(el => gsap.from(el, { opacity: 0, x: -20, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));

  /* ---------- Manifiesto: palabras que se iluminan ---------- */
  const mWords = splitWords($('.manifesto__text'), 'mw');
  gsap.to(mWords, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: '.manifesto__text', start: 'top 75%', end: 'bottom 45%', scrub: true } });
  gsap.from('.manifesto__sign', { opacity: 0, y: 30, duration: 1, scrollTrigger: { trigger: '.manifesto__sign', start: 'top 90%' } });

  /* ---------- Dos mundos: cortinas ---------- */
  $$('.world').forEach((w, i) => {
    gsap.from(w, { clipPath: 'inset(100% 0 0 0 round 22px)', duration: 1.4, delay: i * .15, ease: 'expo.inOut', scrollTrigger: { trigger: '.worlds__grid', start: 'top 80%' } });
    gsap.from(w.querySelector('.ph'), { scale: 1.4, duration: 2, delay: i * .15, ease: 'expo.out', scrollTrigger: { trigger: '.worlds__grid', start: 'top 80%' } });
  });

  /* ---------- Reveal: la imagen se abre a pantalla completa ---------- */
  const rtl = gsap.timeline({ scrollTrigger: { trigger: '#reveal', start: 'top top', end: 'bottom bottom', scrub: 1 } });
  rtl.to('.reveal__frame', { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none' }, 0)
     .to('.reveal__frame .ph', { scale: 1, ease: 'none' }, 0)
     .to('.reveal__l--1', { x: 0, ease: 'none' }, 0)
     .to('.reveal__l--2', { x: 0, ease: 'none' }, 0)
     .to('.reveal__l--3', { x: 0, ease: 'none' }, 0)
     .to('.reveal__veil', { background: 'rgba(5,7,12,.6)', ease: 'none' }, .5);

  /* ---------- Disciplinas: scroll horizontal (desktop) ---------- */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', () => {
    const dist = () => track.scrollWidth - innerWidth;
    gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: '.disciplines', start: 'top top', end: () => '+=' + dist(), pin: '.disciplines__pin', scrub: 1, invalidateOnRefresh: true,
        onUpdate: s => gsap.set('#discProgress', { scaleX: s.progress })
      }
    });
    $$('.dcard').forEach((c, i) => gsap.from(c, { y: 80 + (i % 2) * 40, opacity: 0, duration: 1, ease: 'expo.out', delay: i * .05, scrollTrigger: { trigger: '.disciplines', start: 'top 70%' } }));
  });

  /* ---------- Contadores ---------- */
  $$('[data-count]').forEach(el => {
    const o = { v: 0 };
    gsap.to(o, { v: +el.dataset.count, duration: 2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%' }, onUpdate: () => el.textContent = Math.round(o.v) });
  });

  /* ---------- Bento: entrada escalonada ---------- */
  ScrollTrigger.batch('.bento__cell', {
    start: 'top 88%',
    onEnter: els => { gsap.from(els, { y: 60, opacity: 0, scale: .96, duration: 1, stagger: .08, ease: 'expo.out' }); els.forEach(e => e.classList.add('is-in')); }
  });

  /* ---------- Proceso ---------- */
  $$('.process__item').forEach(it => gsap.from(it, { opacity: 0, y: 40, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: it, start: 'top 90%' } }));
  $$('.process__item').forEach(it => {
    const img = it.querySelector('.process__img');
    it.addEventListener('mousemove', e => { const r = it.getBoundingClientRect(); gsap.to(img, { x: (e.clientX - r.left) - r.width * .7, duration: .6, ease: 'power3.out' }); });
  });

  /* ---------- Coaches ---------- */
  gsap.from('.coach', { y: 100, opacity: 0, duration: 1.2, stagger: .12, ease: 'expo.out', scrollTrigger: { trigger: '.coaches__grid', start: 'top 85%' } });
  $$('.coach').forEach((c, i) => gsap.to(c, { y: i % 2 ? -60 : 20, ease: 'none', scrollTrigger: { trigger: '.coaches__grid', start: 'top bottom', end: 'bottom top', scrub: true } }));

  /* ---------- Planes ---------- */
  gsap.from('.plan', { y: 80, opacity: 0, rotateX: -15, duration: 1.2, stagger: .12, ease: 'expo.out', scrollTrigger: { trigger: '.plans__grid', start: 'top 85%' } });
  if (finePointer) $$('[data-tilt]').forEach(c => {
    c.addEventListener('mousemove', e => {
      const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      gsap.to(c, { rotateY: px * 10, rotateX: -py * 10, duration: .5, ease: 'power2.out' });
    });
    c.addEventListener('mouseleave', () => gsap.to(c, { rotateY: 0, rotateX: 0, duration: .8, ease: 'expo.out' }));
  });

  /* ---------- Galería: filas en sentido contrario ---------- */
  gsap.to('.gallery__row--a', { x: '-18vw', ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.fromTo('.gallery__row--b', { x: '-24vw' }, { x: '0vw', ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: true } });

  /* ---------- CTA ---------- */
  gsap.from('.cta__row > *', { yPercent: 110, duration: 1.3, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: '.cta', start: 'top 70%' } });
  gsap.from('.cta__circle', { scale: 0, rotate: -90, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.cta', start: 'top 55%' } });

  /* ---------- Contacto ---------- */
  gsap.from('.contact__list li', { opacity: 0, x: -30, duration: .9, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '.contact__list', start: 'top 85%' } });
  gsap.from('.form', { opacity: 0, y: 60, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.form', start: 'top 85%' } });

  /* ---------- Footer: letras gigantes ---------- */
  gsap.from('.footer__word span', { yPercent: 100, opacity: 0, duration: 1.2, stagger: .08, ease: 'expo.out', scrollTrigger: { trigger: '.footer__word', start: 'top 95%' } });

  /* ---------- Botones magnéticos ---------- */
  if (finePointer) $$('.magnetic').forEach(b => {
    b.addEventListener('mousemove', e => {
      const r = b.getBoundingClientRect();
      gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .3, y: (e.clientY - r.top - r.height / 2) * .35, duration: .5, ease: 'power3.out' });
    });
    b.addEventListener('mouseleave', () => gsap.to(b, { x: 0, y: 0, duration: .9, ease: 'elastic.out(1,.4)' }));
  });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
