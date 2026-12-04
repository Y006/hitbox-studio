// Device settings drafts, read/save actions, and setting control state.
import { clone } from "./core.mjs";
import { $, notice } from "./dom.mjs";
import { state, offline, changed } from "./state.mjs";
export function createSettings({
  api,
  handleError,
  render,
  showConsolePanel
}) {
  function initSettings() {
    $('settings-read').addEventListener('click', loadCommonSettings);
    $('settings-save').addEventListener('click', saveCommonSettings);
    $('settings-revert').addEventListener('click', populateCommonSettings);
    $('settings-form').addEventListener('submit', e => e.preventDefault());
    $('settings-form').addEventListener('input', refreshSettingsControls);
    $('settings-form').addEventListener('change', refreshSettingsControls);
    $('settings-reboot').addEventListener('click', async () => {
      if (state.busy || !state.settingsState || commonSettingsCount()) return;
      state.busy = true;
      render();
      try {
        await api('/api/reboot', {
          bootMode: 0
        });
        state.connected = false;
        state.revision = null;
        state.settingsState = null;
        $('settings-status').textContent = '已请求返回手柄模式。现在可以拔线接回主机。';
        notice('已请求返回手柄模式。再次编辑时，按住当前 START 功能对应的实体按钮接回电脑。', 'success');
      } catch (error) {
        handleError(error);
      } finally {
        state.busy = false;
        render();
      }
    });
    $('footer-settings').addEventListener('click', () => showConsolePanel('startup'));
    if (offline) $('settings-status').textContent = '当前为交互演示，可编辑和导入导出按键方案。读取和保存设备设置请使用本机工具。';else if (!state.settingsAvailable) $('settings-status').textContent = '请关闭旧版启动程序并重新启动，以使用设备设置。';
    refreshSettingsControls();
  }
  function commonSettingsChanges() {
    const changes = {};
    if (!state.settingsState) return changes;
    document.querySelectorAll('[data-setting]').forEach(input => {
      const [section, field] = input.dataset.setting.split('.');
      if (!(field in (state.settingsState.sections[section] || {}))) return;
      const value = input.type === 'checkbox' ? Number(input.checked) : Number(input.value) * Number(input.dataset.scale || 1);
      if (value !== Number(state.settingsState.sections[section][field])) (changes[section] ??= {})[field] = value;
    });
    return changes;
  }
  function commonSettingsCount() {
    return Object.values(commonSettingsChanges()).reduce((sum, x) => sum + Object.keys(x).length, 0);
  }
  function refreshSettingsControls() {
    if (!$('settings-form')) return;
    const count = commonSettingsCount();
    const changedSections = commonSettingsChanges();
    const groups = [];
    if (changedSections.GamepadOptions?.inputMode !== undefined) groups.push('连接与启动');
    if (changedSections.GamepadOptions?.dpadMode !== undefined || changedSections.GamepadOptions?.socdMode !== undefined) groups.push('方向与 SOCD');
    if (changedSections.LedOptions || changedSections.DisplayOptions) groups.push('灯光与屏幕');
    if (changedSections.AddonsOptions) groups.push('Turbo 连发');
    document.querySelectorAll('.settings-fields').forEach(fieldset => fieldset.disabled = !state.settingsState || state.busy || offline);
    $('settings-read').disabled = state.busy || offline || !state.settingsAvailable;
    $('settings-save').disabled = state.busy || offline || !state.settingsState || !count;
    $('settings-revert').disabled = state.busy || !count;
    $('settings-reboot').disabled = state.busy || offline || !state.settingsState || count > 0 || changed().length > 0;
    $('settings-change-count').textContent = state.settingsState ? count ? `${count} 项设置待保存（${groups.join("、")}）；将一起备份并保存。` : '设置与最近读取一致。' : '尚未读取设置。';
    $('brightness-value').textContent = state.settingsState ? document.querySelector('[data-setting="LedOptions.brightnessMaximum"]').value : '—';
  }
  function populateCommonSettings() {
    if (!state.settingsState) return;
    document.querySelectorAll('[data-setting]').forEach(input => {
      const [section, field] = input.dataset.setting.split('.'),
        value = state.settingsState.sections[section]?.[field];
      input.disabled = value === undefined;
      if (value === undefined) return;
      if (input.type === 'checkbox') input.checked = Boolean(value);else {
        if (input.tagName === 'SELECT' && !Array.from(input.options).some(o => o.value === String(value))) {
          const option = document.createElement('option');
          option.value = value;
          option.textContent = `设备当前值 ${value}`;
          input.append(option);
        }
        input.value = Number(value) / Number(input.dataset.scale || 1);
      }
    });
    refreshSettingsControls();
  }
  async function loadCommonSettings() {
    if (state.busy || offline || !state.settingsAvailable) return;
    if (commonSettingsCount() && !confirm('重新读取会替换尚未保存的设置草稿，继续？')) return;
    state.busy = true;
    render();
    $('settings-status').textContent = '正在读取设备的模式、灯光、屏幕与连发设置…';
    try {
      state.settingsState = await api('/api/settings');
      populateCommonSettings();
      $('settings-status').textContent = `已读取 ${state.settingsState.firmware.boardConfigLabel}。各分类草稿统一保存，保存范围见下方列表。`;
    } catch (error) {
      state.settingsState = null;
      $('settings-status').textContent = error.message;
    } finally {
      state.busy = false;
      render();
    }
  }
  async function saveCommonSettings() {
    if (state.busy || !state.settingsState) return;
    const invalid = Array.from(document.querySelectorAll('[data-setting]')).find(input => !input.checkValidity());
    if (invalid) {
      showConsolePanel(invalid.closest('.panel-body').id.replace('panel-', ''));
      invalid.reportValidity();
      return;
    }
    const changes = commonSettingsChanges();
    if (!Object.keys(changes).length) return;
    state.busy = true;
    render();
    $('settings-status').textContent = '正在备份并保存全部设置改动…';
    try {
      const result = await api('/api/settings/save', {
        revision: state.settingsState.revision,
        changes
      });
      state.settingsState = result;
      populateCommonSettings();
      state.base.gamepad = clone(result.sections.GamepadOptions);
      state.draft.gamepad = clone(result.sections.GamepadOptions);
      $('startup-mode').value = String(state.draft.gamepad.inputMode);
      state.connected = false;
      state.revision = null;
      $('backup-location').textContent = `设置修改前备份：${result.backup}`;
      $('settings-status').textContent = '已保存并读回核对。可返回手柄模式；如果继续改键，请重新读取设备键位。';
      notice('设备设置已保存。图形按键草稿仍保留；继续写入键位前请重新读取设备。', 'success');
    } catch (error) {
      handleError(error);
      state.settingsState = null;
      $('settings-status').textContent = error.message + ' 请重新读取设备设置。';
    } finally {
      state.busy = false;
      render();
    }
  }
  return {
    initSettings,
    commonSettingsCount,
    refreshSettingsControls,
    loadCommonSettings
  };
}
