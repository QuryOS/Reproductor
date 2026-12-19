# Música (PWA)
Estructura: index.html, css/, js/, icons/, manifest.webmanifest, sw.js
1. Sube TODA la carpeta (raíz del sitio) a un hosting con HTTPS (GitHub Pages, Netlify, Cloudflare Pages...).
2. Abre la URL en el móvil y elige "Instalar app" / "Añadir a pantalla de inicio".
3. No usa librerías externas: funciona sin conexión desde la primera visita.
Las canciones se guardan en IndexedDB (dentro del navegador). Si borras los datos del sitio o desinstalas la app, se pierden.
La reproducción con pantalla apagada usa la Media Session API (controles en la pantalla de bloqueo).
