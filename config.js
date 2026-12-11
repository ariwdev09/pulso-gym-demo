/* =========================================================
   GYM FOREVER — configuración
   Mientras supabaseUrl esté vacío, la web funciona en MODO DEMO
   (los datos se guardan solo en el navegador de quien la abre).
   Para conectar la base de datos real, ver SETUP.md.
   ========================================================= */
window.GF_CONFIG = {
  supabaseUrl: 'https://cbyollwafwsycqguzzjv.supabase.co',
  supabaseAnonKey: 'sb_publishable_i2H5VvnxVZOtk4iVdcN9GQ_P80N4B8-', // clave Publishable (es pública, no es secreta)
  whatsappGym: '51994124044', // número de WhatsApp del gimnasio, con código de país 51
  avisoDias: 5,           // cuántos días antes del vencimiento se muestra "por vencer"
};
