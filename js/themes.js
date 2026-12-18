/* Temas disponibles; los colores viven en css/themes.css */
const Themes = {
  list: [
    ['dark', 'Oscuro', '#1ed760'],
    ['light', 'Claro', '#e5383b'],
    ['midnight', 'Medianoche', '#4cc9f0'],
    ['forest', 'Bosque', '#f4d35e'],
    ['rose', 'Rosa', '#ff6b9d'],
  ],
  apply(name) {
    document.documentElement.dataset.theme = name;
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    document.querySelector('meta[name="theme-color"]').content = bg;
  },
};
