/* =========================================================
   GYM FOREVER — interacciones y animaciones
   Cada sección es una vista independiente: solo se cambia de
   sección con los botones (menú o "Siguiente").
   GSAP + ScrollTrigger + Lenis (smooth scroll dentro de cada vista)
   ========================================================= */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  // ?motion=1 fuerza las animaciones aunque el sistema tenga "reducir movimiento" activado
  // (se recuerda en el navegador para que siga activo al pasar a "Mi cuenta" y volver)
  const motionParam = new URLSearchParams(location.search).get('motion');
  try { if (motionParam === '1') localStorage.setItem('gf_motion', '1'); if (motionParam === '0') localStorage.removeItem('gf_motion'); } catch (e) {}
  let forceMotion = motionParam === '1';
  try { forceMotion = forceMotion || localStorage.getItem('gf_motion') === '1'; } catch (e) {}
  if (forceMotion) document.documentElement.classList.add('force-motion');
  const reduce = !forceMotion && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const animated = hasGSAP && !reduce;
  const pad2 = n => String(n).padStart(2, '0');

  /* ---------- Datos: servicios (tarjetas deslizables) ---------- */
  const disciplines = [
    { n: '01', name: 'Peso libre', type: 'gym', desc: 'Mancuernas, barras y discos para trabajar tu fuerza siguiendo tu plan de la semana.', dur: 'Lun–Vie 8–22 h', lvl: 'Acceso libre' },
    { n: '02', name: 'Clase de baile', type: 'dance', desc: 'Una sola clase, muchos ritmos: salsa, bachata, electrónica y más. Tu profe baila contigo y te impulsa a crecer.', dur: 'Lun–Sáb · 3 turnos', lvl: 'Todos los niveles' },
    { n: '03', name: 'Máquinas', type: 'gym', desc: 'Máquinas guiadas para cada grupo muscular. Ideales si estás empezando.', dur: 'Lun–Vie 8–22 h', lvl: 'Acceso libre' },
    { n: '04', name: 'Tu plan semanal', type: 'gym', desc: 'Tu entrenador arma tus rutinas por semanas y las ves en la web, día por día, con la imagen de cada ejercicio.', dur: 'En la web', lvl: 'Cada semana' },
    { n: '05', name: 'Cardio', type: 'gym', desc: 'Calienta, quema y mejora tu resistencia antes o después de tu rutina.', dur: 'Lun–Vie 8–22 h', lvl: 'Acceso libre' },
    { n: '06', name: 'Alimentación', type: 'gym', desc: 'Desayuno, media mañana, almuerzo y cena recomendados para cada día, en tu cuenta.', dur: 'En la web', lvl: 'Socios' },
  ];

  /* ---------- Datos: horario ---------- */
  // [nombre, hora, nota de hora, tipo, detalle, modalidad]
  const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  // Profesores: cambia nombre, foto (ruta en img/) y WhatsApp (51 + 9 dígitos).
  // Si un profe no tiene WhatsApp propio, se usa el del gym.
  const TEAM = {
    gym:    { nombre: 'Nombre del entrenador', rol: 'Entrenador · Forever Gym', foto: '', wa: '' },
    manana: { nombre: 'Nombre de la profe', rol: 'Profe de baile · mañana', foto: '', wa: '' },
    tarde:  { nombre: 'Nombre de la profe', rol: 'Profe de baile · tarde', foto: '', wa: '' },
    noche:  { nombre: 'Nombre de la profe', rol: 'Profe de baile · noche', foto: '', wa: '' },
  };
  const GYM_SLOT = ['Forever Gym · sala de entrenamiento', '08:00', 'hasta 22:00', 'gym', 'Entra cuando quieras y sigue tu plan', 'gym'];
  const dance = (t, fin, turno, key) => ['Forever Dance · ' + turno, t, 'hasta ' + fin, 'dance', 'Salsa, bachata, electrónica y más', key];
  const DANCE = [dance('09:00', '11:00', 'mañana', 'manana'), dance('17:00', '19:00', 'tarde', 'tarde'), dance('19:00', '21:00', 'noche', 'noche')];
  // Gym: lunes a viernes. Baile: lunes a sábado (3 turnos). Sábado sin gym.
  const schedule = Object.fromEntries(DAYS.map((_, i) => [i, i < 5 ? [GYM_SLOT, ...DANCE] : DANCE]));

  /* ---------- Render servicios ---------- */
  const track = $('#discTrack');
  track.innerHTML = disciplines.map(d => `
    <article class="dcard" data-hover data-cursor="${d.type === 'gym' ? 'Entrena' : 'Baila'}">
      <div class="ph" data-slot="servicio-${d.n}" data-label="FOTO o VIDEO · ${d.name} · 800×1100"></div>
      <div class="dcard__top">
        <span class="dcard__type ${d.type === 'dance' ? 'dcard__type--dance' : ''}">${d.type === 'gym' ? 'Forever Gym' : 'Forever Dance'}</span>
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
    const rows = schedule[curDay].filter(r => curFilter === 'all' || r[3] === curFilter);
    const gymWaNum = (($('.wa') || {}).href || '').replace(/\D/g, '');
    slotsEl.innerHTML = rows.length ? rows.map(([name, t, t2, type, info, key]) => {
      const p = TEAM[key] || {};
      const wa = `https://wa.me/${p.wa || gymWaNum}?text=${encodeURIComponent(`Hola ${p.nombre && !/^Nombre/.test(p.nombre) ? p.nombre.split(' ')[0] : ''}, quiero información sobre ${name} (${t}).`)}`;
      return `
      <div class="slot">
        <span class="slot__time">${t}<small>${t2}</small></span>
        <span class="slot__name">${name}<small>${info}</small></span>
        <div class="slot__coach">
          <span class="slot__photo ph" data-slot="profe-${key}"></span>
          <span class="slot__who"><b>${p.nombre || ''}</b><small>${p.rol || ''}</small></span>
          <a class="slot__wa" href="${wa}" target="_blank" rel="noopener" data-hover aria-label="Escribir por WhatsApp a ${p.nombre || 'el profe'}"><svg viewBox="0 0 32 32"><path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3Zm5.8 15.7c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.7 5.8 5.1 2.2.9 3 1 4.1.8.7-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5-.1-.1-.3-.2-.6-.3Z"/></svg><span>WhatsApp</span></a>
        </div>
      </div>`; }).join('') : `<p class="slots__empty">${curFilter === 'gym' ? 'Los sábados el gym está cerrado. Ese día solo hay clases de Forever Dance.' : 'No hay clases de este tipo este día.'}</p>`;
    applyMedia(slotsEl);
    if (animated && animate) gsap.from($$('.slot', slotsEl), { y: 24, opacity: 0, duration: .6, stagger: .06, ease: 'power3.out' });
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

  /* ---------- Inscripción: el pedido llega al WhatsApp del gym ---------- */
  const gymWa = (($('.wa') || {}).href || '').replace(/\D/g, '');
  // Los botones "Elegir plan" marcan ese plan en el formulario
  $$('[data-plan]').forEach(b => b.addEventListener('click', () => {
    $$('#form input[name="interest"]').forEach(c => c.checked = c.value === b.dataset.plan);
  }));
  $('#form').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.currentTarget; let ok = true;
    ['f-name', 'f-phone'].forEach(id => {
      const el = $('#' + id), bad = !el.value.trim();
      el.parentElement.classList.toggle('is-error', bad); if (bad) ok = false;
    });
    const msg = $('#formOk');
    if (!ok) { msg.textContent = 'Completa tu nombre y tu celular, por favor.'; return; }
    const name = $('#f-name').value.trim(), phone = $('#f-phone').value.trim();
    const interest = $$('#form input[name="interest"]:checked').map(c => c.value).join(', ') || 'Aún no sé';
    const extra = $('#f-msg').value.trim();
    const text = `Hola, quiero inscribirme en Forever.\n\nNombre: ${name}\nCelular: ${phone}\nMe interesa: ${interest}` + (extra ? `\nConsulta: ${extra}` : '');
    window.open(`https://wa.me/${gymWa}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    msg.textContent = `¡Listo, ${name.split(' ')[0]}! Se abrió WhatsApp: pulsa "Enviar" para que el gym reciba tu pedido.`;
    f.reset();
  });

  /* ---------- Precios y fotos editables desde el panel ----------
     La página lee los planes (precios) y las fotos/videos que el administrador
     sube en "Fotos de la web". Si algo falla, se queda lo que está escrito. */
  var MEDIA; // var: renderSlots la usa antes de esta línea
  const ytId = u => { const x = String(u || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/); return x ? x[1] : null; };
  function applyMedia(root = document) {
    $$('[data-slot]', root).forEach(el => {
      const m = (MEDIA || {})[el.dataset.slot];
      el.querySelectorAll('.ph__media').forEach(x => x.remove());
      el.classList.toggle('has-media', !!m);
      if (!m) return;
      if (m.tipo === 'youtube') {
        const id = ytId(m.url); if (!id) return;
        if (el.dataset.slot === 'inicio-video') {
          el.insertAdjacentHTML('beforeend', `<div class="ph__media ph__yt-bg"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&playsinline=1&modestbranding=1&rel=0" title="Video Forever" allow="autoplay; encrypted-media" tabindex="-1"></iframe></div>`);
        } else {
          el.insertAdjacentHTML('beforeend', `<a class="ph__media ph__yt" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener" data-hover aria-label="Ver video en YouTube"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" /><i>▶</i></a>`);
        }
      } else {
        el.insertAdjacentHTML('beforeend', `<img class="ph__media" src="${String(m.url).replace(/"/g, '&quot;')}" alt="" loading="lazy" />`);
      }
    });
  }
  function applyPrices(planes) {
    ['gym', 'danza', 'ambos'].forEach(area => {
      // Igual que en el panel: el plan de 30 días más antiguo de cada área
      const p = planes.map((x, i) => ({ x, i })).filter(({ x }) => x.area === area && Number(x.dias) === 30)
        .sort((a, b) => String(a.x.created_at || '').localeCompare(String(b.x.created_at || '')) || String(a.x.id).localeCompare(String(b.x.id)))[0]?.x;
      const el = $(`[data-price-area="${area}"] b`);
      if (p && el && p.precio != null) el.textContent = Number(p.precio) % 1 ? Number(p.precio).toFixed(2) : String(Number(p.precio));
    });
  }
  (async () => {
    const cfg = window.GF_CONFIG || {};
    let planes = null, media = null;
    if (localStorage.getItem('gf_demo') === '1') {
      // Modo demo: usa los datos guardados en este navegador
      try { const db = JSON.parse(localStorage.getItem('gymforever_demo_v1') || 'null'); if (db) { planes = db.planes; media = db.web_media || []; } } catch (e) {}
    } else if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
      const get = path => fetch(`${cfg.supabaseUrl}/rest/v1/${path}`, { headers: { apikey: cfg.supabaseAnonKey } }).then(r => r.ok ? r.json() : null).catch(() => null);
      [planes, media] = await Promise.all([get('planes?select=id,nombre,area,dias,precio,created_at'), get('web_media?select=slot,tipo,url')]);
    }
    if (Array.isArray(planes)) applyPrices(planes);
    if (Array.isArray(media)) { MEDIA = Object.fromEntries(media.map(x => [x.slot, x])); applyMedia(); }
  })();

  /* ---------- Logo del menú: alterna Forever Gym y Forever Dance ---------- */
  const swap = $('.logoswap');
  if (swap) setInterval(() => swap.classList.toggle('is-b'), 4500);

  /* ---------- Testimonios ---------- */
  const quotes = $$('.tst__q'); let tIdx = 0, tTimer;
  $('#tstTotal').textContent = pad2(quotes.length);
  const showQuote = (i) => {
    const prev = quotes[tIdx]; tIdx = (i + quotes.length) % quotes.length; const next = quotes[tIdx];
    if (prev === next) return;
    $('#tstNow').textContent = pad2(tIdx + 1);
    if (animated) {
      gsap.to(prev, { opacity: 0, y: -30, duration: .5, ease: 'power2.in', onComplete: () => { prev.classList.remove('is-active'); gsap.set(prev, { clearProps: 'opacity,transform' }); } });
      next.classList.add('is-active');
      gsap.fromTo(next.querySelector('p'), { opacity: 0, y: 50, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)', duration: 1, delay: .35, ease: 'expo.out' });
      gsap.fromTo(next.querySelector('footer'), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .8, delay: .55, ease: 'power3.out' });
      gsap.fromTo('#tstBar', { scaleX: 0 }, { scaleX: 1, duration: 6, ease: 'none' });
    } else { prev.classList.remove('is-active'); next.classList.add('is-active'); }
  };
  const autoplay = () => {
    clearInterval(tTimer); tTimer = setInterval(() => showQuote(tIdx + 1), 6000);
    if (animated) gsap.fromTo('#tstBar', { scaleX: 0 }, { scaleX: 1, duration: 6, ease: 'none' });
  };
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

  /* =========================================================
     VISTAS: cada sección es independiente
     ========================================================= */
  const views = $$('.view');
  const viewNames = views.map(v => v.dataset.view);
  const viewByName = n => views.find(v => v.dataset.view === n);
  const nameFromHash = () => { const h = location.hash.slice(1); return viewNames.includes(h) ? h : 'inicio'; };
  let current = null;

  const pt = document.getElementById('pagerTotal'); if (pt) pt.textContent = '/ ' + pad2(views.length);
  const updateChrome = (name) => {
    const i = viewNames.indexOf(name), v = viewByName(name);
    $$('[data-link]').forEach(a => a.classList.toggle('is-current', a.dataset.link === name));
    $('#pagerNow').textContent = pad2(i + 1);
    $('#pagerName').textContent = v.dataset.title;
    document.title = (name === 'inicio' ? '' : v.dataset.title + ' · ') + 'Forever Gym & Forever Dance · Yauli, La Oroya';
    $('#nav').classList.remove('is-hidden');
  };

  // Todos los enlaces internos cambian de vista (no hacen scroll)
  let go = () => {};
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const target = id === 'top' ? 'inicio' : (viewNames.includes(id) ? id : (document.getElementById(id)?.closest('.view')?.dataset.view));
    if (!target) return;
    e.preventDefault(); toggleMenu(false);
    if (target !== current) history.pushState(null, '', '#' + target);
    go(target, viewNames.includes(id) || id === 'top' ? null : id);
  });
  addEventListener('popstate', () => go(nameFromHash()));

  /* ---------- Sin animaciones: cambio de vista directo ---------- */
  const loader = $('#loader');
  const loaderCount = $('#loaderCount');
  // Pantalla de carga con el logo. Se muestra siempre; si el sistema pide
  // "reducir movimiento", es una versión suave (solo aparece y se desvanece).
  // Primero aparece Forever Gym, luego se transforma en Forever Dance.
  function loaderTimeline(soft) {
    const count = { v: 0 };
    const tl = gsap.timeline();
    const G = '.loader__logo--gym', Dn = '.loader__logo--dance';
    const hidden = soft ? { opacity: 0 } : { opacity: 0, scale: .8, filter: 'blur(14px)' };
    const shown = soft ? { opacity: 1, duration: .7 } : { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1.1, ease: 'expo.out' };
    gsap.set([G, Dn], hidden);
    gsap.set(['.loader__tag', '.loader__bar', '.loader__count'], { opacity: 0, y: soft ? 0 : 14 });
    tl.to('.loader__glow', { opacity: 1, duration: 1.2, ease: 'power2.out' }, 0)
      .to(G, shown, 0)
      .to(['.loader__tag', '.loader__bar', '.loader__count'], { opacity: 1, y: 0, duration: .7, stagger: .08, ease: 'power3.out' }, .3)
      .to('.loader__bar i', { scaleX: 1, duration: 2.6, ease: 'power1.inOut' }, .4)
      .to(count, { v: 100, duration: 2.6, ease: 'power1.inOut', onUpdate: () => loaderCount.textContent = Math.round(count.v) }, .4);
    if (!soft) tl.fromTo(G + ' .loader__shine', { xPercent: -130 }, { xPercent: 130, duration: 1, ease: 'power2.inOut' }, .7);
    // cambio de logo
    tl.to(G, soft ? { opacity: 0, duration: .6 } : { opacity: 0, scale: 1.08, filter: 'blur(10px)', duration: .6, ease: 'power2.in' }, 1.6)
      .to(Dn, soft ? { opacity: 1, duration: .6 } : { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1, ease: 'expo.out' }, soft ? 1.6 : 1.9);
    if (!soft) tl.fromTo(Dn + ' .loader__shine', { xPercent: -130 }, { xPercent: 130, duration: 1, ease: 'power2.inOut' }, 2.3);
    tl.to(['.loader__tag', '.loader__bar', '.loader__count'], { opacity: 0, y: soft ? 0 : -10, duration: .4, stagger: .04, ease: 'power2.in' }, 3.25);
    return tl;
  }
  if (!animated) {
    if (hasGSAP) loaderTimeline(true)
      .to(loader, { opacity: 0, duration: .5 })
      .add(() => { loader.remove(); document.body.classList.remove('is-loading'); });
    else { loader.remove(); document.body.classList.remove('is-loading'); }
    $$('[data-count]').forEach(el => el.textContent = el.dataset.count);
    $$('.bento__cell').forEach(c => c.classList.add('is-in'));
    let rIdx = 0; const rots = $$('.rot');
    setInterval(() => { rots[rIdx].classList.remove('is-active'); rIdx = (rIdx + 1) % rots.length; rots[rIdx].classList.add('is-active'); }, 2400);
    go = (name, anchor) => {
      if (name !== current) { views.forEach(v => v.classList.toggle('is-active', v.dataset.view === name)); current = name; updateChrome(name); }
      const el = anchor && document.getElementById(anchor);
      el ? el.scrollIntoView() : scrollTo(0, 0);
    };
    go(nameFromHash());
    autoplay();
    return;
  }

  /* =========================================================
     A partir de aquí: animaciones con GSAP
     ========================================================= */
  gsap.registerPlugin(ScrollTrigger);
  document.body.classList.add('is-loading');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  /* ---------- Smooth scroll (Lenis) ---------- */
  let lenis = null;
  if (typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({ lerp: .09, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  const toTop = () => { lenis ? lenis.scrollTo(0, { immediate: true, force: true }) : null; scrollTo(0, 0); };

  /* ---------- Split de palabras (una sola vez) ---------- */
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
  $$('[data-split]').forEach(el => splitWords(el));

  /* ---------- Animaciones comunes a cualquier vista ---------- */
  const common = (v) => {
    $$('[data-split]', v).forEach(el => {
      gsap.from($$('.wi', el), { yPercent: 110, rotate: 4, duration: 1.1, stagger: .045, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
    });
    $$('.eyebrow', v).forEach(el => gsap.from(el, { opacity: 0, x: -20, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%' } }));
  };

  /* ---------- Animaciones propias de cada vista ---------- */
  let heroPlayed = false, rotatorOn = false;
  const scenes = {
    inicio(v) {
      if (!heroPlayed) { heroPlayed = true; heroIntro(); }
      gsap.to('.hero__media .ph', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.hero__content', { yPercent: -25, opacity: .2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      const mq = $('.marquee__track');
      ScrollTrigger.create({ trigger: '.marquee', start: 'top bottom', end: 'bottom top',
        onUpdate: s => { const vel = gsap.utils.clamp(-6, 6, s.getVelocity() / 300); gsap.to(mq, { skewX: -vel, duration: .4, overwrite: true }); } });
      gsap.timeline({ scrollTrigger: { trigger: '#reveal', start: 'top top', end: 'bottom bottom', scrub: 1 } })
        .fromTo('.reveal__frame', { clipPath: 'inset(28% 32% 28% 32% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none' }, 0)
        .fromTo('.reveal__frame .ph', { scale: 1.35 }, { scale: 1, ease: 'none' }, 0)
        .fromTo('.reveal__l--1', { x: '-30vw' }, { x: 0, ease: 'none' }, 0)
        .fromTo('.reveal__l--2', { x: '30vw' }, { x: 0, ease: 'none' }, 0)
        .fromTo('.reveal__l--3', { x: '-20vw' }, { x: 0, ease: 'none' }, 0)
        .fromTo('.reveal__veil', { background: 'rgba(8,7,5,.35)' }, { background: 'rgba(8,7,5,.6)', ease: 'none' }, .5);
      gsap.fromTo('.gallery__row--a', { x: '0vw' }, { x: '-18vw', ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: true } });
      gsap.fromTo('.gallery__row--b', { x: '-24vw' }, { x: '0vw', ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: true } });
    },
    servicios(v) {
      $$('.world', v).forEach((w, i) => {
        gsap.from(w, { clipPath: 'inset(100% 0 0 0 round 22px)', duration: 1.4, delay: .2 + i * .15, ease: 'expo.inOut' });
        gsap.from(w.querySelector('.ph'), { scale: 1.4, duration: 2, delay: .2 + i * .15, ease: 'expo.out' });
        gsap.from(w.querySelector('.world__logo'), { scale: .7, opacity: 0, filter: 'blur(10px)', duration: 1.3, delay: .8 + i * .15, ease: 'expo.out' });
      });
      gsap.from('.dcard', { y: 100, opacity: 0, duration: 1.1, stagger: .06, ease: 'expo.out', scrollTrigger: { trigger: '.disciplines', start: 'top 80%' } });
      const mm = gsap.matchMedia();
      mm.add('(min-width: 901px)', () => {
        const dist = () => track.scrollWidth - innerWidth;
        gsap.to(track, {
          x: () => -dist(), ease: 'none',
          scrollTrigger: { trigger: '.disciplines', start: 'top top', end: () => '+=' + dist(), pin: '.disciplines__pin', scrub: 1, invalidateOnRefresh: true,
            onUpdate: s => gsap.set('#discProgress', { scaleX: s.progress }) }
        });
      });
      $$('.process__item', v).forEach(it => gsap.from(it, { opacity: 0, y: 40, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: it, start: 'top 92%' } }));
      return () => mm.revert();
    },
    nosotros(v) {
      $$('[data-count]', v).forEach(el => {
        const o = { v: 0 }; el.textContent = 0;
        gsap.to(o, { v: +el.dataset.count, duration: 2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' }, onUpdate: () => el.textContent = Math.round(o.v) });
      });
      $$('.bento__cell', v).forEach(c => c.classList.remove('is-in'));
      ScrollTrigger.batch($$('.bento__cell', v), { start: 'top 90%',
        onEnter: els => { gsap.from(els, { y: 60, opacity: 0, scale: .96, duration: 1, stagger: .08, ease: 'expo.out' }); els.forEach(e => e.classList.add('is-in')); } });
      gsap.from('.tst__ctrl', { opacity: 0, y: 30, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.tst', start: 'top 85%' } });
      autoplay();
    },
    horario(v) {
      gsap.from('.day', { y: 30, opacity: 0, duration: .8, stagger: .05, delay: .2, ease: 'expo.out' });
      gsap.from('.slot', { y: 30, opacity: 0, duration: .8, stagger: .06, delay: .35, ease: 'expo.out' });
      gsap.from('.filter', { opacity: 0, x: 30, duration: 1, delay: .3, ease: 'expo.out' });
    },
    planes(v) {
      gsap.from('.plan', { y: 80, opacity: 0, rotateX: -15, duration: 1.2, stagger: .12, delay: .3, ease: 'expo.out' });

      gsap.from('.contact__list li', { opacity: 0, x: -30, duration: .9, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '.contact', start: 'top 80%' } });
      gsap.from('.form', { opacity: 0, y: 60, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.contact', start: 'top 80%' } });
    },
  };

  // El footer se anima en cada vista
  let footerCtx = null;
  const footerScene = () => {
    footerCtx && footerCtx.revert();
    footerCtx = gsap.context(() => gsap.from('.footer__word span', { yPercent: 100, opacity: 0, duration: 1.2, stagger: .08, ease: 'expo.out', scrollTrigger: { trigger: '.footer__word', start: 'top 98%' } }));
  };

  let ctx = null, cleanup = null;
  const mountView = (name) => {
    views.forEach(v => v.classList.toggle('is-active', v.dataset.view === name));
    current = name; updateChrome(name); toTop();
    const v = viewByName(name);
    ctx = gsap.context(() => { common(v); cleanup = scenes[name] && scenes[name](v); }, v);
    footerScene();
    ScrollTrigger.refresh();
  };
  const unmountView = () => {
    if (typeof cleanup === 'function') cleanup();
    cleanup = null; ctx && ctx.revert(); ctx = null;
  };

  /* ---------- Transición entre vistas: cortina con el nombre de la sección ---------- */
  let busy = false;
  const scrollToAnchor = (anchor, instant) => {
    const el = anchor && document.getElementById(anchor);
    const y = el ? el.getBoundingClientRect().top + scrollY - 80 : 0;
    lenis ? lenis.scrollTo(y, instant ? { immediate: true, force: true } : { duration: 1.2 }) : scrollTo({ top: y, behavior: instant ? 'auto' : 'smooth' });
  };
  go = (name, anchor) => {
    if (busy) return;
    if (name === current) { scrollToAnchor(anchor); return; }
    busy = true; lenis && lenis.stop();
    const v = viewByName(name);
    $('#curtainTitle').textContent = v.dataset.title;
    $('#curtainNum').textContent = '(' + pad2(viewNames.indexOf(name) + 1) + ')';
    gsap.timeline({ defaults: { ease: 'expo.inOut' }, onComplete: () => { busy = false; lenis && lenis.start(); } })
      .set('#curtain', { clipPath: 'inset(100% 0% 0% 0%)' })
      .set(['#curtainTitle', '#curtainNum'], { yPercent: 120, opacity: 0 })
      .to('#curtain', { clipPath: 'inset(0% 0% 0% 0%)', duration: .9 })
      .to(['#curtainNum', '#curtainTitle'], { yPercent: 0, opacity: 1, duration: .8, stagger: .06, ease: 'expo.out' }, '-=.35')
      .add(() => { unmountView(); mountView(name); if (anchor) { ScrollTrigger.refresh(); scrollToAnchor(anchor, true); } })
      .to(['#curtainNum', '#curtainTitle'], { yPercent: -120, opacity: 0, duration: .6, stagger: .04, ease: 'expo.in' }, '+=.25')
      .to('#curtain', { clipPath: 'inset(0% 0% 100% 0%)', duration: .9 }, '-=.2');
  };

  /* ---------- Loader ---------- */
  const startName = nameFromHash();
  gsap.set('.nav', { yPercent: -100 });
  loaderTimeline(false)
    .to('.loader__logo--dance', { scale: .92, opacity: 0, filter: 'blur(8px)', duration: .6, ease: 'expo.in' }, '-=.2')
    .to('.loader__glow', { opacity: 0, duration: .6 }, '<')
    .add(() => { history.replaceState(null, '', startName === 'inicio' && !location.hash ? location.pathname + location.search : '#' + startName); mountView(startName); })
    .to(loader, { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.inOut' })
    .to('.nav', { yPercent: 0, duration: 1, ease: 'expo.out', clearProps: 'transform' }, '-=.4')
    .add(() => { loader.remove(); document.body.classList.remove('is-loading'); lenis && lenis.start(); }, '-=.5');

  /* ---------- Intro del hero: la imagen se abre y el texto sube ---------- */
  function heroIntro() {
    gsap.set('.hero__title .line__in', { yPercent: 110 });
    gsap.set('.hero__media', { clipPath: 'inset(46% 0% 46% 0%)' });
    gsap.set('.hero__media .ph', { scale: 1.35 });
    gsap.set(['.hero__kicker', '.hero__lead', '.hero__ctas', '.hero__badge', '.hero__scroll'], { opacity: 0, y: 30 });
    gsap.timeline({ defaults: { ease: 'expo.out' }, delay: .5 })
      .to('.hero__media', { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'expo.inOut' })
      .to('.hero__media .ph', { scale: 1, duration: 2.2 }, '<.2')
      .to('.hero__title .line__in', { yPercent: 0, duration: 1.3, stagger: .1 }, '-=1.4')
      .to(['.hero__kicker', '.hero__lead', '.hero__ctas', '.hero__badge', '.hero__scroll'], { opacity: 1, y: 0, duration: 1, stagger: .08 }, '-=1')
      .add(startRotator, '-=.4');
  }

  /* ---------- Palabra rotativa ---------- */
  function startRotator() {
    if (rotatorOn) return; rotatorOn = true;
    const rots = $$('.rot'); let i = 0;
    rots.forEach(r => r.classList.remove('is-active'));
    rots.forEach((r, k) => gsap.set(r, { y: 0, yPercent: k ? 100 : 0, opacity: k ? 0 : 1 }));
    setInterval(() => {
      const a = rots[i]; i = (i + 1) % rots.length; const b = rots[i];
      gsap.to(a, { yPercent: -100, opacity: 0, duration: .8, ease: 'expo.inOut' });
      gsap.fromTo(b, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .8, ease: 'expo.inOut' });
    }, 2400);
  }

  /* ---------- Nav: ocultar al bajar dentro de una vista ---------- */
  let lastY = 0;
  ScrollTrigger.create({
    start: 0, end: 'max', onUpdate: self => {
      const y = self.scroll(); const nav = $('#nav');
      nav.classList.toggle('is-scrolled', y > 40);
      nav.classList.toggle('is-hidden', y > lastY && y > 400);
      lastY = y;
    }
  });

  /* ---------- Movimiento al pasar el mouse (no depende de la vista) ---------- */
  $$('.process__item').forEach(it => {
    const img = it.querySelector('.process__img');
    it.addEventListener('mousemove', e => { const r = it.getBoundingClientRect(); gsap.to(img, { x: (e.clientX - r.left) - r.width * .7, duration: .6, ease: 'power3.out' }); });
  });
  if (finePointer) $$('[data-tilt]').forEach(c => {
    c.addEventListener('mousemove', e => {
      const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      gsap.to(c, { rotateY: px * 10, rotateX: -py * 10, duration: .5, ease: 'power2.out' });
    });
    c.addEventListener('mouseleave', () => gsap.to(c, { rotateY: 0, rotateX: 0, duration: .8, ease: 'expo.out' }));
  });
  if (finePointer) $$('.magnetic').forEach(b => {
    b.addEventListener('mousemove', e => {
      const r = b.getBoundingClientRect();
      gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .3, y: (e.clientY - r.top - r.height / 2) * .35, duration: .5, ease: 'power3.out' });
    });
    b.addEventListener('mouseleave', () => gsap.to(b, { x: 0, y: 0, duration: .9, ease: 'elastic.out(1,.4)' }));
  });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
