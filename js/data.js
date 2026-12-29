/* =========================================================
   GYM FOREVER — capa de datos
   Misma interfaz con dos "motores":
   - DEMO: localStorage (sin servidor; para presentar)
   - SUPABASE: base de datos real (cuando config.js tiene las claves)
   ========================================================= */
(() => {
  const cfg = window.GF_CONFIG || {};
  // ?demo=1 abre el modo demostración (datos de ejemplo solo en este navegador) aunque haya
  // base de datos real; se recuerda al cambiar de página. ?demo=0 vuelve a la base de datos real.
  let forceDemo = false;
  try {
    const q = new URLSearchParams(location.search).get('demo');
    if (q === '1') localStorage.setItem('gf_demo', '1');
    if (q === '0') localStorage.removeItem('gf_demo');
    forceDemo = localStorage.getItem('gf_demo') === '1';
  } catch (e) {}
  const useSupabase = !forceDemo && !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase);

  /* ---------- Utilidades ---------- */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + Math.random().toString(16).slice(2));

  /* ---------- Fechas (hora local de Lima) ---------- */
  const pad = n => String(n).padStart(2, '0');
  const D = {
    iso: d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    parse: s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); },
    today: () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; },
    add: (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; },
    diff: (a, b) => Math.round((a - b) / 86400000), // días de b a a
    weekday: d => ((d.getDay() + 6) % 7) + 1,        // lunes = 1 ... domingo = 7
    monday: d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (((x.getDay() + 6) % 7))); return x; },
    fmt: (d, opts = { day: 'numeric', month: 'short' }) => (typeof d === 'string' ? D.parse(d) : d).toLocaleDateString('es-PE', opts),
    fmtLong: d => D.fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }),
  };
  const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const COMIDAS = [['desayuno', 'Desayuno'], ['media_manana', 'Media mañana'], ['almuerzo', 'Almuerzo'], ['cena', 'Cena']];

  /* ---------- Estado del socio (se calcula al momento) ---------- */
  const estadoDe = (p) => {
    if (!p) return { key: 'pendiente', label: 'Pendiente', dias: null };
    if (p.estado === 'suspendido') return { key: 'suspendido', label: 'Suspendido', dias: null };
    if (p.estado !== 'activo' || !p.fecha_vencimiento) return { key: 'pendiente', label: 'Pendiente', dias: null };
    const dias = D.diff(D.parse(p.fecha_vencimiento), D.today());
    if (dias < 0) return { key: 'vencido', label: 'Vencido', dias };
    if (dias <= (cfg.avisoDias ?? 5)) return { key: 'por_vencer', label: dias === 0 ? 'Vence hoy' : `Vence en ${dias} d`, dias };
    return { key: 'activo', label: 'Activo', dias };
  };
  const AREAS = { gym: 'Forever Gym', danza: 'Forever Dance', ambos: 'Gym + Dance' };

  /* Entrenamiento de un día de la semana.
     Nuevo formato: { titulo, items:[{ejercicio_id, series, reps, descanso, nota}] }.
     Formato anterior (solo rutina_id) se sigue leyendo desde la rutina. */
  const entrenoDia = (d, rutinas) => {
    if (!d) return null;
    if (Array.isArray(d.items) && d.items.length) return { titulo: d.titulo || 'Entrenamiento', descripcion: '', items: d.items };
    const r = d.rutina_id && (rutinas || []).find(x => x.id === d.rutina_id);
    return r && (r.items || []).length ? { titulo: d.titulo || r.nombre, descripcion: r.descripcion || '', items: r.items } : null;
  };

  /* ---------- WhatsApp (envío manual: abre WhatsApp con el texto listo) ---------- */
  const waNumber = tel => { let n = String(tel || '').replace(/\D/g, ''); if (n.length === 9) n = '51' + n; return n; };
  const waLink = (tel, text) => `https://api.whatsapp.com/send?phone=${waNumber(tel)}${text ? '&text=' + encodeURIComponent(text) : ''}`; // directo: el atajo wa.me estropea los emojis
  // Los socios entran con su celular: por dentro se guarda como un "correo interno"
  // (51 + 9 dígitos @socios.forevergymoroya.com). Nunca se le envía nada.
  const PHONE_DOMAIN = 'socios.forevergymoroya.com';
  const normPhone = t => { let d = String(t || '').replace(/\D/g, ''); if (d.length === 11 && d.startsWith('51')) d = d.slice(2); return d; };
  const phoneEmail = t => `51${normPhone(t)}@${PHONE_DOMAIN}`;
  const loginId = v => String(v || '').includes('@') ? String(v).trim().toLowerCase() : phoneEmail(v);
  const isPhoneEmail = e => String(e || '').toLowerCase().endsWith('@' + PHONE_DOMAIN);
  // Reduce una foto para la web: máximo 1600 px de ancho, formato WebP (~150–300 KB)
  const shrinkImage = (file, max = 1600, q = .82) => new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / img.width), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error('No se pudo procesar la imagen.')), 'image/webp', q);
    };
    img.onerror = () => rej(new Error('Ese archivo no es una imagen válida.'));
    img.src = url;
  });
  // Planes que se muestran en la web: por cada área, el plan de 30 días más antiguo.
  // (Planes nuevos nunca reemplazan a estos.)
  const webPlanIds = planes => ['gym', 'danza', 'ambos'].map(area => planes
    .map((p, i) => ({ p, i })).filter(({ p }) => p.area === area && Number(p.dias) === 30)
    .sort((a, b) => String(a.p.created_at || '').localeCompare(String(b.p.created_at || '')) || String(a.p.id).localeCompare(String(b.p.id)))[0]?.p.id).filter(Boolean);
  // Tiempo pagado en palabras: 60 días → "2 meses". Tolera meses de calendario (59–62 días).
  const diasTxt = d => { const m = Math.round(d / 30); return m >= 1 && Math.abs(d - m * 30) <= Math.max(2, Math.ceil(m / 2)) ? `${m} ${m === 1 ? 'mes' : 'meses'}` : `${d} ${d === 1 ? 'día' : 'días'}`; };
  const tiempoPagado = (ini, fin) => { if (!ini || !fin) return ''; const d = Math.round((D.parse(fin) - D.parse(ini)) / 864e5) + 1; return d > 0 ? diasTxt(d) : ''; };
  const pageUrl = file => new URL(file, location.href).href.split('#')[0].split('?')[0];

  /* =========================================================
     MOTOR DEMO (localStorage)
     ========================================================= */
  const KEY = 'gymforever_demo_v1';
  const seed = () => {
    const t = D.today();
    const ex = (nombre, grupo, area, descripcion) => ({ id: uid(), nombre, grupo, area, descripcion, imagen_url: '', created_at: new Date().toISOString() });
    // Catálogo real (ejercicios/catalogo.js) + ejemplos de baile
    const ejercicios = [
      ...(window.GF_CATALOGO || []).map(e => ({ ...e, created_at: new Date().toISOString() })),
      ex('Paso básico de salsa', 'Salsa', 'danza', 'Tiempos 1-2-3, 5-6-7. Peso en la parte delantera del pie.'),
      ex('Giro derecho', 'Salsa', 'danza', 'Prepara en el 5, gira en 6-7 con la mirada fija (spotting).'),
      ex('Paso básico de bachata', 'Bachata', 'danza', 'Tres pasos y toque en el 4. Rodillas sueltas y cadera relajada.'),
      ex('Bounce electrónico', 'Electrónica', 'danza', 'Rebote en rodillas al ritmo del beat, brazos sueltos y mucha energía.'),
    ];
    const byName = n => (ejercicios.find(e => e.nombre === n) || ejercicios[0]).id;
    const it = (n, series, reps, descanso, nota = '') => ({ ejercicio_id: byName(n), series, reps, descanso, nota });
    const rutinas = [
      { id: uid(), nombre: 'Pierna A', area: 'gym', descripcion: 'Fuerza de tren inferior.', items: [it('Sentadilla con barra', 4, '8-10', '90 s'), it('Zancadas con mancuernas', 3, '10 c/pierna', '60 s'), it('Empuje de cadera con barra', 3, '12', '60 s'), it('Plancha', 3, '40 s', '30 s')] },
      { id: uid(), nombre: 'Empuje: pecho, hombro y tríceps', area: 'gym', descripcion: 'Día de empuje.', items: [it('Press de banca con barra', 4, '8', '90 s'), it('Press militar de pie', 3, '10', '75 s'), it('Fondos en banco', 3, '12', '60 s')] },
      { id: uid(), nombre: 'Tracción: espalda y bíceps', area: 'gym', descripcion: 'Día de tirón.', items: [it('Dominadas', 4, '6-8', '90 s'), it('Remo inclinado con barra agarre prono', 4, '10', '75 s'), it('Curl con barra', 3, '12', '60 s')] },
      { id: uid(), nombre: 'Full body principiante', area: 'gym', descripcion: 'Para las primeras semanas.', items: [it('Sentadilla con barra', 3, '10', '90 s', 'Peso ligero, técnica primero'), it('Press de banca con barra', 3, '10', '90 s'), it('Remo inclinado con barra agarre prono', 3, '10', '75 s'), it('Escalador', 3, '10', '45 s')] },
      { id: uid(), nombre: 'Salsa: repaso', area: 'danza', descripcion: 'Repaso en casa de lo visto en clase, 20 minutos.', items: [it('Paso básico de salsa', 3, '2 min', '30 s'), it('Giro derecho', 4, '8 giros', '30 s', 'Frente al espejo')] },
      { id: uid(), nombre: 'Bachata y electrónica: repaso', area: 'danza', descripcion: 'Repaso en casa de lo visto en clase.', items: [it('Paso básico de bachata', 3, '2 min', '30 s'), it('Bounce electrónico', 3, '1 canción', '30 s')] },
    ];
    const planes = [
      { id: uid(), nombre: 'Gym mensual', area: 'gym', dias: 30, precio: 129 },
      { id: uid(), nombre: 'Forever Dance mensual', area: 'danza', dias: 30, precio: 139 },
      { id: uid(), nombre: 'Forever Total mensual', area: 'ambos', dias: 30, precio: 189 },
      { id: uid(), nombre: 'Gym trimestral', area: 'gym', dias: 90, precio: 349 },
    ];
    const prof = (nombre, email, telefono, area, estado, planIdx, inicioOffset) => {
      const p = { id: uid(), nombre, email, telefono, area, rol: 'socio', estado, plan_id: null, fecha_inicio: null, fecha_vencimiento: null, nota_pago: '', created_at: D.add(t, -40).toISOString() };
      if (planIdx != null) { const pl = planes[planIdx]; const ini = D.add(t, inicioOffset); p.plan_id = pl.id; p.fecha_inicio = D.iso(ini); p.fecha_vencimiento = D.iso(D.add(ini, pl.dias - 1)); p.nota_pago = 'Yape'; }
      return p;
    };
    const admin = { id: uid(), nombre: 'Administrador Forever', email: 'admin@demo', telefono: cfg.whatsappGym, area: 'ambos', rol: 'admin', estado: 'activo', created_at: new Date().toISOString() };
    const demoSocio = prof('Socio Demo', 'socio@demo', '999111222', 'gym', 'activo', 0, -8);
    const profiles = [admin, demoSocio,
      prof('Camila Rojas', 'camila@demo', '987654321', 'ambos', 'activo', 2, -10),
      prof('Diego Martínez', 'diego@demo', '912345678', 'gym', 'activo', 0, -27),
      prof('Lucía Paredes', 'lucia@demo', '956789123', 'danza', 'activo', 1, -32),
      prof('Andrés Torres', 'andres@demo', '934567812', 'gym', 'pendiente', null),
      prof('Valeria Quispe', 'valeria@demo', '945612378', 'danza', 'pendiente', null),
    ];
    const r = n => rutinas.find(x => x.nombre === n).id;
    const comida = (desayuno, media_manana, almuerzo, cena) => ({ desayuno, media_manana, almuerzo, cena });
    const c1 = comida('Avena con plátano y 2 huevos', 'Yogur natural con fruta', 'Pollo a la plancha, quinua y ensalada', 'Pescado al vapor con verduras');
    const c2 = comida('Pan integral con palta y huevo', 'Un puñado de maní', 'Lentejas con arroz y ensalada', 'Tortilla de verduras');
    const semana = {
      1: { rutina_id: r('Pierna A'), nota: 'Sube 2.5 kg en la sentadilla si la semana pasada te salió fácil.', comidas: c1 },
      2: { rutina_id: r('Empuje: pecho, hombro y tríceps'), nota: '', comidas: c2 },
      3: { rutina_id: '', nota: 'Descanso activo: camina 30 minutos.', comidas: c1 },
      4: { rutina_id: r('Tracción: espalda y bíceps'), nota: '', comidas: c2 },
      5: { rutina_id: r('Full body principiante'), nota: '', comidas: c1 },
      6: { rutina_id: '', nota: '', comidas: c2 },
      7: { rutina_id: '', nota: '', comidas: comida('', '', 'Día libre: come con moderación', '') },
    };
    const semanas = [{ id: uid(), socio_id: demoSocio.id, semana_inicio: D.iso(D.monday(t)), dias: semana, nota: '¡Buena semana! Prioriza dormir 7–8 horas.' }];
    return { profiles, planes, ejercicios, rutinas, semanas, sessionId: null };
  };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
  let db = load(); if (!db) { db = seed(); localStorage.setItem(KEY, JSON.stringify(db)); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { alert('El navegador no tiene espacio para guardar más (modo demo). Usa imágenes más livianas.'); throw e; } };
  const clone = o => JSON.parse(JSON.stringify(o));
  const upsert = (list, item) => { if (!item.id) item.id = uid(); const i = list.findIndex(x => x.id === item.id); if (i >= 0) list[i] = { ...list[i], ...item }; else list.push(item); save(); return clone(item); };
  const del = (list, id) => { const i = list.findIndex(x => x.id === id); if (i >= 0) list.splice(i, 1); save(); };
  // Igual que las reglas de Supabase: solo el admin o un socio con plan vigente ven ejercicios, rutinas y semanas
  const canSeeContent = (socioId) => {
    const me = db.profiles.find(p => p.id === db.sessionId);
    if (!me) return false;
    if (me.rol === 'admin') return true;
    return ['activo', 'por_vencer'].includes(estadoDe(me).key) && (socioId == null || socioId === me.id);
  };
  const requireAdmin = () => { const me = db.profiles.find(p => p.id === db.sessionId); if (!me || me.rol !== 'admin') throw new Error('Solo el administrador puede hacer esto.'); };

  const demo = {
    auth: {
      async session() { const p = db.profiles.find(x => x.id === db.sessionId); return p ? { profile: clone(p) } : null; },
      async signIn(id, password) {
        const email = loginId(id);
        const p = db.profiles.find(x => x.email.toLowerCase() === email || (!String(id).includes('@') && normPhone(x.telefono) === normPhone(id)));
        if (!p) throw new Error('No existe una cuenta con ese celular (modo demo).');
        db.sessionId = p.id; save(); return { profile: clone(p) };
      },
      async demoLogin(rol) { const p = db.profiles.find(x => rol === 'admin' ? x.rol === 'admin' : x.email === 'socio@demo'); db.sessionId = p.id; save(); },
      async signUp({ nombre, telefono, password, area }) {
        telefono = normPhone(telefono); const email = phoneEmail(telefono);
        if (db.profiles.some(x => normPhone(x.telefono) === telefono)) throw new Error('Ya existe una cuenta con ese celular. Ingresa con tu contraseña.');
        const p = { id: uid(), nombre, telefono, email, area, rol: 'socio', estado: 'pendiente', plan_id: null, fecha_inicio: null, fecha_vencimiento: null, nota_pago: '', created_at: new Date().toISOString() };
        db.profiles.push(p); db.sessionId = p.id; save(); return { needsConfirm: false };
      },
      async signOut() { db.sessionId = null; save(); },
      async resetPassword() { throw new Error('En modo demo no hay correos. Al conectar Supabase se envía un enlace para cambiar la contraseña.'); },
    },
    catalog: {
      async ejercicios() { if (!canSeeContent()) return []; return clone(db.ejercicios).sort((a, b) => a.nombre.localeCompare(b.nombre)); },
      async saveEjercicio(e) { requireAdmin(); return upsert(db.ejercicios, e); },
      async deleteEjercicio(id) { requireAdmin(); del(db.ejercicios, id); },
      async uploadImagen(file) {
        // En demo la imagen se reduce y se guarda dentro del navegador.
        // Los GIF se guardan tal cual para no perder la animación.
        return await new Promise((res, rej) => {
          const img = new Image(), rd = new FileReader();
          const isGif = file.type === 'image/gif';
          rd.onload = () => { if (isGif) res(rd.result); else img.src = rd.result; }; rd.onerror = rej;
          img.onload = () => { const s = Math.min(1, 640 / img.width); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .75)); };
          rd.readAsDataURL(file);
        });
      },
      async rutinas() { if (!canSeeContent()) return []; return clone(db.rutinas).sort((a, b) => a.nombre.localeCompare(b.nombre)); },
      async saveRutina(r) { requireAdmin(); return upsert(db.rutinas, r); },
      async deleteRutina(id) { requireAdmin(); del(db.rutinas, id); },
      async planes() { return clone(db.planes); },
      async savePlan(p) { requireAdmin(); return upsert(db.planes, p); },
      async deletePlan(id) { requireAdmin(); del(db.planes, id); },
    },
    socios: {
      async list() { requireAdmin(); return clone(db.profiles.filter(p => p.rol === 'socio')).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
      async create({ nombre, telefono, password, area }) {
        requireAdmin(); telefono = normPhone(telefono);
        if (db.profiles.some(x => normPhone(x.telefono) === telefono)) throw new Error('Ya existe una cuenta con ese celular.');
        const p = { id: uid(), nombre, telefono, email: phoneEmail(telefono), area, rol: 'socio', estado: 'pendiente', plan_id: null, fecha_inicio: null, fecha_vencimiento: null, nota_pago: '', created_at: new Date().toISOString() };
        db.profiles.push(p); save(); return p.id;
      },
      async update(id, patch) { requireAdmin(); const p = db.profiles.find(x => x.id === id); Object.assign(p, patch); save(); return clone(p); },
      async setPassword(id, clave) { requireAdmin(); db.profiles.find(x => x.id === id).clave = clave; save(); },
      async getPassword(id) { requireAdmin(); return db.profiles.find(x => x.id === id).clave || null; },
      async setPhone(id, telefono) {
        requireAdmin(); telefono = normPhone(telefono);
        if (db.profiles.some(x => x.id !== id && normPhone(x.telefono) === telefono)) throw new Error('Ese celular ya tiene otra cuenta.');
        const p = db.profiles.find(x => x.id === id); p.telefono = telefono; if (isPhoneEmail(p.email)) p.email = phoneEmail(telefono); save();
      },
      async remove(id) { requireAdmin(); del(db.profiles, id); db.semanas = db.semanas.filter(s => s.socio_id !== id); save(); },
    },
    semanas: {
      async get(socioId, inicio) { if (!canSeeContent(socioId)) return null; const s = db.semanas.find(x => x.socio_id === socioId && x.semana_inicio === inicio); return s ? clone(s) : null; },
      async save(socioId, inicio, data) {
        requireAdmin();
        const s = db.semanas.find(x => x.socio_id === socioId && x.semana_inicio === inicio);
        if (s) Object.assign(s, data); else db.semanas.push({ id: uid(), socio_id: socioId, semana_inicio: inicio, ...data });
        save();
      },
    },
    web: {
      async list() { return clone(db.web_media || []); },
      async set(slot, tipo, url) { requireAdmin(); db.web_media = (db.web_media || []).filter(x => x.slot !== slot); db.web_media.push({ slot, tipo, url, updated_at: new Date().toISOString() }); save(); },
      async remove(slot) { requireAdmin(); db.web_media = (db.web_media || []).filter(x => x.slot !== slot); save(); },
      async upload(file) {
        requireAdmin(); const b = await shrinkImage(file, 900, .7);
        return await new Promise(r => { const rd = new FileReader(); rd.onload = () => r(rd.result); rd.readAsDataURL(b); });
      },
    },
    reset() { localStorage.removeItem(KEY); },
  };

  /* =========================================================
     MOTOR SUPABASE (base de datos real)
     ========================================================= */
  let supa = null;
  const sb = !useSupabase ? null : (() => {
    supa = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
    const rpc = async (fn, args) => {
      const { data, error } = await supa.rpc(fn, args);
      if (error) throw new Error(error.code === 'PGRST202' ? 'Falta activar esta función: ejecuta supabase/cuentas-admin.sql y supabase/ver-claves.sql en Supabase (SQL Editor).' : error.message);
      return data;
    };
    const profileOf = async uid => ok(await supa.from('profiles').select('*').eq('id', uid).maybeSingle());
    const upsertRow = async (table, row) => { const r = { ...row }; if (!r.id) delete r.id; return ok(await supa.from(table).upsert(r).select().single()); };
    return {
      auth: {
        async session() { const { data } = await supa.auth.getSession(); const u = data.session?.user; if (!u) return null; return { profile: await profileOf(u.id) }; },
        async signIn(id, password) {
          const { data, error } = await supa.auth.signInWithPassword({ email: loginId(id), password });
          if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Celular (o correo) o contraseña incorrectos.' : error.message);
          return { profile: await profileOf(data.user.id) };
        },
        async signUp({ nombre, telefono, password, area }) {
          telefono = normPhone(telefono);
          const { data, error } = await supa.auth.signUp({ email: phoneEmail(telefono), password, options: { data: { nombre, telefono, area } } });
          if (error) throw new Error(/already registered|already been registered|exists/i.test(error.message) ? 'Ya existe una cuenta con ese celular. Ingresa con tu contraseña.' : error.message);
          return { needsConfirm: !data.session };
        },
        async signOut() { await supa.auth.signOut(); },
        async resetPassword(email) { ok(await supa.auth.resetPasswordForEmail(email, { redirectTo: pageUrl('cuenta.html') })); },
        async updatePassword(pw) { ok(await supa.auth.updateUser({ password: pw })); },
        onRecovery(cb) { supa.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') cb(); }); },
      },
      catalog: {
        async ejercicios() { return ok(await supa.from('ejercicios').select('*').order('nombre')); },
        saveEjercicio: e => upsertRow('ejercicios', e),
        async deleteEjercicio(id) { ok(await supa.from('ejercicios').delete().eq('id', id)); },
        async uploadImagen(file) {
          const path = `${uid()}-${file.name.replace(/[^\w.-]/g, '_')}`;
          ok(await supa.storage.from('ejercicios').upload(path, file, { upsert: false }));
          return supa.storage.from('ejercicios').getPublicUrl(path).data.publicUrl;
        },
        async rutinas() { return ok(await supa.from('rutinas').select('*').order('nombre')); },
        saveRutina: r => upsertRow('rutinas', r),
        async deleteRutina(id) { ok(await supa.from('rutinas').delete().eq('id', id)); },
        async planes() { return ok(await supa.from('planes').select('*').order('nombre')); },
        savePlan: p => upsertRow('planes', p),
        async deletePlan(id) { ok(await supa.from('planes').delete().eq('id', id)); },
      },
      socios: {
        // Crea la cuenta con un cliente aparte (sin guardar sesión) para que el administrador no pierda la suya.
        async create({ nombre, telefono, password, area }) {
          telefono = normPhone(telefono);
          const tmp = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'gf-alta-socio' } });
          const { data, error } = await tmp.auth.signUp({ email: phoneEmail(telefono), password, options: { data: { nombre, telefono, area } } });
          const repetido = error ? /already registered|already been registered|exists/i.test(error.message) : (!data.user || (data.user.identities && data.user.identities.length === 0));
          if (error && !repetido) throw new Error(error.message);
          // El celular ya tiene acceso: si la cuenta quedó suelta se recupera; si es de otro socio, dice de quién.
          if (repetido) return rpc('admin_recuperar_socio', { p_telefono: telefono, p_nombre: nombre, p_area: area, p_clave: password });
          return data.user.id;
        },
        setPassword: (id, clave) => rpc('admin_cambiar_clave', { p_id: id, p_clave: clave }), // también la guarda para poder verla
        getPassword: id => rpc('admin_ver_clave', { p_id: id }),
        setPhone: (id, telefono) => rpc('admin_cambiar_celular', { p_id: id, p_telefono: normPhone(telefono) }),
        async list() { return ok(await supa.from('profiles').select('*').eq('rol', 'socio').order('created_at', { ascending: false })); },
        async update(id, patch) { return ok(await supa.from('profiles').update(patch).eq('id', id).select().single()); },
        // Borra también el acceso, para que el celular quede libre
        remove: id => rpc('admin_eliminar_socio', { p_id: id }),
      },
      web: {
        async list() { return ok(await supa.from('web_media').select('*')); },
        async set(slot, tipo, url) {
          const old = ok(await supa.from('web_media').select('url,tipo').eq('slot', slot).maybeSingle());
          ok(await supa.from('web_media').upsert({ slot, tipo, url, updated_at: new Date().toISOString() }, { onConflict: 'slot' }));
          if (old && old.tipo === 'foto' && old.url !== url) await this._delFile(old.url);
        },
        async remove(slot) {
          const old = ok(await supa.from('web_media').select('url,tipo').eq('slot', slot).maybeSingle());
          ok(await supa.from('web_media').delete().eq('slot', slot));
          if (old && old.tipo === 'foto') await this._delFile(old.url);
        },
        async upload(file, slot) {
          const blob = await shrinkImage(file);
          const path = `${slot || 'foto'}-${Date.now()}.webp`;
          ok(await supa.storage.from('web').upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000', upsert: false }));
          return supa.storage.from('web').getPublicUrl(path).data.publicUrl;
        },
        async _delFile(url) { const m = String(url || '').split('/storage/v1/object/public/web/')[1]; if (m) await supa.storage.from('web').remove([decodeURIComponent(m)]).catch(() => {}); },
      },
      semanas: {
        async get(socioId, inicio) { return ok(await supa.from('semanas').select('*').eq('socio_id', socioId).eq('semana_inicio', inicio).maybeSingle()); },
        async save(socioId, inicio, data) { ok(await supa.from('semanas').upsert({ socio_id: socioId, semana_inicio: inicio, ...data }, { onConflict: 'socio_id,semana_inicio' })); },
      },
    };
  })();

  const engine = sb || demo;
  window.GF = {
    mode: sb ? 'supabase' : 'demo', cfg, esc, D, DIAS, COMIDAS, AREAS, estadoDe, entrenoDia, waLink, pageUrl, isPhoneEmail, normPhone, webPlanIds, diasTxt, tiempoPagado,
    ...engine,
    resetDemo: () => { demo.reset(); location.reload(); },
  };
})();
