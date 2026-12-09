/* =========================================================
   GYM FOREVER — configuración
   Mientras supabaseUrl esté vacío, la web funciona en MODO DEMO
   (los datos se guardan solo en el navegador de quien la abre).
   Para conectar la base de datos real, ver SETUP.md.
   ========================================================= */
window.GF_CONFIG = {
  supabaseUrl: '',        // ej. 'https://xxxxxxxx.supabase.co'
  supabaseAnonKey: '',    // clave "anon public" de Supabase (es pública, no es secreta)
  whatsappGym: '51999999999', // número de WhatsApp del gimnasio, con código de país 51
  avisoDias: 5,           // cuántos días antes del vencimiento se muestra "por vencer"
};
