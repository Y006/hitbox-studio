// Presentation names and supported actions for each controller family.
import { action } from "./core.mjs";
import { state } from "./state.mjs";
export function createControllerProfiles() {
  // These names are a presentation of the same firmware action IDs, not new mappings.
  const CONTROLLER_PROFILES = {
    switch2: {
      name: 'Nintendo Switch 2 Pro',
      family: 'nintendo',
      modes: [1],
      labels: {},
      extras: ['C · GameChat', 'GL / GR · 背键'],
      note: 'LS / RS 表示摇杆按下。C、GL / GR 在本工具中未提供映射。'
    },
    switch: {
      name: 'Nintendo Switch Pro',
      family: 'nintendo',
      modes: [1],
      labels: {},
      extras: [],
      note: 'LS / RS 表示摇杆按下；摇杆倾斜方向由设备的方向输出设置决定。'
    },
    xbox: {
      name: 'Xbox Series · XInput',
      family: 'xbox',
      modes: [0, 5],
      labels: {
        5: 'A',
        6: 'B',
        7: 'X',
        8: 'Y',
        9: 'LB',
        10: 'RB',
        11: 'LT',
        12: 'RT',
        13: 'View',
        14: 'Menu',
        15: 'Xbox',
        16: 'A2'
      },
      descriptions: {
        13: '视图 / Back',
        14: '菜单 / Start',
        15: 'Xbox 主菜单',
        16: '此模式无对应按键'
      },
      unavailable: [16],
      extras: ['Share · 未提供映射'],
      note: 'LS / RS 表示摇杆按下；View / Menu 对应旧款的 Back / Start。Share 暂不提供映射。'
    },
    ps5: {
      name: 'PS5 · DualSense',
      family: 'playstation',
      modes: [13],
      labels: {
        5: '×',
        6: '○',
        7: '□',
        8: '△',
        9: 'L1',
        10: 'R1',
        11: 'L2',
        12: 'R2',
        13: 'Create',
        14: 'Options',
        15: 'PS',
        16: '触摸板',
        17: 'L3',
        18: 'R3'
      },
      descriptions: {
        13: '创建菜单',
        14: '选项菜单',
        15: 'PS 主菜单',
        16: '触摸板按下'
      },
      extras: ['麦克风静音 · 未提供映射'],
      note: '触摸板仅映射按下，不包含触摸或滑动。L3 / R3 表示摇杆按下。'
    },
    ps4: {
      name: 'PS4 · DUALSHOCK 4',
      family: 'playstation',
      modes: [4],
      labels: {
        5: '×',
        6: '○',
        7: '□',
        8: '△',
        9: 'L1',
        10: 'R1',
        11: 'L2',
        12: 'R2',
        13: 'Share',
        14: 'Options',
        15: 'PS',
        16: '触摸板',
        17: 'L3',
        18: 'R3'
      },
      descriptions: {
        13: '分享菜单',
        14: '选项菜单',
        15: 'PS 主菜单',
        16: '触摸板按下'
      },
      extras: [],
      note: '触摸板仅映射按下，不包含触摸或滑动。L3 / R3 表示摇杆按下。'
    },
    ps3: {
      name: 'PS3 · DUALSHOCK 3',
      family: 'playstation',
      modes: [2],
      labels: {
        5: '×',
        6: '○',
        7: '□',
        8: '△',
        9: 'L1',
        10: 'R1',
        11: 'L2',
        12: 'R2',
        13: 'Select',
        14: 'Start',
        15: 'PS',
        16: 'A2',
        17: 'L3',
        18: 'R3'
      },
      descriptions: {
        13: '选择',
        14: '开始',
        15: 'PS 主菜单',
        16: '此模式无对应按键'
      },
      unavailable: [16],
      extras: [],
      note: 'L3 / R3 表示摇杆按下；按键图只展示可分配的数字按键。'
    },
    generic: {
      name: 'GP2040 通用功能',
      family: 'generic',
      modes: [],
      labels: {
        5: 'B1',
        6: 'B2',
        7: 'B3',
        8: 'B4',
        9: 'L1',
        10: 'R1',
        11: 'L2',
        12: 'R2',
        13: 'S1',
        14: 'S2',
        15: 'A1',
        16: 'A2',
        17: 'L3',
        18: 'R3'
      },
      descriptions: {
        13: '辅助键 S1',
        14: '辅助键 S2',
        15: '辅助键 A1',
        16: '辅助键 A2'
      },
      extras: [],
      note: '通用功能编号按设备实际连接模式转换为按键；键盘模式的具体键码需在固件键盘映射中配置。'
    }
  };
  try {
    const saved = localStorage.getItem('hitbox-controller-profile');
    if (saved === 'auto' || CONTROLLER_PROFILES[saved]) state.controllerPreference = saved;
  } catch {}
  function controllerProfileKey() {
    return state.controllerPreference === 'auto' ? {
      0: 'xbox',
      1: 'switch2',
      2: 'ps3',
      4: 'ps4',
      5: 'xbox',
      13: 'ps5'
    }[state.draft?.gamepad?.inputMode] || 'generic' : state.controllerPreference;
  }
  function controllerProfile() {
    return CONTROLLER_PROFILES[controllerProfileKey()];
  }
  function uiAction(id) {
    const a = action(id),
      profile = controllerProfile();
    return {
      ...a,
      key: profile.labels[id] ?? a.key,
      description: profile.descriptions?.[id] ?? a.description
    };
  }
  function canAssignAction(id) {
    return !controllerProfile().unavailable?.includes(id);
  }
  return {
    controllerProfileKey,
    controllerProfile,
    uiAction,
    canAssignAction
  };
}
