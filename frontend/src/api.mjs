// Local HTTP requests, timeouts, and connection invalidation.
import { notice } from "./dom.mjs";
import { state, offline } from "./state.mjs";
export async function api(route, body) {
  if (offline) throw new Error('演示版不连接设备，请使用本机工具。');
  const options = body === undefined ? {} : {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Hitbox-Token': state.token
    },
    body: JSON.stringify(body)
  };
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), route === '/api/backup' || route === '/api/save' || route === '/api/settings/save' ? 100000 : 30000);
  try {
    const r = await fetch(route, {
      ...options,
      signal: controller.signal
    });
    const data = await r.json();
    if (!r.ok) {
      const error = new Error(data.error || '操作失败');
      error.status = r.status;
      error.details = data;
      throw error;
    }
    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw Error('连接超时。请确认设备处于配置模式，再重新读取；不要重复点击写入。');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
export function handleError(error) {
  notice(error.message + (error.details?.backup ? `\n修改前备份：${error.details.backup}` : ''), 'error');
  if (!error.status || error.status >= 500 || error.status === 409) {
    state.connected = false;
    state.revision = null;
  }
}
