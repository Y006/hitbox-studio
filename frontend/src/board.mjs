// Orthographic acrylic front view, informed by the supplied S16 product photo.
import { KEYS, pinName } from './core.mjs';
import { $, esc } from './dom.mjs';
import { state, changed } from './state.mjs';

const HARDWARE_TAGS = {14: 'TURBO', 21: 'TOUCH', 20: 'HOME', 16: 'BACK', 17: 'START'};

function materials() {
  return `<defs>
    <linearGradient id="hb-edge" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#ffffff" stop-opacity=".9"/><stop offset=".22" stop-color="#aebcc9" stop-opacity=".7"/>
      <stop offset=".48" stop-color="#f3faff"/><stop offset=".7" stop-color="#8f9ca9"/><stop offset="1" stop-color="#dde6ec"/>
    </linearGradient>
    <linearGradient id="hb-panel" x1="0" y1="0" x2=".75" y2="1">
      <stop stop-color="#f7f7fb"/><stop offset=".44" stop-color="#e8eaf3"/><stop offset="1" stop-color="#cfd5e4"/>
    </linearGradient>
    <linearGradient id="hb-glass" x1="0" y1="0" x2=".7" y2="1">
      <stop stop-color="#fff" stop-opacity=".85"/><stop offset=".3" stop-color="#fff" stop-opacity=".04"/>
      <stop offset=".78" stop-color="#cadce9" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity=".45"/>
    </linearGradient>
    <linearGradient id="hb-cap-wall" x1="0" y1="0" x2=".3" y2="1">
      <stop stop-color="#8f959d"/><stop offset=".14" stop-color="#f9fafc"/><stop offset=".38" stop-color="#d9dde3"/>
      <stop offset=".57" stop-color="#7b838c"/><stop offset=".74" stop-color="#f4f5f7"/><stop offset="1" stop-color="#929aa5"/>
    </linearGradient>
    <radialGradient id="hb-cap-top" cx=".34" cy=".22" r=".85">
      <stop stop-color="#fafafb" stop-opacity=".88"/><stop offset=".45" stop-color="#e8e9ed" stop-opacity=".82"/>
      <stop offset=".78" stop-color="#c9cdd5" stop-opacity=".8"/><stop offset="1" stop-color="#f5f6f9" stop-opacity=".95"/>
    </radialGradient>
    <linearGradient id="hb-metal" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="#697887"/><stop offset=".24" stop-color="#edf3f7"/><stop offset=".48" stop-color="#acbbc6"/>
      <stop offset=".7" stop-color="#fff"/><stop offset="1" stop-color="#71818d"/>
    </linearGradient>
    <linearGradient id="hb-oled" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="#253540"/><stop offset=".35" stop-color="#101b23"/><stop offset="1" stop-color="#050a10"/>
    </linearGradient>
    <filter id="hb-body-shadow" x="-10%" y="-12%" width="120%" height="135%">
      <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#45475b" flood-opacity=".16"/>
    </filter>
  </defs>`;
}

function screw(x, y) {
  return `<g transform="translate(${x} ${y})">
    <circle r="11" fill="#647383" opacity=".13"/>
    <circle r="9.3" fill="#dce5eb" stroke="#a6b2bd" stroke-width=".8"/>
    <circle r="7.1" fill="url(#hb-metal)" stroke="#748591" stroke-width=".7"/>
    <path d="m-2.5-3 5 5m-5 0 5-5" stroke="#4b5d6a" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M-5-4Q-2-7 2-6" fill="none" stroke="#fff" stroke-width="1.2" opacity=".8"/>
  </g>`;
}

