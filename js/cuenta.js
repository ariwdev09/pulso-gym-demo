/* =========================================================
   GYM FOREVER — Zona de socios (cuenta.html)
   Registro / ingreso, aviso de vencimiento, Mi semana,
   biblioteca de ejercicios, rutinas y datos del plan.
   ========================================================= */
(() => {
  const { esc, D, DIAS, COMIDAS, AREAS, estadoDe, waLink, cfg } = GF;
  const { $, $$, thumb, toast } = UI;
  const app = $('#app');
  UI.bindDemoReset();

  let me = null;
  let cat = { ejercicios: [], rutinas: [], planes: [] };
  const exById = id => cat.ejercicios.find(e => e.id === id);
  const rutById = id => cat.rutinas.find(r => r.id === id);
  const state = { tab: 'semana', week: D.iso(D.monday(new Date())), day: D.weekday(new Date()), sub: 'entreno', grupo: 'Todos', area: null, q: '' };
  if (location.hash === '#registro') state.authTab = 'registro';

  /* ---------- Arranque ---------- */
  async function boot() {
    const s = await GF.auth.session().catch(() => null);
    if (!s || !s.profile) return renderAuth();
    me = s.profile;
    // Solo un socio con plan vigente recibe ejercicios y rutinas (la base de datos aplica la misma regla)
    const ok = puedeVer();
    const [ejercicios, rutinas, planes] = await Promise.all([ok ? GF.catalog.ejercicios() : [], ok ? GF.catalog.rutinas() : [], GF.catalog.planes()]);
    if (!ok && state.tab !== 'plan') state.tab = 'semana';
    cat = { ejercicios, rutinas, planes };
    state.area = me.area === 'ambos' ? 'todos' : me.area;
    renderApp();
  }

  /* =========================================================
     INGRESAR / CREAR CUENTA
     ========================================================= */
  function renderAuth(msg = '') {
    const reg = state.authTab === 'registro';
    app.innerHTML = `
      ${UI.demoBar()}
      <header class="app-top">${UI.logo}<div class="app-top__right"><a href="index.html">← Volver a la web</a></div></header>
      <section class="auth">
        <div class="auth__art">
          <div class="ph"><img src="img/hero-forever.webp" alt="" style="filter:brightness(.55)" /></div>
          <h1>Tu semana,<br/><em>tu plan.</em></h1>
          <p>Entra a tu cuenta para ver las rutinas y la alimentación que tu entrenador preparó para ti, y cuándo vence tu plan.</p>
          <ul><li>Rutina de cada día con fotos</li><li>Recomendaciones de alimentación</li><li>Aviso antes de que venza tu plan</li></ul>
        </div>
        <div class="auth__form">
          <div class="tabs"><button class="${reg ? '' : 'is-on'}" data-auth="ingresar">Ingresar</button><button class="${reg ? 'is-on' : ''}" data-auth="registro">Crear cuenta</button></div>
          ${reg ? `
          <form id="fReg" novalidate>
            <label class="field"><span>Nombre completo</span><input class="input" name="nombre" required autocomplete="name" /></label>
            <label class="field"><span>Celular (WhatsApp)</span><input class="input" name="telefono" required inputmode="tel" autocomplete="tel" placeholder="9XX XXX XXX" /></label>
            <label class="field"><span>Crea tu contraseña (mínimo 6)</span><input class="input" name="password" type="password" required minlength="6" autocomplete="new-password" /></label>
            <div class="field"><span>Vengo por</span>
              <div class="seg">
                <label><input type="radio" name="area" value="gym" checked /><span>Gym</span></label>
                <label><input type="radio" name="area" value="danza" /><span>Forever Dance</span></label>
                <label><input type="radio" name="area" value="ambos" /><span>Los dos</span></label>
              </div>
            </div>
            <label class="check"><input type="checkbox" name="ok" required /> Acepto que Forever guarde mis datos para gestionar mi membresía y contactarme por WhatsApp.</label>
            <button class="b" style="width:100%;height:48px">Crear mi cuenta</button>
            <p class="msg ${msg ? 'msg--err' : ''}" id="authMsg">${esc(msg)}</p>
            <p class="small muted">Para ingresar usarás tu celular y esta contraseña. Después de registrarte, el administrador activará tu cuenta cuando confirme tu pago.</p>
          </form>` : `
          <form id="fLogin" novalidate>
            <label class="field"><span>Celular</span><input class="input" name="usuario" required autocomplete="username" placeholder="9XX XXX XXX" /></label>
            <label class="field"><span>Contraseña</span><input class="input" name="password" type="password" required autocomplete="current-password" /></label>
            <button class="b" style="width:100%;height:48px">Ingresar</button>
            <p class="msg ${msg ? 'msg--err' : ''}" id="authMsg">${esc(msg)}</p>
            <button type="button" class="linkbtn" id="forgot">¿Olvidaste tu contraseña?</button>
            <p class="small muted">Administradores: pueden ingresar con su correo.</p>
          </form>`}
          ${GF.mode === 'demo' ? `
          <div class="auth__demo">
            <p class="small muted">Demo: entra con un usuario de ejemplo</p>
            <div class="row">
              <button class="b b--ghost" data-demo="socio">Entrar como socio</button>
              <button class="b b--ghost" data-demo="admin">Entrar como administrador</button>
            </div>
          </div>` : ''}
        </div>
      </section>`;

    $$('[data-auth]').forEach(b => b.onclick = () => { state.authTab = b.dataset.auth; renderAuth(); });
    $$('[data-demo]').forEach(b => b.onclick = async () => {
      await GF.auth.demoLogin(b.dataset.demo);
      if (b.dataset.demo === 'admin') location.href = 'admin.html'; else boot();
    });
    const out = $('#authMsg');
    const fail = (m) => { out.className = 'msg msg--err'; out.textContent = m; };

    $('#fLogin')?.addEventListener('submit', async e => {
      e.preventDefault(); const f = new FormData(e.target);
      try { const r = await GF.auth.signIn(String(f.get('usuario') || '').trim(), f.get('password')); if (r.profile?.rol === 'admin') location.href = 'admin.html'; else boot(); }
      catch (err) { fail(err.message); }
    });
    $('#forgot')?.addEventListener('click', async () => {
      const id = $('#fLogin [name=usuario]').value.trim();
      if (id.includes('@')) {
        try { await GF.auth.resetPassword(id); out.className = 'msg msg--ok'; out.textContent = 'Te enviamos un correo para cambiar tu contraseña.'; }
        catch (err) { fail(err.message); }
        return;
      }
      const wa = GF.waLink(GF.cfg.whatsappGym, `Hola, olvidé mi contraseña de Forever. Mi celular es ${id || '...'}.`);
      out.className = 'msg msg--ok';
      out.innerHTML = `Escríbele al gym por WhatsApp y te ayudarán a cambiarla. <a href="${wa}" target="_blank" rel="noopener" style="text-decoration:underline">Abrir WhatsApp</a>`;
    });
    $('#fReg')?.addEventListener('submit', async e => {
      e.preventDefault(); const f = new FormData(e.target);
      const d = Object.fromEntries(f); d.nombre = (d.nombre || '').trim();
      if (!d.nombre || !d.telefono || !d.password) return fail('Completa todos los campos.');
      if (GF.normPhone(d.telefono).length !== 9) return fail('Revisa tu número de celular (9 dígitos).');
      if (d.password.length < 6) return fail('La contraseña debe tener al menos 6 caracteres.');
      if (!d.ok) return fail('Debes aceptar el uso de tus datos para continuar.');
      try {
        const r = await GF.auth.signUp(d);
        if (r.needsConfirm) { out.className = 'msg msg--ok'; out.textContent = 'Te enviamos un correo para confirmar tu cuenta. Ábrelo y luego ingresa.'; return; }
        boot();
      } catch (err) { fail(err.message); }
    });
  }

  /* =========================================================
     ZONA DEL SOCIO
     ========================================================= */
  const puedeVer = () => ['activo', 'por_vencer'].includes(estadoDe(me).key);
  function lockedView() {
    const st = estadoDe(me);
    const T = {
      pendiente: ['Tu cuenta aún no está activa', 'Cuando el gimnasio confirme tu pago y active tu plan, aquí verás tu semana, todos los ejercicios, las rutinas y tu alimentación.'],
      vencido: ['Tu plan venció', 'Renueva tu plan para volver a ver tu semana, los ejercicios, las rutinas y tu alimentación.'],
      suspendido: ['Tu cuenta está suspendida', 'Comunícate con el gimnasio para más información.'],
    }[st.key] || ['Contenido no disponible', ''];
    $('#view').innerHTML = `<div class="locked"><div style="font-size:34px;margin-bottom:8px">🔒</div><strong>${esc(T[0])}</strong><p class="muted">${esc(T[1])}</p>
      <p style="margin-top:16px"><button class="b b--ghost" data-go-plan>Ver mi plan y precios</button></p></div>`;
    $('[data-go-plan]').onclick = () => { state.tab = 'plan'; renderApp(); };
  }
  function statusBanner() {
    const st = estadoDe(me);
    const plan = cat.planes.find(p => p.id === me.plan_id);
    const venc = me.fecha_vencimiento ? D.fmt(me.fecha_vencimiento, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const wa = (t) => `<a class="b b--wa" target="_blank" rel="noopener" href="${waLink(cfg.whatsappGym, t)}">${UI.waIcon} Escribir al gym</a>`;
    const M = {
      pendiente: ['⏳', 'Tu cuenta está pendiente de activación', 'Paga en recepción o envía tu comprobante (Yape/Plin) por WhatsApp. El administrador activará tu plan.', wa(`Hola, soy ${me.nombre}. Me registré en la web y quiero activar mi plan.`)],
      activo: ['✓', `Plan ${plan ? plan.nombre : ''} activo`, `Vence el ${venc} · te quedan ${st.dias} días.`, ''],
      por_vencer: ['!', st.dias === 0 ? 'Tu plan vence hoy' : `Tu plan vence en ${st.dias} ${st.dias === 1 ? 'día' : 'días'}`, `Vence el ${venc}. Renueva para no perder tus rutinas.`, wa(`Hola, soy ${me.nombre}. Quiero renovar mi plan ${plan ? plan.nombre : ''}.`)],
      vencido: ['✕', 'Tu plan venció', `Venció el ${venc}. Renueva para volver a ver tu semana.`, wa(`Hola, soy ${me.nombre}. Quiero renovar mi plan.`)],
      suspendido: ['✕', 'Tu cuenta está suspendida', 'Comunícate con el gimnasio para más información.', wa(`Hola, soy ${me.nombre}. Mi cuenta aparece suspendida.`)],
    }[st.key];
    return `<div class="status status--${st.key}"><div class="status__icon">${M[0]}</div><div class="status__txt"><strong>${esc(M[1])}</strong><span>${esc(M[2])}</span></div>${M[3]}</div>`;
  }

  function renderApp() {
    const first = me.nombre.split(' ')[0];
    const lock = puedeVer() ? '' : ' 🔒';
    const tabs = [['semana', 'Mi semana' + lock], ['ejercicios', 'Ejercicios' + lock], ['rutinas', 'Rutinas' + lock], ['plan', 'Mi plan']];
    app.innerHTML = `
      ${UI.demoBar()}
      <header class="app-top">${UI.logo}
        <div class="app-top__right">
          <a href="index.html" class="hide-sm">Ver la web</a>
          ${me.rol === 'admin' ? '<a href="admin.html">Panel admin</a>' : ''}
          <span class="app-top__user"><span class="avatar">${esc(UI.initials(me.nombre))}</span><span class="hide-sm">${esc(first)}</span></span>
          <button class="b b--ghost b--sm" id="logout">Salir</button>
        </div>
      </header>
      <main class="wrap">
        <h1 class="app-title">Hola, <em>${esc(first)}</em></h1>
        <p class="app-sub">${esc(AREAS[me.area] || '')} · ${esc(D.fmtLong(new Date()))}</p>
        ${statusBanner()}
        <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-tab="${k}" class="${state.tab === k ? 'is-on' : ''}">${l}</button>`).join('')}</div>
        <section id="view"></section>
      </main>`;
    $('#logout').onclick = async () => { await GF.auth.signOut(); me = null; renderAuth(); };
    $$('[data-tab]').forEach(b => b.onclick = () => { state.tab = b.dataset.tab; $$('[data-tab]').forEach(x => x.classList.toggle('is-on', x === b)); renderView(); });
    renderView();
  }

  function renderView() {
    if (state.tab !== 'plan' && !puedeVer()) return lockedView();
    ({ semana: viewSemana, ejercicios: viewEjercicios, rutinas: viewRutinas, plan: viewPlan })[state.tab]();
  }

  /* ---------- MI SEMANA ---------- */
  async function viewSemana() {
    const v = $('#view');
    const st = estadoDe(me);
    if (!['activo', 'por_vencer'].includes(st.key)) {
      v.innerHTML = `<div class="locked"><strong>${st.key === 'pendiente' ? 'Tu semana aparecerá cuando se active tu plan' : 'Tu semana está bloqueada'}</strong>
        <p class="muted">${st.key === 'pendiente' ? 'Mientras tanto puedes ver todos los ejercicios y rutinas en las otras pestañas.' : 'Renueva tu plan para volver a ver tus rutinas y tu alimentación.'}</p></div>`;
      return;
    }
    v.innerHTML = '<p class="muted">Cargando tu semana…</p>';
    const sem = await GF.semanas.get(me.id, state.week);
    const monday = D.parse(state.week);
    const todayIso = D.iso(D.today());
    const thisWeek = state.week === D.iso(D.monday(new Date()));
    const dias = sem?.dias || {};

    const dayBtn = i => {
      const date = D.add(monday, i - 1), d = dias[i] || {}, r = GF.entrenoDia(d, cat.rutinas);
      const what = r ? esc(r.titulo) : (sem ? (d.nota ? 'Descanso · ver nota' : 'Descanso') : '—');
      return `<button class="wday ${D.iso(date) === todayIso ? 'is-today' : ''} ${state.day === i ? 'is-sel' : ''}" data-day="${i}">
        <span class="wday__name">${DIAS[i - 1].slice(0, 3)}</span><span class="wday__num">${date.getDate()}</span>
        <span class="wday__what ${r ? '' : 'wday__what--rest'}">${what}</span></button>`;
    };

    v.innerHTML = `
      <div class="week-head">
        <h2>Semana del ${esc(UI.weekLabel(state.week))}</h2>
        <button class="b b--ghost b--sm" data-w="-1" aria-label="Semana anterior">←</button>
        ${thisWeek ? '' : '<button class="b b--ghost b--sm" data-w="0">Esta semana</button>'}
        <button class="b b--ghost b--sm" data-w="1" aria-label="Semana siguiente">→</button>
      </div>
      ${sem?.nota ? `<div class="coach-note"><span>💬</span><div><b>Nota de tu entrenador</b>${esc(sem.nota)}</div></div>` : ''}
      ${sem ? `<div class="week">${[1, 2, 3, 4, 5, 6, 7].map(dayBtn).join('')}</div><div id="dayPanel"></div>`
            : `<div class="empty"><strong>Tu entrenador aún no publicó esta semana</strong>Cuando lo haga, aquí verás tu rutina y tu alimentación de cada día. Mientras tanto, revisa la pestaña Rutinas.</div>`}`;

    $$('[data-w]', v).forEach(b => b.onclick = () => {
      const n = +b.dataset.w;
      state.week = n === 0 ? D.iso(D.monday(new Date())) : D.iso(D.add(monday, 7 * n));
      state.day = state.week === D.iso(D.monday(new Date())) ? D.weekday(new Date()) : 1;
      viewSemana();
    });
    $$('[data-day]', v).forEach(b => b.onclick = () => { state.day = +b.dataset.day; $$('[data-day]', v).forEach(x => x.classList.toggle('is-sel', x === b)); dayPanel(dias); });
    if (sem) dayPanel(dias);
  }

  function dayPanel(dias) {
    const p = $('#dayPanel'); if (!p) return;
    const d = dias[state.day] || {}, r = GF.entrenoDia(d, cat.rutinas);
    const date = D.add(D.parse(state.week), state.day - 1);
    const comidas = d.comidas || {};
    const hayComida = COMIDAS.some(([k]) => (comidas[k] || '').trim());
    p.innerHTML = `
      <div class="daypanel">
        <div class="daypanel__head">
          <h3>${esc(DIAS[state.day - 1])} <em style="font-size:.6em">${esc(D.fmt(date, { day: 'numeric', month: 'long' }))}</em></h3>
          <div class="tabs tabs--sm" style="margin:0"><button data-sub="entreno" class="${state.sub === 'entreno' ? 'is-on' : ''}">Entrenamiento</button><button data-sub="comida" class="${state.sub === 'comida' ? 'is-on' : ''}">Alimentación</button></div>
        </div>
        ${d.nota ? `<div class="coach-note"><span>📝</span><div><b>Indicación del día</b>${esc(d.nota)}</div></div>` : ''}
        ${state.sub === 'entreno'
          ? (r ? `<div><p class="small muted" style="margin-bottom:10px">${esc(r.titulo)}${r.descripcion ? ' · ' + esc(r.descripcion) : ''}</p>${exList(r)}</div>`
               : `<div class="empty"><strong>Día de descanso</strong>Recupera, hidrátate y duerme bien.</div>`)
          : (hayComida ? `<div class="meals">${COMIDAS.map(([k, l]) => (comidas[k] || '').trim() ? `<div class="meal"><b>${l}</b>${esc(comidas[k])}</div>` : '').join('')}</div>
               <p class="disclaimer">Recomendaciones generales de tu entrenador. Para un plan nutricional personalizado consulta a un nutricionista.</p>`
               : `<div class="empty"><strong>Sin recomendaciones para este día</strong>Mantén una alimentación balanceada e hidrátate.</div>`)}
      </div>`;
    $$('[data-sub]', p).forEach(b => b.onclick = () => { state.sub = b.dataset.sub; dayPanel(dias); });
    bindExOpen(p);
  }

  function exList(r) {
    return `<div class="ex-list">${(r.items || []).map((it, i) => {
      const e = exById(it.ejercicio_id);
      if (!e) return '';
      return `<div class="ex-row" data-ex="${e.id}" data-it="${esc(JSON.stringify(it))}" role="button" tabindex="0">
        <div class="ex-row__img">${thumb(e)}</div>
        <div><h4>${i + 1}. ${esc(e.nombre)}</h4><p>${esc(e.grupo || '')}${it.nota ? ' · ' + esc(it.nota) : ''}</p></div>
        <div class="ex-row__sets">${UI.sets(it)}</div>
        <span class="ex-row__open">Ver ›</span></div>`;
    }).join('')}</div>`;
  }

  /* ---------- BIBLIOTECA DE EJERCICIOS (todos los socios ven todo) ---------- */
  function viewEjercicios() {
    const v = $('#view');
    const pool = cat.ejercicios.filter(e => state.area === 'todos' || e.area === state.area);
    const grupos = ['Todos', ...new Set(pool.map(e => e.grupo).filter(Boolean))];
    if (!grupos.includes(state.grupo)) state.grupo = 'Todos';
    const q = state.q.toLowerCase();
    const list = pool.filter(e => (state.grupo === 'Todos' || e.grupo === state.grupo) && (!q || e.nombre.toLowerCase().includes(q)));
    v.innerHTML = `
      <div class="toolbar">
        <div class="chips">${[['todos', 'Todo'], ['gym', 'Gym'], ['danza', 'Dance']].map(([k, l]) => `<button class="chip ${state.area === k ? 'is-on' : ''}" data-area="${k}">${l}</button>`).join('')}</div>
        <div class="toolbar__right"><input class="input search" id="q" placeholder="Buscar ejercicio…" value="${esc(state.q)}" /></div>
      </div>
      <div class="chips">${grupos.map(g => `<button class="chip ${state.grupo === g ? 'is-on' : ''}" data-grupo="${esc(g)}">${esc(g)}</button>`).join('')}</div>
      ${list.length ? `<div class="grid grid--4">${list.map(e => `
        <button class="ex-card" data-ex="${e.id}">
          <div class="ex-card__img">${thumb(e)}</div>
          <div class="ex-card__body"><h4>${esc(e.nombre)}</h4><span class="small muted">${esc(e.grupo || '')}</span></div>
        </button>`).join('')}</div>` : '<div class="empty"><strong>No hay ejercicios con ese filtro</strong></div>'}`;
    $$('[data-area]', v).forEach(b => b.onclick = () => { state.area = b.dataset.area; state.grupo = 'Todos'; viewEjercicios(); });
    $$('[data-grupo]', v).forEach(b => b.onclick = () => { state.grupo = b.dataset.grupo; viewEjercicios(); });
    const q$ = $('#q', v); q$.oninput = () => { state.q = q$.value; const pos = q$.selectionStart; viewEjercicios(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); };
    bindExOpen(v);
  }

  /* ---------- RUTINAS (todas visibles) ---------- */
  function viewRutinas() {
    const v = $('#view');
    const list = cat.rutinas.filter(r => state.area === 'todos' || r.area === state.area);
    v.innerHTML = `
      <div class="toolbar"><div class="chips">${[['todos', 'Todo'], ['gym', 'Gym'], ['danza', 'Dance']].map(([k, l]) => `<button class="chip ${state.area === k ? 'is-on' : ''}" data-area="${k}">${l}</button>`).join('')}</div></div>
      <p class="small muted" style="margin-bottom:14px">Todas las rutinas del gimnasio. Tu entrenador te asigna las de cada día en <b>Mi semana</b>.</p>
      <div class="grid">${list.map(r => `
        <details class="rut"><summary><div><h4>${esc(r.nombre)}</h4><p>${(r.items || []).length} ejercicios${r.descripcion ? ' · ' + esc(r.descripcion) : ''}</p></div>${UI.areaTag(r.area)}</summary>
        <div class="rut__body">${exList(r)}</div></details>`).join('') || '<div class="empty"><strong>Aún no hay rutinas publicadas</strong></div>'}</div>`;
    $$('[data-area]', v).forEach(b => b.onclick = () => { state.area = b.dataset.area; viewRutinas(); });
    bindExOpen(v);
  }

  /* ---------- MI PLAN ---------- */
  function viewPlan() {
    const st = estadoDe(me), plan = cat.planes.find(p => p.id === me.plan_id);
    const f = d => d ? D.fmt(d, { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
    $('#view').innerHTML = `
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr));align-items:start">
        <div class="card"><h3>Mi membresía</h3>
          <dl class="kv">
            <div><dt>Estado</dt><dd>${UI.badge(st)}</dd></div>
            <div><dt>Plan</dt><dd>${esc(plan ? plan.nombre : '—')}</dd></div>
            <div><dt>Inicio</dt><dd>${f(me.fecha_inicio)}</dd></div>
            <div><dt>Vencimiento</dt><dd>${f(me.fecha_vencimiento)}</dd></div>
            <div><dt>Área</dt><dd>${esc(AREAS[me.area] || '')}</dd></div>
          </dl>
          <a class="b b--wa" style="margin-top:18px" target="_blank" rel="noopener" href="${waLink(cfg.whatsappGym, `Hola, soy ${me.nombre}. Quiero consultar sobre mi plan.`)}">${UI.waIcon} Consultar por WhatsApp</a>
        </div>
        <div class="card"><h3>Mis datos</h3>
          <dl class="kv">
            <div><dt>Nombre</dt><dd>${esc(me.nombre)}</dd></div>
            <div><dt>Celular</dt><dd>${esc(me.telefono || '—')}</dd></div>
            ${me.email && !GF.isPhoneEmail(me.email) ? `<div><dt>Correo</dt><dd>${esc(me.email)}</dd></div>` : ''}
          </dl>
          <p class="small muted" style="margin-top:14px">¿Algún dato está mal? Pídele al gimnasio que lo corrija.</p>
        </div>
        <div class="card"><h3>Planes disponibles</h3>
          <dl class="kv">${cat.planes.map(p => `<div><dt>${esc(p.nombre)} <span class="small">(${p.dias} días)</span></dt><dd>S/ ${esc(p.precio)}</dd></div>`).join('')}</dl>
        </div>
      </div>`;
  }

  /* ---------- Detalle de un ejercicio ---------- */
  const exDlg = UI.dialog('dlgEx');
  function bindExOpen(root) {
    $$('[data-ex]', root).forEach(el => {
      const open = () => {
        const e = exById(el.dataset.ex); if (!e) return;
        let it = null; try { it = el.dataset.it ? JSON.parse(el.dataset.it) : null; } catch (err) {}
        exDlg.innerHTML = `<div class="dlg__head"><h3>${esc(e.nombre)}</h3><button class="x" data-close aria-label="Cerrar">✕</button></div>
          <div class="dlg__body"><div class="ex-detail__img">${thumb(e)}</div>
          ${it ? UI.sets(it) : ''}${it && it.nota ? `<p class="small" style="margin:10px 0 0">📝 ${esc(it.nota)}</p>` : ''}
          <p style="margin:14px 0 10px">${UI.areaTag(e.area)} <span class="small muted">${esc(e.grupo || '')}</span></p>
          <p>${esc(e.descripcion || 'Sin indicaciones todavía.')}</p></div>`;
        exDlg.showModal();
      };
      el.onclick = open;
      el.onkeydown = ev => { if (ev.key === 'Enter') open(); };
    });
  }

  if (GF.auth.onRecovery) GF.auth.onRecovery(async () => {
    const pw = prompt('Escribe tu nueva contraseña (mínimo 6 caracteres):');
    if (pw && pw.length >= 6) { try { await GF.auth.updatePassword(pw); toast('Contraseña actualizada'); } catch (e) { alert(e.message); } }
  });

  boot();
})();
