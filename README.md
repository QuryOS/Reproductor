# Reproductor de música

App web sin dependencias (HTML + CSS + JavaScript), instalable como PWA. Las canciones se guardan en IndexedDB.

## Estructura
- `index.html` - estructura de la página
- `manifest.webmanifest` - datos de instalación (nombre, colores, iconos)
- `sw.js` - service worker (funciona sin conexión)
- `icons/` - icono SVG y 3 PNG (192, 512 y maskable 512)
- `css/themes.css` - colores de cada tema
- `css/styles.css` - estilos
- `js/db.js` - IndexedDB (canciones y ajustes)
- `js/themes.js` - lista y aplicación de temas
- `js/player.js` - reproducción, cola, aleatorio, repetir, Media Session
- `js/ui.js` - lista, ventana emergente, burbuja y ajustes
- `js/app.js` - conecta todo
- `.github/workflows/actualizar-desde-zip.yml` - actualización del repositorio mediante zip
- `updates/` - carpeta donde se suben los zips de actualización

## Instalación como app
Hospeda el repositorio con GitHub Pages (Settings > Pages > Deploy from a branch). Abre la URL https en el
celular y usa "Instalar app" o "Agregar a pantalla de inicio".

## Actualizar mediante zip
1. Crea una sola vez el archivo `.github/workflows/actualizar-desde-zip.yml` en tu repositorio.
2. Sube el zip a la carpeta `updates/` (Add file > Upload files).
3. El workflow descomprime en la raíz, reemplaza archivos y elimina el zip.

Los nombres como `app (1).zip` o `app (2).zip` se tratan como la misma actualización; el número mayor se aplica al final.
Si el zip trae una sola carpeta raíz, se quita automáticamente. Se ignoran `.github/`, `.git/` y `updates/` dentro del zip.
Si cambias archivos, sube la versión de `CACHE` en `sw.js` para que los dispositivos refresquen la copia sin conexión.
