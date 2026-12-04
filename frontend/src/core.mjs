export const ACTIONS = [
  {id:6,key:'A',description:'右侧面键',kind:'face'}, {id:5,key:'B',description:'下方面键',kind:'face'},
  {id:8,key:'X',description:'上方面键',kind:'face'}, {id:7,key:'Y',description:'左侧面键',kind:'face'},
  {id:9,key:'L',description:'左肩键',kind:'shoulder'}, {id:10,key:'R',description:'右肩键',kind:'shoulder'},
  {id:11,key:'ZL',description:'左扳机键',kind:'shoulder'}, {id:12,key:'ZR',description:'右扳机键',kind:'shoulder'},
  {id:1,key:'↑',description:'方向上',kind:'direction'}, {id:2,key:'↓',description:'方向下',kind:'direction'},
  {id:3,key:'←',description:'方向左',kind:'direction'}, {id:4,key:'→',description:'方向右',kind:'direction'},
  {id:14,key:'＋',description:'加号',kind:'system'}, {id:13,key:'－',description:'减号',kind:'system'},
  {id:15,key:'HOME',description:'主菜单',kind:'system'}, {id:16,key:'截图',description:'截图 / 录像',kind:'system'},
  {id:17,key:'LS',description:'左摇杆按下',kind:'system'}, {id:18,key:'RS',description:'右摇杆按下',kind:'system'},
  {id:32,key:'TURBO',description:'连发功能键',kind:'system'}, {id:-10,key:'—',description:'未分配',kind:'system'},
];
// Physical positions and GPIOs for the supported leverless controller layout.
export const KEYS = [
  {pin:27,x:234,y:89,r:48,name:'左侧方向区 · 上方'},
  {pin:5,x:72,y:200,r:48,name:'左侧方向区 · 最左'},
  {pin:3,x:207,y:200,r:48,name:'左侧方向区 · 中间'},
  {pin:4,x:325,y:254,r:48,name:'左侧方向区 · 最右'},
  {pin:18,x:461,y:84,r:48,name:'上方独立按钮'},
  {pin:10,x:432,y:203,r:48,name:'右手上排 · 第 1 个'},
  {pin:11,x:563,y:155,r:48,name:'右手上排 · 第 2 个'},
  {pin:12,x:689,y:155,r:48,name:'右手上排 · 第 3 个'},
  {pin:13,x:807,y:185,r:48,name:'右手上排 · 第 4 个'},
  {pin:6,x:432,y:330,r:48,name:'右手下排 · 第 1 个'},
  {pin:7,x:563,y:282,r:48,name:'右手下排 · 第 2 个'},
  {pin:8,x:689,y:282,r:48,name:'右手下排 · 第 3 个'},
  {pin:9,x:807,y:312,r:48,name:'右手下排 · 第 4 个'},
  {pin:26,x:244,y:470,r:48,name:'底部左侧按钮'},
  {pin:2,x:392,y:474,r:58,name:'底部中央大按钮'},
  {pin:19,x:545,y:421,r:48,name:'底部右侧按钮'},
  {pin:14,x:105,y:43,r:19,name:'左上 TURBO 小按钮',small:true},
  {pin:21,x:618,y:43,r:19,name:'右上 TOUCH 小按钮',small:true},
  {pin:20,x:674,y:43,r:19,name:'右上 HOME 小按钮',small:true},
  {pin:16,x:730,y:43,r:19,name:'右上 BACK 小按钮',small:true},
  {pin:17,x:786,y:43,r:19,name:'右上 START 小按钮',small:true},
];
export const MODES = {0:'XInput',1:'Switch',2:'PS3',3:'键盘',4:'PS4',5:'Xbox One',13:'PS5',14:'通用 HID'};
export const pinName = n => `pin${String(n).padStart(2,'0')}`;
export const action = id => ACTIONS.find(a=>a.id===id) || {id,key:'自定义',description:`功能 ${id}`,kind:'system'};
export const clone = value => JSON.parse(JSON.stringify(value));
export function setAction(config,pin,id) {
  const out=clone(config), key=pinName(pin);
  if(!KEYS.some(k=>k.pin===pin)||!ACTIONS.some(a=>a.id===id)||!out.pins[key]) throw Error('不支持的按键');
  out.pins[key]={...out.pins[key],action:id,customButtonMask:0,customDpadMask:0};
  return out;
}
export function differences(base,draft) {
  return KEYS.filter(k=>JSON.stringify(base.pins[pinName(k.pin)])!==JSON.stringify(draft.pins[pinName(k.pin)]))
    .map(k=>({...k,before:base.pins[pinName(k.pin)]?.action,after:draft.pins[pinName(k.pin)]?.action}));
}
export function startup(config) {
  const fields={5:'B1',6:'B2',7:'B3',8:'B4',9:'L1',10:'R1',11:'L2',12:'R2'};
  return KEYS.flatMap(k=>{
    const a=config.pins[pinName(k.pin)]?.action, field=fields[a];
    const mode=field?config.gamepad?.[`inputMode${field}`]:undefined;
    return Number.isInteger(mode)&&mode>=0?[{...k,action:a,mode}]:[];
  });
}
export function applyMapping(draft,mapping) {
  // Imported maps affect drawn keys only; device settings remain unchanged.
  let next=clone(draft);
  for(const k of KEYS) {
    const value=mapping.pins?.[pinName(k.pin)];
    if(value && ACTIONS.some(a=>a.id===value.action)) next=setAction(next,k.pin,value.action);
  }
  return next;
}
export function createEmptyDraft(){
  return {pins:Object.fromEntries(KEYS.map(k=>[pinName(k.pin),{action:-10,customButtonMask:0,customDpadMask:0}])),gamepad:{profileNumber:1}};
}
export function validateImport(data) {
  if(!data||typeof data!=='object'||Array.isArray(data)||!data.pins||typeof data.pins!=='object'||Array.isArray(data.pins))throw Error('请选择包含按键映射的 JSON 文件。');
  if(data.format!==undefined){
    if(data.format!=='hitbox-keymap'||data.version!==1)throw Error('不支持此映射文件格式或版本。');
    if(data.layout!=='leverless-16')throw Error('该映射文件的实体按钮布局与当前布局不同。');
  }
  for(const k of KEYS){
    const value=data.pins[pinName(k.pin)];
    if(!value||!Number.isInteger(value.action)||!ACTIONS.some(a=>a.id===value.action))throw Error('文件缺少按键或包含不支持的功能编号。');
    if(value.customButtonMask||value.customDpadMask)throw Error('该文件包含尚不支持的组合按键，请使用设备官方配置页恢复。');
  }
  return data;
}
export function createMappingFile(config,name){
  validateImport(config);
  return {format:'hitbox-keymap',version:1,layout:'leverless-16',name:String(name||'').trim().slice(0,80)||'未命名方案',pins:Object.fromEntries(KEYS.map(k=>[pinName(k.pin),{action:config.pins[pinName(k.pin)].action,customButtonMask:0,customDpadMask:0}]))};
}
