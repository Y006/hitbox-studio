// Shared DOM helpers, notices, downloads, and viewport sizing.
export const $ = id => document.getElementById(id);
// Browser zoom changes innerWidth, but not the desktop window's outerWidth.
// Keep the canvas tied to the window so zooming out scales the whole console.
export const esc = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
export function notice(text, kind = 'info') {
  $('notice').textContent = text;
  $('notice').title = text;
  $('notice').className = `notice ${kind}`;
  $('notice').hidden = !text;
}
export function download(config, name) {
  const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: 'application/json'
    }),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export
// Browser zoom changes innerWidth, but not the desktop window's outerWidth.
// Keep the canvas tied to the window so zooming out scales the whole console.
function syncWindowLayoutWidth() {
  const width = window.outerWidth;
  if (width > 0 && window.top === window.self) {
    document.documentElement.style.setProperty('--window-layout-width', `${width}px`);
  }
}
