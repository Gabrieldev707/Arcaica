import sys,json,hashlib,zipfile,pathlib
folder=pathlib.Path(sys.argv[1]); target=pathlib.Path(sys.argv[2])
if target.exists(): raise RuntimeError('Historical ZIP already exists; refuse overwrite')
manifest=json.loads((folder/'manifest.json').read_text(encoding='utf8'))
with zipfile.ZipFile(target,'x',allowZip64=True) as z:
    for path in sorted(folder.rglob('*')):
        if path.is_file():
            name=path.relative_to(folder).as_posix()
            compress=zipfile.ZIP_DEFLATED if path.suffix in ['.md','.json','.html','.ts','.tsx','.mjs','.py','.txt','.log'] else zipfile.ZIP_STORED
            z.write(path,name,compress_type=compress)
with zipfile.ZipFile(target) as z:
    bad=z.testzip()
    if bad: raise RuntimeError('ZIP CRC failure '+bad)
    expected={e['path']:e for e in manifest['files']}
    names=set(z.namelist())
    if names != set(expected)|{'manifest.json'}: raise RuntimeError('ZIP entry manifest count mismatch')
    for name,e in expected.items():
        h=hashlib.sha256()
        with z.open(name) as stream:
            while True:
                chunk=stream.read(1024*1024)
                if not chunk: break
                h.update(chunk)
        if h.hexdigest()!=e['sha256']: raise RuntimeError('ZIP SHA mismatch '+name)
h=hashlib.sha256()
with target.open('rb') as f:
    for chunk in iter(lambda:f.read(1024*1024),b''): h.update(chunk)
report={'passed':True,'entries':len(names),'files':len(expected),'zip':str(target),'bytes':target.stat().st_size,'sha256':h.hexdigest(),'crc':'ALL_ENTRIES_CHECKED','manifest':'ALL_FILES_HASH_MATCH'}
pathlib.Path(str(target)+'.verification.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print(json.dumps(report))
