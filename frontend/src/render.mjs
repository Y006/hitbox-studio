// Central screen refresh coordinating the individual views.
import { KEYS, MODES, pinName } from "./core.mjs";
import { $, esc } from "./dom.mjs";
import { state, offline, currentKey, changed } from "./state.mjs";
export function createRenderer({
  uiAction,
  canAssignAction,
  controllerProfile,
  startupText,
  rowsHTML,
  drawBoard,
  drawController,
  refreshActionLabels,
  renderDeviceSummary,
  commonSettingsCount,
  refreshSettingsControls
}) {
  function render() {
    if (!state.draft) return;
    const k = currentKey(),
      a = uiAction(state.draft.pins[pinName(state.selected)]?.action),
      edits = changed(),
      boot = startupText();
    drawBoard();
    drawController();
    refreshActionLabels();
    renderConsole();
    renderDeviceSummary();
    $('selected-name').textContent = k.name;
    $('selected-key').textContent = a.key;
    $('selected-description').textContent = a.description;
    $('pin-detail').textContent = `GPIO ${k.pin} · ${pinName(k.pin)} · 功能编号 ${a.id}`;
    for (const button of document.querySelectorAll('[data-action]')) {
      button.classList.toggle('active', Number(button.dataset.action) === a.id);
      button.setAttribute('aria-pressed', String(Number(button.dataset.action) === a.id));
      button.disabled = state.busy || !canAssignAction(Number(button.dataset.action));
      button.setAttribute('aria-disabled', String(button.disabled));
    }
    $('more-actions').value = a.id;
    $('more-actions').disabled = state.busy;
    $('change-count').textContent = edits.length;
    $('changes').innerHTML = edits.length ? rowsHTML(edits) : '<p class="empty-changes">还没有改动。点一下上面的按钮开始。</p>';
    $('startup-title').textContent = boot.title;
    $('startup-detail').textContent = boot.detail;
    $('show-startup').disabled = !boot.keys.length;
    $('undo').disabled = state.busy || !state.undo.length;
    $('reset').disabled = state.busy || !edits.length;
    $('connect').disabled = state.busy || offline;
    $('backup').disabled = state.busy || !state.connected;
    $('save').disabled = state.busy || !state.connected || !edits.length || state.draft.gamepad.profileNumber !== 1;
    $('reboot').disabled = state.busy || !state.connected || edits.length > 0 || commonSettingsCount() > 0;
    $('capture').disabled = state.busy && !state.capturing || !state.connected;
    $('capture').textContent = state.capturing ? '停止定位' : '定位实体按键';
    $('import').disabled = state.busy;
    $('export').disabled = state.busy;
    $('mapping-name').disabled = state.busy;
    $('status').textContent = state.connected ? '已读取设备' : '离线编辑';
    $('status').className = `status ${state.connected ? 'online' : ''}`;
    $('connect').textContent = offline ? '本机工具中连接' : state.connected ? '重新读取' : '连接并读取设备';
  }
  function renderConsole() {
    const mode = MODES[state.draft.gamepad.inputMode] || (state.draft.gamepad.inputMode === undefined ? '未读取' : String(state.draft.gamepad.inputMode));
    $('mode-value').textContent = mode;
    $('direction-value').textContent = {
      0: '十字方向键',
      1: '左摇杆方向',
      2: '右摇杆方向'
    }[state.draft.gamepad.dpadMode] || '未读取';
    $('draft-value').textContent = changed().length ? `${changed().length} 处待写入` : state.connected ? '与设备一致' : '离线预览';
    const position = id => KEYS.filter(k => state.draft.pins[pinName(k.pin)]?.action === id).map(k => k.name.replace('（加号）', '').replace('（减号）', '')).join('、') || '未分配';
    $('system-hint').innerHTML = `<span><b>${esc(uiAction(14).key)}</b>${esc(position(14))}</span><span><b>${esc(uiAction(13).key)}</b>${esc(position(13))}</span>`;
    const profile = controllerProfile();
    $('board-caption').textContent = profile.name + ' 标注';
    $('mapping-output').textContent = `连接模式：${mode}。对照手柄只切换图示和按键名称。` + (state.draft.gamepad.inputMode !== undefined && profile.modes.length && !profile.modes.includes(state.draft.gamepad.inputMode) ? ' 当前对照与输出模式不同，实际输出以连接模式为准。' : '');
    refreshSettingsControls();
  }
  return {
    render
  };
}
