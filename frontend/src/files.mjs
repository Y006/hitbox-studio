// Import and export of named mapping files.
import { clone, applyMapping, validateImport, createMappingFile } from "./core.mjs";
import { $, notice, download } from "./dom.mjs";
import { state, changed } from "./state.mjs";
export function createMappingFiles({
  render,
  showConsolePanel
}) {
  function initMappingFiles() {
    $('export').addEventListener('click', () => {
      if (state.busy) return;
      try {
        const data = createMappingFile(state.draft, $('mapping-name').value);
        const filename = data.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').replace(/[. ]+$/g, '') || 'keymap';
        download(data, filename + '.json');
        $('mapping-name').value = data.name;
        $('mapping-file-status').textContent = `已生成下载：${filename}.json`;
      } catch (error) {
        notice(error.message, 'error');
      }
    });
    $('import').addEventListener('click', () => $('import-file').click());
    $('import-file').addEventListener('change', async event => {
      const file = event.target.files[0];
      if (!file || state.busy) return;
      state.busy = true;
      render();
      try {
        if (file.size > 1000000) throw Error('文件过大，请选择按键映射 JSON 文件。');
        const data = validateImport(JSON.parse(await file.text()));
        if (changed().length && !confirm('载入文件将替换当前按键草稿。继续载入？')) return;
        const next = applyMapping(state.draft, data);
        state.undo.push(clone(state.draft));
        if (state.undo.length > 80) state.undo.shift();
        state.draft = next;
        $('mapping-name').value = (typeof data.name === 'string' ? data.name : file.name.replace(/\.(json|gp2040)$/i, '')).slice(0, 80);
        $('mapping-file-status').textContent = `已载入：${file.name}`;
        notice('已载入按键映射，可继续编辑或写入设备。', 'success');
        showConsolePanel('mapping');
      } catch (error) {
        notice(error instanceof SyntaxError ? '文件不是有效的 JSON。' : error.message, 'error');
      } finally {
        state.busy = false;
        event.target.value = '';
        render();
      }
    });
  }
  return {
    initMappingFiles
  };
}
