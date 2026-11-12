"""Run the two-phase native Project QA in a fresh, isolated database. No user projects are changed."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import urllib.request
import uuid

repo = Path(__file__).resolve().parents[1]
run_dir = repo / 'review' / 'project-loop' / 'runs' / uuid.uuid4().hex[:12]
fixture = run_dir / ('project-connection-fixture-' + uuid.uuid4().hex[:8])
binary = repo / 'src-tauri' / 'target' / 'debug' / 'arcadia-audit-qa.exe'
if not binary.exists() or not (repo / 'dist' / 'index.html').exists():
    raise SystemExit('Build the normal frontend and the audit-qa native host first; see README.md.')
(fixture / '.arcadia').mkdir(parents=True)
(fixture / '.arcadia' / 'project.json').write_text(json.dumps({
    'schema': 'arcadia.project.v1', 'id': 'loop-' + uuid.uuid4().hex[:8],
    'name': 'Project loop QA ' + uuid.uuid4().hex[:8], 'room': 'WORKSHOP', 'commands': {}
}), encoding='utf-8')
(fixture / 'knowledge.txt').write_text('astralconnectionprobe shared Project evidence', encoding='utf-8')
(fixture / '.env').write_text('EXCLUDED_QA_SENTINEL=not-a-real-secret', encoding='utf-8')
env = dict(os.environ, ARCADIA_QA_DATA_DIR=str(run_dir / 'data'),
           ARCADIA_PROJECT_QA_REPO=str(fixture), ARCADIA_QA_CDP='http://127.0.0.1:9366',
           WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9366 --remote-debugging-address=127.0.0.1',
           WEBVIEW2_USER_DATA_FOLDER=str(run_dir / 'webview'))

def ready(url, process):
    for _ in range(160):
        if process.poll() is not None:
            raise RuntimeError('Owned QA process exited before readiness')
        try:
            with urllib.request.urlopen(url, timeout=1):
                return
        except Exception:
            time.sleep(.25)
    raise RuntimeError('QA readiness timed out: ' + url)

if "--live-public" in sys.argv:
    env["ARCADIA_QA_LIVE_PUBLIC"]="1"

app = None
with (run_dir / 'preview.log').open('w', encoding='utf-8') as server_log, (run_dir / 'app.log').open('w', encoding='utf-8') as app_log:
    server = subprocess.Popen(['node', 'node_modules/vite/bin/vite.js', 'preview', '--outDir', 'dist',
                               '--host', '127.0.0.1', '--port', '1420', '--strictPort'],
                              cwd=repo, stdout=server_log, stderr=subprocess.STDOUT, creationflags=0x08000000)
    try:
        ready('http://127.0.0.1:1420', server)
        for phase in ['connect', 'reopen']:
            app = subprocess.Popen([str(binary)], cwd=repo, env=env, stdout=app_log,
                                   stderr=subprocess.STDOUT, creationflags=0x08000000)
            ready('http://127.0.0.1:9366/json/version', app)
            result = subprocess.run(['node', 'scripts/qa-project-loop.mjs', *(['--reopen'] if phase == 'reopen' else [])], cwd=repo, env=env)
            print('PHASE', phase, 'EXIT', result.returncode, flush=True)
            try:
                print('APP_EXIT', app.wait(timeout=10), flush=True)
            except subprocess.TimeoutExpired:
                app.terminate()
                app.wait()
                raise RuntimeError('QA window did not close normally')
            if result.returncode:
                raise SystemExit(result.returncode)
            time.sleep(1)
        print('QA evidence:', repo / 'review' / 'project-loop' / 'native.json', flush=True)
    finally:
        if app and app.poll() is None:
            app.terminate()
            app.wait()
        server.terminate()
        server.wait()
