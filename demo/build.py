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
IDENTIFIER = r'[A-Za-z_$][\w$]*'
# JavaScript allows $ in names and comments between export and its declaration.
TRIVIA = r'(?:\s|//[^\n]*(?:\n|$)|/\*[\s\S]*?\*/)'
EXPORT = re.compile(
    rf'^export{TRIVIA}+(?:(?:async\s+)?function|const|let|class)\s+({IDENTIFIER})', re.M)
NAMED_IMPORT = re.compile(rf'({IDENTIFIER})(?:\s+as\s+({IDENTIFIER}))?')


def bundle_modules(entry):
    modules = []
    visited = set()
    visiting = set()
    exports_by_module = {}

    def collect(filename):
        filename = filename.resolve()
        key = filename.relative_to(FRONTEND).as_posix()
        if key in visited:
            return
        if key in visiting:
            raise ValueError(f'Circular module dependency: {key}')
        visiting.add(key)
        source = filename.read_text(encoding='utf-8')
        exports = EXPORT.findall(source)
        exports_by_module[key] = set(exports)
        dependencies = []
        for match in IMPORT.finditer(source):
            dependency = (filename.parent / match.group(2)).resolve()
            collect(dependency)
            dependency_key = dependency.relative_to(FRONTEND).as_posix()
            bindings = []
            for item in match.group(1).split(','):
                if not item.strip():
                    continue
                binding = NAMED_IMPORT.fullmatch(item.strip())
                if not binding:
                    raise ValueError(f'Unsupported import in {key}: {item.strip()}')
                imported, alias = binding.groups()
                if imported not in exports_by_module[dependency_key]:
                    raise ValueError(f'{key} imports {imported}, but {dependency_key} does not export it')
                bindings.append(f'{imported}: {alias}' if alias else imported)
            dependencies.append(f'const {{{", ".join(bindings)}}} = __modules[{json.dumps(dependency_key)}];')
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
