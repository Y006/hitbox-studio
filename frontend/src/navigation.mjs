// Workspace navigation, subpanels, and display preferences.
import { $ } from "./dom.mjs";
import { state, offline } from "./state.mjs";
export function createNavigation({
  render,
  loadCommonSettings
}) {
  let activeWorkspace = 'mapping';
  const lastPanels = {
    settings: 'startup',
    docs: 'manual'
  };
  function initConsole() {
    document.querySelectorAll('[data-workspace]').forEach(button => button.addEventListener('click', () => {
      const name = button.dataset.workspace;
      showConsolePanel(lastPanels[name] || name);
    }));
    document.querySelectorAll('[data-panel]').forEach(button => button.addEventListener('click', () => showConsolePanel(button.dataset.panel)));
    $('files-to-mapping').addEventListener('click', () => showConsolePanel('mapping'));
    $('controller-profile').value = state.controllerPreference;
    $('controller-profile').addEventListener('change', event => {
      state.controllerPreference = event.target.value;
      try {
        localStorage.setItem('hitbox-controller-profile', state.controllerPreference);
      } catch {}
      render();
    });
    document.querySelectorAll('[data-mapping-view]').forEach(button => button.addEventListener('click', () => {
      document.querySelectorAll('[data-mapping-view]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      $('mapping-controller').hidden = button.dataset.mappingView !== 'controller';
      $('mapping-list').hidden = button.dataset.mappingView !== 'list';
    }));
    $('startup-mode').value = String(state.draft.gamepad.inputMode ?? 1);
    $('startup-mode').addEventListener('change', render);
  }
  function showConsolePanel(name) {
    const settings = ['startup', 'direction', 'lighting', 'turbo'];
    activeWorkspace = settings.includes(name) ? 'settings' : ['manual', 'capability'].includes(name) ? 'docs' : name;
    if (activeWorkspace === 'settings' || activeWorkspace === 'docs') lastPanels[activeWorkspace] = name;
    document.querySelectorAll('[data-workspace]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.workspace === activeWorkspace)));
    document.querySelectorAll('[data-panel]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.panel === name)));
    document.querySelectorAll('.editor-scroll .panel-body').forEach(panel => panel.hidden = panel.id !== 'panel-' + name);
    $('settings-tabs').hidden = activeWorkspace !== 'settings';
    $('docs-tabs').hidden = activeWorkspace !== 'docs';
    $('settings-form').hidden = activeWorkspace !== 'settings';
    $('mapping-dock').hidden = activeWorkspace !== 'mapping';
    document.querySelector('.editor-scroll').scrollTop = 0;
    if (activeWorkspace === 'settings' && !state.settingsState && !state.busy && !offline && state.settingsAvailable) loadCommonSettings();
  }
  return {
    initConsole,
    showConsolePanel
  };
}
