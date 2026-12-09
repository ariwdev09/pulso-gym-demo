# Gym Forever — Cómo conectar la base de datos real

Hoy la web funciona en **modo demostración**: cada persona que la abre ve datos de ejemplo y lo que cambia se guarda solo en su navegador. Para que los socios se registren de verdad y el administrador los vea, hay que conectar **Supabase** (gratis para empezar). Toma unos 20 minutos.

## 1. Crear el proyecto en Supabase
1. Entra a https://supabase.com y crea una cuenta. Lo ideal es usar un **correo del gimnasio**, no uno personal.
2. **New project** → nombre `gym-forever` → región **South America (São Paulo)**, la más cercana a Lima → crea una contraseña de base de datos y guárdala bien.
3. Espera 1–2 minutos a que se cree.

## 2. Crear las tablas
1. En el menú izquierdo: **SQL Editor** → **New query**.
2. Copia todo el contenido de [`supabase/schema.sql`](supabase/schema.sql), pégalo y pulsa **Run**. Debe decir "Success".
3. Abre otra **New query**, pega el contenido de [`supabase/ejercicios.sql`](supabase/ejercicios.sql) y pulsa **Run**. Así se cargan de una vez todos los ejercicios con su nombre en español y su GIF (los GIF están en la carpeta `ejercicios/` de la web, no ocupan espacio en Supabase).

## 3. Configurar el inicio de sesión
En **Authentication → Sign In / Providers → Email**:
- Para que sea lo más simple, desactiva **"Confirm email"**: el socio entra apenas se registra.
  (Si lo dejas activado, al socio le llega un correo para confirmar. El plan gratis de Supabase solo envía unos pocos correos por hora, así que para muchos registros conviene desactivarlo.)

En **Authentication → URL Configuration**:
- **Site URL**: la dirección de la web (por ahora `https://ariwdev09.github.io/pulso-gym-demo/`; luego el dominio propio).

## 4. Poner las claves en la web
En **Project Settings → API Keys** (en algunas cuentas aparece como **Project Settings → API**) copia:
- **Project URL** (empieza con `https://` y termina en `.supabase.co`) → en `config.js`, en `supabaseUrl`
- **Publishable key** (empieza con `sb_publishable_`) o, si tu panel muestra la versión anterior, la **anon public key** (empieza con `eyJ`) → en `config.js`, en `supabaseAnonKey`

Esta clave es pública por diseño: la seguridad la dan las reglas del paso 2. **Nunca** pongas la **Secret key** ni la `service_role`, ni la contraseña de la base de datos.

Cambia también `whatsappGym` por el número real del gimnasio (con 51 adelante).

## 5. Crear al administrador
1. Abre la web → **Mi cuenta → Crear cuenta** con los datos del dueño.
2. En Supabase → **SQL Editor**, ejecuta (con su correo):
   ```sql
   update public.profiles set rol = 'admin', estado = 'activo' where email = 'correo-del-dueño@gmail.com';
   ```
3. Al volver a ingresar, el dueño entra directo al **Panel de administración**.

## 6. Cargar el contenido
Desde el panel (sin tocar código):
- **Planes**: revisa nombres, precios y duración.
- **Ejercicios**: ya vienen cargados (paso 2.3). Desde aquí puedes corregir nombres o agregar nuevos.
- **Rutinas** (opcional): plantillas para cargar rápido un día.
- **Socios**: activa a los que se registren y arma sus **Ejercicios y comida** de cada semana.

## Dónde están los datos
- Todo queda en Supabase (servidor en São Paulo). El dueño los ve desde el **panel de la web**. Tú, como desarrollador, también puedes verlos en Supabase → **Table Editor**.
- Las contraseñas se guardan cifradas: nadie puede leerlas.
- Cada socio solo puede ver su propio perfil y sus semanas, y solo si su plan está vigente.
- El panel tiene el botón **Descargar Excel (CSV)** con la lista de socios.

## Costos
| Concepto | Costo |
|---|---|
| Supabase plan gratis | S/ 0 (500 MB de base de datos y 1 GB de fotos; sin copias de seguridad automáticas; se pausa si nadie lo usa en 7 días) |
| Supabase Pro (recomendado cuando haya muchos socios) | US$ 25/mes, con copias de seguridad diarias |
| Hosting de la web | S/ 0 (Cloudflare Pages o Netlify) |
| Dominio (gymforever.pe o .com) | ~S/ 50–150 al año |
| WhatsApp | S/ 0 (envío manual desde el panel) |

## Ley de datos personales (Perú)
El registro incluye una casilla de consentimiento. Antes de publicarla con socios reales, conviene añadir una página de **política de privacidad** (Ley 29733).
