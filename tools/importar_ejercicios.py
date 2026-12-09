"""Importa los GIF de ejercicios a la web.

Uso:  python tools/importar_ejercicios.py "<carpeta Ejercicios>"

- Traduce los nombres (tools/traducciones.py).
- Convierte cada GIF a WebP animado de 360 px (mucho más liviano, misma animación).
- Genera ejercicios/catalogo.js (modo demo) y supabase/ejercicios.sql (base real).
"""
import sys, os, re, io, json, hashlib, uuid, unicodedata
from PIL import Image, ImageSequence
from concurrent.futures import ProcessPoolExecutor

sys.path.insert(0, os.path.dirname(__file__))
from traducciones import T, GRUPOS

SRC = sys.argv[1] if len(sys.argv) > 1 else ''
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'ejercicios')
NS = uuid.UUID('6f1b3c9e-1d7a-4f43-9a55-0c7a2f4e9b10')

def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

def clean(fname):
    stem = os.path.splitext(fname)[0]
    return re.sub(r'\s*\(\d+\)$', '', stem)

def to_webp(src, dst):
    im = Image.open(src)
    frames, durs = [], []
    for fr in ImageSequence.Iterator(im):
        f = fr.convert('RGBA'); f.thumbnail((360, 360), Image.LANCZOS)
        frames.append(f); durs.append(fr.info.get('duration', 100) or 100)
    if len(frames) == 1:
        frames[0].save(dst, 'WEBP', quality=72, method=4)
    else:
        frames[0].save(dst, 'WEBP', save_all=True, append_images=frames[1:], duration=durs, loop=0, quality=70, method=4)

def main():
  jobs = []
  catalog, seen_hash, used_names, missing, dupes = [], {}, {}, [], []
  for folder in sorted(os.listdir(SRC)):
      base = re.sub(r'\s*\(\d+\)$', '', folder)
      if base not in GRUPOS: print('Carpeta sin grupo:', folder); continue
      gslug, gname = GRUPOS[base]
      os.makedirs(os.path.join(OUT, gslug), exist_ok=True)
      for f in sorted(os.listdir(os.path.join(SRC, folder))):
          p = os.path.join(SRC, folder, f)
          raw = open(p, 'rb').read(); h = hashlib.md5(raw).hexdigest()
          if h in seen_hash: dupes.append((f, seen_hash[h])); continue
          key = clean(f)
          es = T[base].get(key)
          if not es: missing.append((base, key)); continue
          n, k = es, 2
          while n in used_names: n = f'{es} (variante {k})'; k += 1
          used_names[n] = 1; seen_hash[h] = n
          s = slug(n)
          rel = f'ejercicios/{gslug}/{s}.webp'
          dst = os.path.join(ROOT, rel)
          if not os.path.exists(dst): jobs.append((p, dst))
          catalog.append({'id': str(uuid.uuid5(NS, rel)), 'nombre': n, 'grupo': gname, 'area': 'gym', 'descripcion': '', 'imagen_url': rel})

  if missing:
      print('SIN TRADUCCION:'); [print(' ', m) for m in missing]; sys.exit(1)
  print(f'Convirtiendo {len(jobs)} GIF...', flush=True)
  with ProcessPoolExecutor() as ex:
    list(ex.map(to_webp, [j[0] for j in jobs], [j[1] for j in jobs]))
  catalog.sort(key=lambda e: (e['grupo'], e['nombre']))

  with open(os.path.join(OUT, 'catalogo.js'), 'w', encoding='utf-8', newline='\n') as fh:
      fh.write('/* Catálogo de ejercicios generado por tools/importar_ejercicios.py — no editar a mano */\n')
      fh.write('window.GF_CATALOGO = ' + json.dumps(catalog, ensure_ascii=False, indent=0).replace('\n', '') + ';\n')

  q = lambda s: "'" + s.replace("'", "''") + "'"
  with open(os.path.join(ROOT, 'supabase', 'ejercicios.sql'), 'w', encoding='utf-8', newline='\n') as fh:
      fh.write('-- Catálogo de ejercicios (generado). Pegar en Supabase > SQL Editor > Run, después de schema.sql\n')
      fh.write('insert into public.ejercicios (id, nombre, grupo, area, descripcion, imagen_url) values\n')
      fh.write(',\n'.join(f"({q(e['id'])}, {q(e['nombre'])}, {q(e['grupo'])}, 'gym', '', {q(e['imagen_url'])})" for e in catalog))
      fh.write('\non conflict (id) do update set nombre = excluded.nombre, grupo = excluded.grupo, imagen_url = excluded.imagen_url;\n')

  total = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs if f.endswith('.webp'))
  print(f'{len(catalog)} ejercicios, {len(dupes)} duplicados omitidos, {total/1024/1024:.1f} MB')
  for d in dupes: print('  duplicado:', d)

if __name__ == '__main__':
  main()
