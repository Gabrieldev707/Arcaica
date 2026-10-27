"""Local review delivery. Preserve all intermediate evidence; never overwrite an archive."""
import hashlib
import json
import re
import struct
import urllib.parse
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

workspace = Path(__file__).resolve().parent.parent
root = workspace / 'review/final-alpha-polish'
target = workspace / 'entregas/Arcadia-Final-Alpha-Polish-2026-10-05-Review-v1.zip'
status = 'VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW'
assert root.is_relative_to(workspace) and target.is_relative_to(workspace / 'entregas')
assert not target.exists(), 'Archive already exists; preserve it and choose a new version.'
capture = json.loads((root / 'human-review/capture.json').read_text(encoding='utf-8'))
assert not capture.get('failure') and not capture['errors'] and not capture['externalRequests']
assert len(capture['clips']) == 7
screens = {s['file']: s for s in capture['screenshots']}
assert len(screens) == 47
for item in screens.values():
    data = (root / 'human-review' / item['file']).read_bytes()
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    assert struct.unpack('>II', data[16:24]) == (1920, 1080)
for name in ['REPORT', 'QA', 'PERFORMANCE', 'REVIEW_STATUS', 'README']:
    assert (root / f'{name}.md').read_text(encoding='utf-8').startswith(status)
html = (root / 'comparison.html').read_text(encoding='utf-8')
links = set(re.findall(r'(?:src|href)="([^"]+)"', html))
for link in links:
    if urllib.parse.urlsplit(link).scheme or link.startswith('#'):
        continue
    resolved = (root / urllib.parse.unquote(link.split('#')[0])).resolve()
    assert resolved.is_relative_to(root) and resolved.is_file(), link
with urllib.request.urlopen('http://127.0.0.1:1420/review/final-alpha-polish/comparison.html') as response:
    assert response.status == 200 and status.encode() in response.read()
functional = json.loads((root / 'regressions/final-run/functional-suite.json').read_text(encoding='utf-8'))
assert len(functional['results']) == 7 and all(s['passed'] for s in functional['results'])
preservation = json.loads((root / 'regressions/preservation.json').read_text(encoding='utf-8'))
assert not preservation['missing'] and not preservation['protectedChanges']
media = json.loads((root / 'human-review/media-qa.json').read_text(encoding='utf-8'))
assert media['technicalCoverage'] and len(media['media']) == 7
stages_path = root / 'stage-status.json'
stages = json.loads(stages_path.read_text(encoding='utf-8'))
stages.append({'name': 'review-package-validation', 'status': 'EXECUTED', 'exitCode': 0,
               'finishedAt': datetime.now(timezone.utc).isoformat(),
               'note': '47 unique PNGs, seven continuous videos, local review HTTP 200, all relative HTML links, protected hashes. Visual acceptance remains human.'})
stages_path.write_text(json.dumps(stages, indent=2), encoding='utf-8')
manifest_path = root / 'PACKAGE_MANIFEST.json'
files = sorted(p for p in root.rglob('*') if p.is_file() and p != manifest_path)
def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(4 * 1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()
manifest = {'visualStatus': status, 'scope': 'Entire local review folder; old attempts and raw evidence retained.',
            'files': [{'file': p.relative_to(root).as_posix(), 'bytes': p.stat().st_size,
                       'sha256': digest(p)} for p in files]}
manifest_path.write_text(json.dumps(manifest, indent=2), encoding='utf-8')
files.append(manifest_path)
print(json.dumps({'validation': 'executed', 'files': len(files), 'bytes': sum(p.stat().st_size for p in files)}), flush=True)
with zipfile.ZipFile(target, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=3, allowZip64=True) as archive:
    for p in files:
        archive.write(p, 'final-alpha-polish/' + p.relative_to(root).as_posix())
with zipfile.ZipFile(target) as archive:
    assert len(archive.namelist()) == len(files)
    assert archive.testzip() is None
    for item in manifest['files']:
        assert hashlib.sha256(archive.read('final-alpha-polish/' + item['file'])).hexdigest() == item['sha256']
sha = digest(target)
target.with_suffix('.zip.sha256').write_text(f'{sha}  {target.name}\n', encoding='utf-8')
result = {'visualStatus': status, 'archive': str(target), 'files': len(files),
          'bytes': target.stat().st_size, 'sha256': sha, 'crcAndContentsVerified': True,
          'screenshots': 47, 'videos': 7, 'htmlLinksChecked': len(links), 'driveUpload': 'NOT_EXECUTED'}
target.with_suffix('.package-qa.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
print(json.dumps(result), flush=True)
