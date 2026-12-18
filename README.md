# Reproductor de música

App web sin dependencias (HTML + CSS + JavaScript). Las canciones se guardan en IndexedDB.

## Estructura
- `index.html` – estructura de la página
- `css/themes.css` – colores de cada tema
- `css/styles.css` – estilos
- `js/db.js` – IndexedDB (canciones y ajustes)
- `js/themes.js` – lista y aplicación de temas
- `js/player.js` – reproducción, cola, aleatorio, repetir, Media Session
- `js/ui.js` – lista, ventana emergente, burbuja y ajustes
- `js/app.js` – conecta todo

## Uso
Abre `index.html` en el navegador, o sírvela con `python3 -m http.server`.
Para usarla como app en el celular, hospédala con HTTPS (GitHub Pages, Netlify, etc.).