function shell() {
  return `<g class="board-decoration" aria-hidden="true">
    <g filter="url(#hb-body-shadow)">
      <rect x="-9" y="-2" width="898" height="570" rx="56" fill="url(#hb-edge)" stroke="#939ba7" stroke-width="1.2"/>
      <rect x="-5" y="2" width="890" height="562" rx="52" fill="url(#hb-panel)" stroke="#f4f5fa" stroke-width="2"/>
      <rect x="0" y="7" width="880" height="552" rx="47" fill="none" stroke="#aeb6c7" stroke-width=".8" opacity=".6"/>
      <rect x="1" y="8" width="878" height="550" rx="46" fill="url(#hb-glass)"/>
      <path d="M47 1H833Q884 1 886 53" fill="none" stroke="#fff" stroke-width="2" opacity=".85"/>
      <path d="M-5 61V507Q-5 564 49 564H831Q885 564 885 509" fill="none" stroke="#f9faff" stroke-width="2" opacity=".7"/>
    </g>
    ${[[18, 25], [449, 25], [862, 25], [18, 538], [523, 538], [862, 538]].map(([x, y]) => screw(x, y)).join('')}
    <g transform="translate(77 303)">
      <path d="M0 0H126V83H99V94H28V83H0Z" fill="#66727e" opacity=".18" transform="translate(2 2)"/>
      <path d="M0 0H126V82H99V93H28V82H0Z" fill="url(#hb-metal)" stroke="#8c96a2"/>
      <rect x="4" y="4" width="118" height="75" rx="2" fill="#11161d" stroke="#4f5d69"/>
      <rect x="8" y="8" width="110" height="67" rx="1" fill="url(#hb-oled)"/>
      <path d="M10 10H116L10 40Z" fill="#e1e1ef" opacity=".035"/>
      <path d="M33 84H94" stroke="#e8ebf0" stroke-width="4"/>
    </g>
    <g transform="translate(80 454)" fill="#9ba3af">
      <path d="m27 1 15-9 15 9v34l-15 9-15-9Zm-7 8 5-3v29l12 8-5 3-12-8Zm40-5 7 4v29l-7 4Z" opacity=".75"/>
      <text x="-5" y="80" class="shell-brand">HAUTE 42</text>
    </g>
    <text x="705" y="537" class="shell-engraving">HAUTE PAD</text>
    <circle cx="53" cy="85" r="3.5" fill="#b2c1cb" stroke="#e5edf2"/>
    <circle cx="53" cy="85" r="1.6" fill="#d9edf4"/>
  </g>`;
}

