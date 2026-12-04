"""Prepare controller artwork for the local app and static demo; standard library only."""
import base64
import json
import xml.etree.ElementTree as ET

from . import FRONTEND

SVG = 'http://www.w3.org/2000/svg'
XLINK = 'http://www.w3.org/1999/xlink'
ET.register_namespace('', SVG)
ET.register_namespace('xlink', XLINK)

def clean_svg(path):
    root = ET.parse(path).getroot()
    allowed = {'svg', 'g', 'defs', 'path', 'circle', 'ellipse', 'rect', 'line', 'polygon',
               'polyline', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask',
               'pattern', 'use', 'style', 'text', 'tspan', 'title', 'desc'}
    def clean(element):
        for child in list(element):
            if child.tag.rsplit('}', 1)[-1] not in allowed:
                element.remove(child)
            else:
                clean(child)
        for key in list(element.attrib):
            name = key.rsplit('}', 1)[-1]
            if name.startswith('on') or (key.startswith('{') and not key.startswith('{'+XLINK+'}')):
                del element.attrib[key]
            elif name == 'href' and not element.attrib[key].startswith('#'):
                del element.attrib[key]
        if element.text and not element.text.strip():
            element.text = None
        element.tail = None
    clean(root)
    root.attrib.pop('width', None)
    root.attrib.pop('height', None)
    return ET.tostring(root, encoding='unicode')

def build_assets():
    profiles = json.loads((FRONTEND / 'assets/controller-hotspots.json').read_text(encoding='utf-8'))
    for name, profile in profiles.items():
        svg = clean_svg(FRONTEND / f'assets/controllers/source/{name}-original.svg')
        (FRONTEND / f'assets/controllers/{name}.svg').write_text(svg+'\n', encoding='utf-8')
        profile['image'] = 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode()).decode()
    licenses = {name:(FRONTEND / f'assets/controllers/source/{name}-LICENSE.txt').read_text(encoding='utf-8')
                for name in ('AL2009man', 'frolovlife')}
    data = json.dumps({'profiles':profiles, 'licenses':licenses}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    (FRONTEND / 'assets/controller-art.json').write_text(data+'\n', encoding='utf-8')

def prepare_frontend():
    if not (FRONTEND / 'index.html').is_file():
        raise FileNotFoundError('缺少 frontend/index.html，请使用完整的项目目录。')
    if not (FRONTEND / 'assets/controller-art.json').is_file():
        build_assets()
