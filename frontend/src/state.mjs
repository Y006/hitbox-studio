// Shared application state; domain rules remain in core.mjs.
import { KEYS, differences } from "./core.mjs";
export const state = {
  base: null,
  draft: null,
  selected: 6,
  revision: null,
  connected: false,
  busy: false,
  token: '',
  undo: [],
  highlight: [],
  capturing: false,
  settingsAvailable: false,
  settingsState: null,
  capabilityReport: null,
  deviceFirmware: null,
  controllerPreference: 'auto'
};
export const offline = !!globalThis.HITBOX_OFFLINE;
export const currentKey = () => KEYS.find(key => key.pin === state.selected);
export const changed = () => state.base && state.draft ? differences(state.base, state.draft) : [];