function keycap(k, value, action, pending) {
  const small = !!k.small;
  const r = small ? k.r - 5 : k.r;
  const label = small
    ? value === 32 ? 'T' : action.key === 'HOME' ? '⌂' : action.key === '截图' ? '▣' : action.key === '触摸板' ? '触摸' : action.key
    : action.key;
  const size = small ? (label.length > 4 ? 7 : label.length > 2 ? 9 : 12)
    : label.length > 6 ? 15 : label.length > 3 ? 18 : 26;
  const description = action.description.split(' / ')[0];
  return `<g class="cap-art" aria-hidden="true">
    ${small ? `<rect x="${k.x - 23}" y="${k.y - 18}" width="46" height="36" rx="3" fill="url(#hb-metal)" stroke="#a4a9b1" stroke-width=".8"/>
      ${[[-17, -12], [17, -12], [-17, 12], [17, 12]].map(([dx, dy]) => `<circle cx="${k.x + dx}" cy="${k.y + dy}" r="2" fill="#697783" stroke="#e3e7ec" stroke-width=".6"/>`).join('')}` : ''}
    <circle cx="${k.x}" cy="${k.y}" r="${r + 2}" fill="#687180" opacity=".14"/>
    <circle cx="${k.x}" cy="${k.y}" r="${r + 1}" fill="#c6d1da" stroke="#aab8c4" stroke-width=".9"/>
    <circle cx="${k.x}" cy="${k.y}" r="${r - 2}" fill="none" stroke="#edf0f7" stroke-width="${small ? 2 : 4}" opacity=".45"/>
    <circle cx="${k.x}" cy="${k.y}" r="${r}" fill="url(#hb-cap-wall)" stroke="#92a4b3" stroke-width=".8"/>
    <circle cx="${k.x}" cy="${k.y}" r="${r - 3}" fill="#d5d8e0" stroke="#f8fcff" stroke-width="1.2"/>
    ${small ? '' : `<rect x="${k.x - 15}" y="${k.y - 17}" width="30" height="31" rx="7" fill="#eef0f3" opacity=".3"/><path d="M${k.x - 5} ${k.y - 9}h10v5h5v10h-5v5h-10v-5h-5v-10h5Z" fill="#fff" opacity=".35"/>`}
    <circle class="cap-face" cx="${k.x}" cy="${k.y}" r="${r - 6}" fill="url(#hb-cap-top)" stroke="#f9fcff" stroke-width="1.1"/>
    <path d="M${k.x - (r - 7) * .8} ${k.y - (r - 7) * .5}A${r - 7} ${r - 7} 0 0 1 ${k.x + (r - 7) * .55} ${k.y - (r - 7) * .83}" fill="none" stroke="#fff" stroke-width="${small ? 1.5 : 2.5}" stroke-linecap="round" opacity=".95"/>
    <path d="M${k.x - (r - 4) * .66} ${k.y + (r - 4) * .78}Q${k.x} ${k.y + r + 1} ${k.x + (r - 4) * .66} ${k.y + (r - 4) * .78}" fill="none" stroke="#eef9ff" stroke-width="1.5" opacity=".8"/>
    <circle class="cap-tint" cx="${k.x}" cy="${k.y}" r="${r - 6}"/>
    <circle class="cap-selection" cx="${k.x}" cy="${k.y}" r="${r + 3}" vector-effect="non-scaling-stroke"/>
    <text class="key-label ${small ? 'mini-key-label' : ''}" x="${k.x}" y="${k.y + (small ? 3 : -2)}" style="font-size:${size}px">${esc(label)}</text>
    ${small
      ? `<text class="hardware-tag" x="${k.x}" y="${k.y + 34}">${HARDWARE_TAGS[k.pin]}</text>`
      : `<text class="key-game" x="${k.x}" y="${k.y + 17}" style="font-size:${description.length > 8 ? 9 : 10.5}px">${esc(description)}</text>`}
    ${pending ? `<circle class="pending-dot" cx="${k.x + r * .75}" cy="${k.y - r * .72}" r="4.5"/>` : ''}
  </g><circle class="cap-hit-area" cx="${k.x}" cy="${k.y}" r="${r + 3}"/>`;
}

export function createBoardView({ uiAction, render, showConsolePanel }) {
  function drawBoard() {
    const edits = new Set(changed().map(k => k.pin));
    const svg = $('board');
    svg.classList.add('physical-board');
    svg.setAttribute('viewBox', '-34 -27 948 620');
    svg.innerHTML = materials() + shell();
    for (const k of KEYS) {
      const value = state.draft.pins[pinName(k.pin)]?.action;
      const action = uiAction(value);
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      group.classList.add('hardware-button');
      if (k.pin === state.selected) group.classList.add('selected');
      if (state.highlight.includes(k.pin)) group.classList.add('highlight');
      group.setAttribute('role', 'button');
      group.setAttribute('tabindex', '0');
      group.setAttribute('aria-label', `${k.name}，${action.key}，${action.description}`);
      group.setAttribute('aria-pressed', String(k.pin === state.selected));
      group.dataset.pin = k.pin;
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = `${k.name} · ${action.key} · ${action.description}`;
      group.innerHTML = keycap(k, value, action, edits.has(k.pin));
      group.prepend(title);
      const select = () => {
        state.selected = k.pin;
        state.highlight = [];
        showConsolePanel('mapping');
        render();
      };
      group.addEventListener('click', select);
      group.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          select();
          svg.querySelector(`[data-pin="${k.pin}"]`)?.focus();
        }
      });
      svg.appendChild(group);
    }
  }
  return { drawBoard };
}
