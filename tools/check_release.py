#!/usr/bin/env python3
"""Check this repository's release layout and generated Node-RED export.

This is not a replacement for Supervisor's complete schema validation or a
real add-on installation test.
"""
from pathlib import Path
import ast
import json
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import parse_qs, unquote, urlsplit
import yaml

ROOT=Path(__file__).resolve().parents[1]
ADDON=ROOT/'hyper2000_zensdk_bridge'
URL='https://github.com/twoenter/Hyper2000-zenSDK-bridge'

class UniqueLoader(yaml.SafeLoader):
    pass

def unique_mapping(loader,node,deep=False):
    result={}
    for key_node,value_node in node.value:
        key=loader.construct_object(key_node,deep=deep)
        if key in result:raise ValueError(f'Duplicate YAML key: {key}')
        result[key]=loader.construct_object(value_node,deep=deep)
    return result

UniqueLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG,unique_mapping)

def require(condition,message):
    if not condition:raise ValueError(message)

def check():
    for p in ROOT.rglob('*.py'):
        if '__pycache__' not in p.parts:ast.parse(p.read_text(),filename=str(p))
    for p in ROOT.rglob('*.json'):json.loads(p.read_text())
    for p in list(ROOT.rglob('*.yaml'))+list(ROOT.rglob('*.yml')):
        yaml.load(p.read_text(),Loader=UniqueLoader)
    repo=yaml.safe_load((ROOT/'repository.yaml').read_text())
    manifest=yaml.safe_load((ADDON/'config.yaml').read_text())
    require(repo['url']==URL,'Unexpected repository URL')
    require(bool(repo.get('name')),'Missing repository name')
    require(manifest['slug']==ADDON.name,'Add-on slug and folder must match')
    require(manifest['ports']=={'8089/tcp':8089},'Unexpected default port mapping')
    require(manifest['options']=={'node_red_url':'http://homeassistant.local:1880/endpoint','username':'','password':''},'Default options must remain public examples')
    require(set(manifest['options'])==set(manifest['schema']),'Option/schema keys differ')
    require(set(manifest['arch'])=={'amd64','aarch64','armv7'},'Architecture list and build matrix must agree')
    require('image' not in manifest,'This release must install without an unpublished registry image')
    require(manifest['webui']=='http://[HOST]:[PORT:8089]/properties/report','Incorrect Web UI endpoint')
    require(manifest.get('url')==URL+'/tree/main/'+ADDON.name,'Incorrect add-on source URL')
    require(manifest.get('stage')=='experimental','Review release maturity explicitly before changing stage')
    require(manifest['version'] in (ADDON/'bridge.py').read_text(),'Bridge server version differs from manifest')
    require(manifest['version'] in (ADDON/'CHANGELOG.md').read_text(),'Add-on changelog is missing version')
    for p in ['README.md','DOCS.md','CHANGELOG.md','Dockerfile','bridge.py','translations/en.yaml']:
        require((ADDON/p).is_file() and (ADDON/p).stat().st_size>0,'Missing add-on file: '+p)
    en=yaml.safe_load((ADDON/'translations/en.yaml').read_text())
    require(set(en['configuration'])==set(manifest['options']),'English option labels missing')
    require(set(en['network'])==set(manifest['ports']),'English network labels missing')
    for k,item in en['configuration'].items():
        require(bool(item.get('name')) and bool(item.get('description')),'Incomplete English label: '+k)
    # Avoid accidental duplicate apps when prototype directories are copied into a release.
    configs=[p for p in ROOT.rglob('*') if p.name in ['config.yaml','config.yml','config.json'] and not any(part.startswith('.') or part=='rootfs' for part in p.relative_to(ROOT).parts)]
    require(configs==[ADDON/'config.yaml'],'Release contains multiple discoverable add-on configs')
    flow_file=ROOT/'nodered/hyper2000-zensdk-flow.json'
    flow=json.loads(flow_file.read_text())
    require(sum(n['type']=='tab' for n in flow)==1,'Expected a single flow tab')
    for n in flow:
        for forbidden in ['Configuratie','Volgende','bedienen','HA-fout','teruggeven']:
            require(forbidden not in n.get('name',''),'Untranslated node name')
    require('YOUR_HYPER_SERIAL_NUMBER' in next(n['func'] for n in flow if n['id']=='hyper_zen_config'),'Missing public serial placeholder')
    # Build in isolation: the check must not overwrite a developer's working tree.
    with tempfile.TemporaryDirectory() as temp:
        target=Path(temp)/'nodered'
        shutil.copytree(ROOT/'nodered',target,ignore=shutil.ignore_patterns('__pycache__'))
        subprocess.run([sys.executable,str(target/'build.py')],check=True,capture_output=True,text=True)
        require((target/flow_file.name).read_bytes()==flow_file.read_bytes(),'Generated flow is out of date; run python nodered/build.py')
    # Validate local Markdown references; public provider URLs are checked by review.
    for md in ROOT.rglob('*.md'):
        for link in re.findall(r'\]\(([^\s)]+)(?:\s+"[^"]*")?\)',md.read_text()):
            parsed=urlsplit(link)
            if parsed.scheme or link.startswith('#'):continue
            target=(md.parent/unquote(parsed.path)).resolve()
            require(target.is_relative_to(ROOT.resolve()),f'Link escapes repository: {md.name}: {link}')
            require(target.exists(),f'Broken local link: {md.relative_to(ROOT)}: {link}')
    badge=re.search(r'https://my\.home-assistant\.io/redirect/supervisor_add_addon_repository/\?[^)\s]+',(ROOT/'README.md').read_text())
    require(badge is not None,'Missing repository installation badge')
    require(parse_qs(urlsplit(badge.group()).query).get('repository_url')==[URL],'Badge points at another repository')
    workflow=yaml.safe_load((ROOT/'.github/workflows/validate.yml').read_text())
    build=workflow['jobs']['container']['strategy']['matrix']['include']
    require({i['arch'] for i in build}==set(manifest['arch']),'Container CI does not cover the manifest architecture list')
    print('Release layout, metadata, translations, generated flow and local Markdown links: OK')

if __name__=='__main__':
    try:check()
    except (ValueError,KeyError,OSError,json.JSONDecodeError,yaml.YAMLError) as exc:
        print('Release check failed:',exc,file=sys.stderr)
        raise SystemExit(1)
