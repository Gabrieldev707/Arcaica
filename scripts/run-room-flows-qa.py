from pathlib import Path
import os,json,shutil,subprocess,time,urllib.request,uuid,socket
repo=Path(__file__).resolve().parents[1];work=repo/'review/room-flows'
run=repo/'review/room-flows'/uuid.uuid4().hex[:10];fixtures=run/'projects';run.mkdir(parents=True)
for slug in ['pesquisa-aurora','oficina-farol']:shutil.copytree(repo/'examples/room-flow-demo'/slug,fixtures/slug)
p=fixtures/'oficina-farol/.arcadia/project.json';m=json.loads(p.read_text(encoding='utf-8'));m['capabilities']['mcp']['env']={'ARCADIA_DEMO_LOG':str(fixtures/'oficina-farol/events.jsonl')};p.write_text(json.dumps(m,ensure_ascii=False,indent=2),encoding='utf-8')
env=dict(os.environ,ARCADIA_QA_DATA_DIR=str(run/'data'),ARCADIA_ROOM_FLOW_OUT=str(run),ARCADIA_ROOM_FLOW_FIXTURES=str(fixtures),WEBVIEW2_USER_DATA_FOLDER=str(run/'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9366 --remote-debugging-address=127.0.0.1')
with socket.socket()as s:s.bind(('127.0.0.1',9366))
with (run/'app.log').open('w',encoding='utf-8')as log:
 for phase in ['initial','reopen']:
  app=subprocess.Popen([str(repo/'src-tauri/target/debug/arcadia-audit-qa.exe')],cwd=repo,env=env,stdout=log,stderr=subprocess.STDOUT,creationflags=0x08000000)
  try:
   for i in range(200):
    if app.poll()is not None:raise RuntimeError('Owned QA host stopped')
    try:
     with urllib.request.urlopen('http://127.0.0.1:9366/json/version',timeout=1):break
    except Exception:time.sleep(.2)
   else:raise RuntimeError('QA host timed out')
   result=subprocess.run(['node','scripts/qa-room-flows.mjs',*(['--reopen']if phase=='reopen'else[])],cwd=repo,env=env)
   try:app.wait(timeout=15)
   except subprocess.TimeoutExpired:raise RuntimeError('QA host did not close')
   if result.returncode:raise SystemExit(result.returncode)
  finally:
   if app.poll()is None:app.terminate();app.wait()
  time.sleep(1)
(work/'latest-room-flow-run.txt').write_text(str(run),encoding='utf-8');print('EVIDENCE',run,flush=True)
