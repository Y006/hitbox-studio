// Controller artwork, selection overlays, and action labels.
import { ACTIONS } from "./core.mjs";
import { $, esc } from "./dom.mjs";
export function createControllerView({
  controllerProfileKey,
  controllerProfile,
  uiAction,
  canAssignAction,
  assignAction
}) {
  let renderedController = "",
    controllerArtwork = null;
  function initControllerArtwork(artwork) {
    controllerArtwork = artwork;
    $('controller-license-mit').textContent = artwork.licenses.AL2009man;
    $('controller-license-mpl').textContent = artwork.licenses.frolovlife;
  }
  function drawController() {
    const key = controllerProfileKey(),
      profile = controllerProfile(),
      svg = $('controller');
    if (key === 'generic') {
      svg.setAttribute('viewBox', '0 0 440 295');
      svg.classList.remove('illustrated-controller');
      drawSchematicController();
      return;
    }
    if (renderedController === key) return;
    const artwork = controllerArtwork.profiles[key];
    renderedController = key;
    svg.classList.add('illustrated-controller');
    svg.dataset.family = profile.family;
    svg.setAttribute('aria-label', `${profile.name} 按键对照，点击分配给选中的实体按钮`);
    const [x, y, width, height] = artwork.viewBox.split(/\s+/).map(Number),
      padding = width * .025;
    svg.setAttribute('viewBox', `${x - padding} ${y - padding} ${width + padding * 2} ${height + padding * 2}`);
    $('controller-title').textContent = profile.name;
    $('controller-note').textContent = profile.note;
    $('controller-extras').innerHTML = profile.extras.map(text => `<span>${esc(text)}</span>`).join('');
    $('controller-extras').hidden = !profile.extras.length;
    // The SVG image isolates upstream styles. Transparent controls preserve its detail.
    svg.innerHTML = `<image class="controller-illustration" href="${artwork.image}" x="${x}" y="${y}" width="${width}" height="${height}" aria-hidden="true"/>`;
    const ns = 'http://www.w3.org/2000/svg';
    for (const target of artwork.hotspots) {
      const [tx, ty, tw, th] = target.box,
        id = target.action,
        available = id !== null && canAssignAction(id);
      const a = available ? uiAction(id) : null,
        label = available ? `${a.key} · ${a.description}` : target.label;
      const group = document.createElementNS(ns, 'g');
      group.classList.add(available ? 'controller-hit' : 'controller-unmapped');
      group.setAttribute('aria-label', available ? `映射为 ${label}` : label);
      group.setAttribute('role', available ? 'button' : 'img');
      const shape = document.createElementNS(ns, target.shape);
      if (target.shape === 'ellipse') {
        shape.setAttribute('cx', tx + tw / 2);
        shape.setAttribute('cy', ty + th / 2);
        shape.setAttribute('rx', tw / 2);
        shape.setAttribute('ry', th / 2);
      } else {
        shape.setAttribute('x', tx);
        shape.setAttribute('y', ty);
        shape.setAttribute('width', tw);
        shape.setAttribute('height', th);
        shape.setAttribute('rx', Math.min(tw, th) * .18);
      }
      shape.setAttribute('vector-effect', 'non-scaling-stroke');
      const title = document.createElementNS(ns, 'title');
      title.textContent = label;
      group.append(title, shape);
      if (available) {
        group.dataset.action = id;
        group.setAttribute('tabindex', '0');
        group.addEventListener('click', () => assignAction(id));
        group.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            assignAction(id);
          }
        });
      }
      svg.append(group);
    }
  }
  function drawSchematicController() {
    const key = controllerProfileKey(),
      profile = controllerProfile();
    if (renderedController === key) return;
    renderedController = key;
    const svg = $('controller'),
      ps = profile.family === 'playstation',
      xbox = profile.family === 'xbox',
      touch = ps && key !== 'ps3';
    svg.setAttribute('aria-label', `${profile.name} 按键对照，点击分配给选中的实体按钮`);
    svg.dataset.family = profile.family;
    $('controller-title').textContent = profile.name;
    $('controller-note').textContent = profile.note;
    $('controller-extras').innerHTML = profile.extras.map(text => `<span>${esc(text)}</span>`).join('');
    $('controller-extras').hidden = !profile.extras.length;
    const shell = ps ? 'M95 65 Q64 60 48 96 L20 224 Q12 260 41 267 Q58 271 79 239 L112 224 Q220 253 328 224 L361 239 Q382 271 399 267 Q428 260 420 224 L392 96 Q376 60 345 65 Z' : xbox ? 'M92 66 Q63 57 48 93 L17 216 Q6 257 38 270 Q59 278 85 237 L118 223 Q220 248 322 223 L355 237 Q381 278 402 270 Q434 257 423 216 L392 93 Q377 57 348 66 Z' : 'M91 62 Q62 60 50 96 L19 220 Q10 259 41 266 Q58 270 74 244 L112 239 L328 239 L366 244 Q382 270 400 266 Q430 259 421 220 L390 96 Q378 60 349 62 Z';
    const lx = ps ? 157 : 108,
      ly = ps ? 201 : 123,
      rx = 283,
      ry = 201,
      dx = ps ? 100 : 161,
      dy = ps ? 126 : 199;
    svg.innerHTML = `<path class="controller-shell" d="${shell}" fill="${key === 'ps5' ? '#f8f8fb' : xbox ? '#e6e8e5' : '#f2f2ef'}" stroke="#000" stroke-width="1.5"/>
    ${ps ? '<path d="M122 174 Q220 150 318 174 L314 228 Q220 253 126 228 Z" fill="#dce0e7"/>' : ''}
    <circle cx="${lx}" cy="${ly}" r="33" fill="#c9cdd2" stroke="#000"/><circle cx="${rx}" cy="${ry}" r="33" fill="#c9cdd2" stroke="#000"/>
    ${xbox ? `<circle cx="${dx}" cy="${dy}" r="40" fill="#d5d9d4" stroke="#888"/>` : ''}
    <path d="M${dx - 12} ${dy - 36}h24v24h24v24h-24v24h-24v-24h-24v-24h24Z" fill="#fff" stroke="#000" stroke-width="1.4"/>
    <text x="${lx}" y="${ly + 45}" fill="#525866" style="font-size:10px">左摇杆按下</text><text x="${rx}" y="${ry + 45}" fill="#525866" style="font-size:10px">右摇杆按下</text>`;
    const targets = [[11, 98, 15, 'shoulder'], [12, 342, 15, 'shoulder'], [9, 98, 43, 'shoulder'], [10, 342, 43, 'shoulder'], [17, lx, ly, 'stick'], [18, rx, ry, 'stick'], [8, 340, 91], [7, 308, 123], [6, 372, 123], [5, 340, 155], [1, dx, dy - 24, 'dpad'], [2, dx, dy + 24, 'dpad'], [3, dx - 24, dy, 'dpad'], [4, dx + 24, dy, 'dpad']];
    if (ps) {
      targets.push([13, touch ? 149 : 184, touch ? 84 : 119, 'system'], [14, touch ? 291 : 256, touch ? 84 : 119, 'system'], [15, 220, 178, 'system']);
      if (touch) targets.push([16, 220, 103, 'touch']);
    } else if (xbox) {
      targets.push([13, 184, 123, 'system'], [14, 256, 123, 'system'], [15, 220, 83, 'system']);
    } else targets.push([13, 184, 92, 'system'], [14, 256, 92, 'system'], [16, 184, 140, 'system'], [15, 256, 140, 'system']);
    for (const [id, x, y, shape] of targets) {
      const a = uiAction(id),
        g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.classList.add('target-key');
      g.dataset.action = id;
      g.setAttribute('role', 'button');
      g.setAttribute('tabindex', '0');
      g.setAttribute('aria-label', `映射为 ${a.key}，${a.description}`);
      const geometry = shape === 'touch' ? `<rect x="${x - 52}" y="${y - 28}" width="104" height="56" rx="7"/>` : shape === 'shoulder' ? `<rect x="${x - 35}" y="${y - 11}" width="70" height="22" rx="4"/>` : shape === 'dpad' ? `<rect class="dpad-segment" x="${x - 11}" y="${y - 11}" width="22" height="22" rx="1"/>` : shape === 'system' ? `<rect x="${x - 18}" y="${y - 11}" width="36" height="22" rx="7"/>` : `<circle cx="${x}" cy="${y}" r="${shape === 'stick' ? 25 : 15}"/>`;
      const label = shape === 'system' && a.key === 'HOME' ? '⌂' : a.key;
      g.innerHTML = geometry + `<text x="${x}" y="${y + 1}" style="font-size:${label.length > 4 ? 7 : label.length > 2 ? 10 : 14}px">${esc(label)}</text>`;
      g.addEventListener('click', () => assignAction(id));
      g.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          assignAction(id);
        }
      });
      svg.append(g);
    }
    const unavailable = (x, y, label) => {
      svg.insertAdjacentHTML('beforeend', `<rect class="unavailable" x="${x - 19}" y="${y - 10}" width="38" height="20" rx="4"/><text x="${x}" y="${y}" fill="#777" style="font-size:9px">${label}</text>`);
    };
    if (key === 'switch2') unavailable(220, 210, 'C');
    if (xbox) unavailable(220, 165, 'Share');
    if (key === 'ps5') unavailable(220, 214, '静音');
  }
  function refreshActionLabels() {
    document.querySelectorAll('.action-choice').forEach(button => {
      const a = uiAction(Number(button.dataset.action));
      button.querySelector('b').textContent = a.key;
      button.querySelector('small').textContent = a.description.split(' / ')[0];
      button.setAttribute('aria-label', `${a.key}，${a.description}`);
    });
    $('more-actions').innerHTML = ACTIONS.map(raw => {
      const a = uiAction(raw.id);
      return `<option value="${a.id}" ${canAssignAction(a.id) ? '' : 'disabled'}>${esc(a.key)} · ${esc(a.description)}</option>`;
    }).join('');
  }
  return {
    initControllerArtwork,
    drawController,
    refreshActionLabels
  };
}
