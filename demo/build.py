"""Build demo/index.html for GitHub Pages or local offline use; no dependencies."""
import json
from pathlib import Path
import re
import sys

# Permit both `python demo/build.py` and imports from the launcher.
if __package__ in (None, ''):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend import FRONTEND
from backend.assets import build_assets

IMPORT = re.compile(r'^import\s*\{([^}]+)\}\s*from\s*[\'\"]([^\'\"]+)[\'\"];?\s*$', re.M)
EXPORT = re.compile(r'^export\s+(?:(?:async\s+)?function|const|let|class)\s+(\w+)', re.M)


def bundle_modules(entry):
    modules = []
    visited = set()
    visiting = set()

    def collect(filename):
        filename = filename.resolve()
        key = filename.relative_to(FRONTEND).as_posix()
        if key in visited:
            return
        if key in visiting:
            raise ValueError(f'Circular module dependency: {key}')
        visiting.add(key)
        source = filename.read_text(encoding='utf-8')
        dependencies = []
        for match in IMPORT.finditer(source):
            dependency = (filename.parent / match.group(2)).resolve()
            collect(dependency)
            names = re.sub(r'\b(\w+)\s+as\s+(\w+)\b', r'\1: \2', match.group(1))
            dependency_key = dependency.relative_to(FRONTEND).as_posix()
            dependencies.append(f'const {{{names}}} = __modules[{json.dumps(dependency_key)}];')
        exports = EXPORT.findall(source)
        source = IMPORT.sub('', source)
        source = re.sub(r'^export\s+', '', source, flags=re.M)
        modules.append(f'// {key}\n__modules[{json.dumps(key)}] = (() => {{\n'
                       + '\n'.join(dependencies) + '\n' + source
                       + '\nreturn {' + ', '.join(exports) + '};\n})();')
        visiting.remove(key)
        visited.add(key)

    collect(FRONTEND / entry)
    return 'const __modules = Object.create(null);\n' + '\n\n'.join(modules)

def build_demo():
    build_assets()
    html = (FRONTEND / 'index.html').read_text(encoding='utf-8')
    css = (FRONTEND / 'styles.css').read_text(encoding='utf-8')
    capabilities = (FRONTEND / 'assets/capabilities.json').read_text(encoding='utf-8')
    artwork = (FRONTEND / 'assets/controller-art.json').read_text(encoding='utf-8')
    script = ('globalThis.HITBOX_OFFLINE=true;\n'
              + 'globalThis.HITBOX_CAPABILITIES=' + capabilities + ';\n'
              + 'globalThis.HITBOX_CONTROLLER_ART=' + artwork + ';\n'
              + bundle_modules('src/app.mjs')).replace('</', '<\\/')
    html = html.replace('<link rel="stylesheet" href="styles.css">', '<style>\n' + css + '\n</style>')
    html = html.replace('<script type="module" src="src/app.mjs"></script>', '<script type="module">\n' + script + '\n</script>')
    output = Path(__file__).resolve().parent / 'index.html'
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(html, encoding='utf-8')
    return output



if __name__ == '__main__':
    print(build_demo())
