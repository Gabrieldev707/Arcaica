"""Create a new review ZIP and validate its manifest without extraction."""
import sys
sys.dont_write_bytecode = True
import pathlib,json,zipfile,hashlib
root=pathlib.Path(__file__).resolve().parents[1]
record=json.loads((root/'entregas/ultimo-pacote-alpha-final.json').read_text(encoding='utf-8-sig'))
folder=pathlib.Path(record['folder']).resolve()
archive=pathlib.Path(record['zipSuggested']).resolve()
assert folder.parent==root/'entregas' and folder.name.startswith('Arcadia-Alpha-Final-')
assert archive.parent==folder.parent and archive.name==folder.name+'.zip'
manifest=json.loads((folder/'MANIFESTO_SHA256.json').read_text(encoding='utf-8'))
with zipfile.ZipFile(archive,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=5,allowZip64=True) as z:
    for path in sorted(folder.rglob('*')):
        if path.is_file():
            assert not path.is_symlink()
            z.write(path,path.relative_to(folder).as_posix())
with zipfile.ZipFile(archive,'r') as z:
    assert z.testzip() is None
    assert len(z.namelist())==len(manifest['files'])+1
    for entry in manifest['files']:
        assert hashlib.sha256(z.read(entry['path'])).hexdigest()==entry['sha256'],entry['path']
digest=hashlib.sha256()
with archive.open('rb') as stream:
    while block:=stream.read(1024*1024):digest.update(block)
result={'passed':True,'zip':str(archive),'zipBytes':archive.stat().st_size,'zipSha256':digest.hexdigest(),'manifestFilesVerified':len(manifest['files']),'archiveEntries':len(manifest['files'])+1,'scope':'New ZIP CRC and SHA256 of every original packaged file. No extraction or old archive overwrite.'}
(root/'entregas/validacao-zip-alpha-final.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
record.update(zip=str(archive),zipCreated=True,zipBytes=result['zipBytes'],zipSha256=result['zipSha256'])
(root/'entregas/ultimo-pacote-alpha-final.json').write_text(json.dumps(record,indent=2),encoding='utf-8')
print(json.dumps(result,indent=2))
