import urllib.request,base64,pathlib,hashlib,json
root=pathlib.Path('review/character-life-memory-command-2026-10-11/memory/browser-counter-source');root.mkdir(parents=True,exist_ok=True)
version='154.0.8037.98'
files=['third_party/blink/renderer/core/inspector/inspector_memory_agent.cc','third_party/blink/renderer/bindings/core/v8/js_based_event_listener.cc']
entries=[]
for path in files:
    url=f'https://chromium.googlesource.com/chromium/src/+/refs/tags/{version}/{path}?format=TEXT'
    data=base64.b64decode(urllib.request.urlopen(url,timeout=20).read())
    name=path.rsplit('/',1)[1];(root/name).write_bytes(data)
    entries.append({'url':url,'file':name,'sha256':hashlib.sha256(data).hexdigest()})
(root/'sources.json').write_text(json.dumps({'installedChromeProductVersion':version,'scope':'Exact Chromium release tag; public BSD licensed source, license comments preserved','entries':entries},indent=2),encoding='utf8')
print(json.dumps(entries))
