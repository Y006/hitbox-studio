// Mapping edits, undo history, action lists, and startup guidance.
import { ACTIONS, MODES, pinName, clone, setAction, startup } from "./core.mjs";
import { $, esc } from "./dom.mjs";
import { state } from "./state.mjs";
export function createMapping({
  render,
  showConsolePanel,
  uiAction,
  canAssignAction
}) {
  function assignAction(id) {
    if (state.busy || !canAssignAction(id) || state.draft.pins[pinName(state.selected)]?.action === id) return;
    pushDraft(setAction(state.draft, state.selected, id));
  }
  function pushDraft(next) {
    if (state.busy) return;
    state.undo.push(clone(state.draft));
    if (state.undo.length > 80) state.undo.shift();
    state.draft = next;
    render();
  }
  function startupText() {
    if (state.draft.gamepad.inputMode === undefined) return {
      title: '尚未读取启动设置',
      detail: '连接设备后可查看各模式对应的启动位置。',
      keys: []
    };
    const targetMode = Number($('startup-mode')?.value || state.draft.gamepad.inputMode),
      targetName = MODES[targetMode] || String(targetMode);
    const keys = startup(state.draft).filter(k => k.mode === targetMode);
    if (!keys.length) return {
      title: `没有设置按键启动 ${targetName} 模式`,
      detail: `正常插线将使用 ${MODES[state.draft.gamepad?.inputMode] || '当前'} 模式。可在官方设置页调整启动快捷键。`,
      keys
    };
    const first = keys[0],
      a = uiAction(first.action),
      more = keys.length > 1 ? `（另有 ${keys.length - 1} 个同功能按钮）` : '';
    return {
      title: `按住 ${a.key} 插线，进入 ${targetName} 模式`,
      detail: `${first.name}${more}。模式切换成功后，通常无需每次按住启动。`,
      keys
    };
  }
  function rowsHTML(list) {
    return list.map(k => `<div class="change-row"><span>${esc(k.name)}</span><span class="change-value"><del>${esc(uiAction(k.before).key)}</del><i>改为</i><b>${esc(uiAction(k.after).key)} · ${esc(uiAction(k.after).description)}</b></span></div>`).join('');
  }
  function initMapping() {
    for (const a of ACTIONS.filter(a => a.id !== 32 && a.id !== -10)) {
      const b = document.createElement('button');
      b.className = 'action-choice';
      b.dataset.action = a.id;
      b.setAttribute('aria-label', `${a.key}，${a.description}`);
      b.innerHTML = `<b>${a.key}</b><small>${esc(a.description.split(' / ')[0])}</small>`;
      b.addEventListener('click', () => assignAction(a.id));
      $(a.kind === 'face' || a.kind === 'shoulder' ? 'action-grid' : a.kind === 'direction' ? 'direction-grid' : 'system-grid').append(b);
    }
    $('more-actions').addEventListener('change', event => assignAction(Number(event.target.value)));
    $('undo').addEventListener('click', () => {
      if (state.undo.length) {
        state.draft = state.undo.pop();
        render();
      }
    });
    $('reset').addEventListener('click', () => {
      state.undo.push(clone(state.draft));
      state.draft = clone(state.base);
      render();
    });
    $('show-startup').addEventListener('click', () => {
      const keys = startupText().keys;
      state.highlight = keys.map(k => k.pin);
      state.selected = keys[0].pin;
      render();
      $('board').scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    });
  }
  return {
    assignAction,
    startupText,
    rowsHTML,
    initMapping
  };
}
