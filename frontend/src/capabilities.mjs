// Read-only device status and supported-feature documentation.
import { MODES } from "./core.mjs";
import { $, esc } from "./dom.mjs";
import { state } from "./state.mjs";
export function createCapabilities() {
  function initCapabilities() {
    const report = state.capabilityReport;
    if (report) {
      $('capability-version').textContent = '以下为本工具支持的功能范围。连接设备后显示读取到的状态。';
      $('capability-modules').innerHTML = report.modules.map(m => `<div class="capability-module"><b>${esc(m.name)} <span>${m.integrated ? '已接入' : '暂未接入'}</span></b><small>${esc(m.detail)}</small></div>`).join('');
      $('capability-limits').innerHTML = report.limits.map(t => `<li>${esc(t)}</li>`).join('');
      $('capability-sources').innerHTML = report.sources.map(x => `<a target="_blank" rel="noopener" href="${esc(x.url)}">${esc(x.title)} ↗</a>`).join(' · ');
    } else $('capability-version').textContent = '能力资料暂未载入。请重新启动本地程序。';
  }
  function renderDeviceSummary() {
    const sections = state.settingsState?.sections;
    const firmware = state.settingsState?.firmware || state.deviceFirmware;
    if (firmware) $('capability-version').textContent = `最近读取：${firmware.boardConfigLabel} · ${firmware.version}`;
    $('capability-state').innerHTML = [['模式', MODES[sections?.GamepadOptions?.inputMode ?? state.draft.gamepad.inputMode] || '未读取'], ['屏幕', sections?.DisplayOptions ? sections.DisplayOptions.enabled ? '启用' : '关闭' : '未读取'], ['RGB 亮度', sections?.LedOptions?.brightnessMaximum ?? '未读取'], ['连发', sections?.AddonsOptions ? sections.AddonsOptions.TurboInputEnabled ? `启用 · ${sections.AddonsOptions.turboShotCount} 次/秒` : '关闭' : '未读取']].map(([key, value]) => `<div><small>${esc(key)}</small><b>${esc(value)}</b></div>`).join('');
  }
  return {
    initCapabilities,
    renderDeviceSummary
  };
}
