# PULSO — Fuerza & Danza (demo de presentación)

Landing premium para un gimnasio con estudio de danza en Lima, Perú.
Sitio estático: `index.html`, `styles.css`, `main.js`. Sin build.

## Secciones
Cada sección es una **vista independiente**: no se pasa a la siguiente bajando, solo con el menú o con el botón "Siguiente sección" al final de cada una. Cada vista tiene su propia URL (`#mundos`, `#disciplinas`, `#horario`...), y el botón Atrás del navegador funciona.

Loader · Hero con imagen que se abre y palabra rotativa · Marquee · Manifiesto (palabras que se iluminan) ·
Dos mundos (Gym / Danza) · Imagen que se expande a pantalla completa · Disciplinas (scroll horizontal) ·
Ventajas (bento + contadores) · Tu primer mes · Horario interactivo · Coaches · Testimonios · Membresías ·
Galería · CTA · Contacto · Footer.

## Cómo reemplazar imágenes
Cada placeholder es un `<div class="ph" data-label="...">`. Para poner una foto, mete una imagen dentro:

```html
<div class="ph" data-label="Zona de pesas"><img src="img/pesas.jpg" alt="Zona de pesas" /></div>
```

La etiqueta desaparece sola y la imagen se recorta con `object-fit: cover`. También acepta `<video autoplay muted loop playsinline>`.

## Pendiente antes de entregar
- Fotos/videos reales, nombre real del gimnasio, logo.
- Testimonios reales (los actuales son de ejemplo).
- Precios, horario (en `main.js`, objeto `schedule`) y cifras reales.
- Número de WhatsApp (`51999999999`), correo, dirección y mapa de Google.
- Conectar el formulario (Formspree, Web3Forms o WhatsApp).

## Animaciones
Si el sistema tiene activado "reducir movimiento", la web se muestra estática (accesibilidad).
Para forzar las animaciones en una demo: añade `?motion=1` a la URL.
