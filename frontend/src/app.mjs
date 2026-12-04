import {createEmptyDraft, clone} from './core.mjs';
import {state, offline, changed} from './state.mjs';
import {$, notice, syncWindowLayoutWidth} from './dom.mjs';
import {api, handleError} from './api.mjs';
import {createControllerProfiles} from './controller-profiles.mjs';
import {createMapping} from './mapping.mjs';
import {createMappingFiles} from './files.mjs';
import {createDeviceActions} from './device.mjs';
import {createSettings} from './settings.mjs';
import {createCapabilities} from './capabilities.mjs';
import {createNavigation} from './navigation.mjs';
import {createRenderer} from './render.mjs';
import {createBoardView} from './board.mjs';
import {createControllerView} from './controller.mjs';

// The entry point connects features through callbacks; features do not import
// each other or the entry point, keeping the module graph free of cycles.
let renderer;
let navigation;
const render = () => renderer.render();
const showConsolePanel = name => navigation.showConsolePanel(name);
const profiles = createControllerProfiles();
const mapping = createMapping({...profiles, render, showConsolePanel});
const settings = createSettings({api, handleError, render, showConsolePanel});
const capabilities = createCapabilities();
const boardView = createBoardView({...profiles, render, showConsolePanel});
const controllerView = createControllerView({...profiles, assignAction: mapping.assignAction});
const files = createMappingFiles({render, showConsolePanel});
const device = createDeviceActions({api, handleError, render, ...mapping, ...settings});
navigation = createNavigation({render, loadCommonSettings: settings.loadCommonSettings});
renderer = createRenderer({...profiles, ...mapping, ...boardView, ...controllerView, ...capabilities, ...settings});

async function init() {
  try {
    syncWindowLayoutWidth();
    window.addEventListener('resize', syncWindowLayoutWidth);
    state.base = createEmptyDraft();
    state.draft = clone(state.base);

    let artwork;
    if (offline) {
      state.capabilityReport = globalThis.HITBOX_CAPABILITIES;
      artwork = globalThis.HITBOX_CONTROLLER_ART;
    } else {
      const session = await api('/api/session');
      state.token = session.token;
      state.settingsAvailable = !!session.commonSettings;
      [state.capabilityReport, artwork] = await Promise.all([
        api('/api/capabilities').catch(() => null),
        api('/assets/controller-art.json')
      ]);
    }
    controllerView.initControllerArtwork(artwork);
    mapping.initMapping();
    files.initMappingFiles();
    navigation.initConsole();
    capabilities.initCapabilities();
    settings.initSettings();

    for (const [id, handler] of Object.entries({
      connect: device.connect, capture: device.capture, backup: device.backup,
      reboot: device.reboot, save: device.review, 'confirm-save': device.save
    })) {
      $(id).addEventListener('click', handler);
    }
    window.addEventListener('beforeunload', event => {
      if (changed().length || settings.commonSettingsCount()) {
        event.preventDefault();
        event.returnValue = '';
      }
    });
    render();
    notice(offline
      ? '交互演示：可改键、切换手柄图、导入导出 JSON；连接和写入设备请使用本机工具。'
      : '连接设备读取键位，或在“方案与备份”中载入 JSON 文件。');
    // A successful CLI device probe requests one fresh read when the page opens.
    const launchUrl = new URL(window.location.href);
    if (!offline && launchUrl.searchParams.get('connect') === '1') {
      launchUrl.searchParams.delete('connect');
      window.history.replaceState(null, '', launchUrl.pathname + launchUrl.search + launchUrl.hash);
      await device.connect();
    }
  } catch (error) {
    notice('页面启动失败：' + error.message + '。请通过项目根目录的 hitbox.sh 或 hitbox.ps1 重新打开。', 'error');
  }
}

init();
