import {spawn} from 'node:child_process';
import {readFileSync, writeFileSync, appendFileSync, mkdirSync, readdirSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(readFileSync(new URL('./qa-flow-matrix.json', import.meta.url), 'utf8'));

export function parseRustCounts(output) {
  const totals = {passed: 0, failed: 0, ignored: 0, summaries: 0};
  for (const match of output.matchAll(/test result: (?:ok|FAILED)\. (\d+) passed; (\d+) failed; (\d+) ignored;/g)) {
    totals.passed += Number(match[1]); totals.failed += Number(match[2]); totals.ignored += Number(match[3]); totals.summaries++;
  }
  return totals;
}

export function validateManifest(config, targetNames) {
  if (config.axes.length < 10) throw new Error('At least ten axes are required');
  const assigned = new Set();
  for (const axis of config.axes) for (const target of axis.targets) {
    if (assigned.has(target)) throw new Error(`Duplicate Rust target: ${target}`);
    assigned.add(target);
  }
  const absent = targetNames.filter(name => name !== 'integration_live' && !assigned.has(name));
  const unknown = [...assigned].filter(name => name !== '@lib' && !targetNames.includes(name));
  if (absent.length || unknown.length) throw new Error(`Update matrix: unassigned=${absent.join(',')}; unknown=${unknown.join(',')}`);
}

export function commandPassed(result, counts) {
  return result.exitCode === 0 && !result.error && !result.timedOut && (!counts || (counts.summaries > 0 && counts.passed > 0 && counts.failed === 0));
}

function execute(command, args, logFile, timeoutMs) {
  return new Promise(resolve => {
    let output = '', finished = false, timedOut = false;
    const startedAt = new Date().toISOString(), start = Date.now();
    writeFileSync(logFile, '');
    const child = spawn(command, args, {cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, CARGO_TERM_COLOR: 'never'}});
    const finish = (exitCode, error) => {
      if (finished) return; finished = true; clearTimeout(timer);
      writeFileSync(logFile, output);
      resolve({command: [command, ...args], startedAt, durationMs: Date.now() - start, exitCode, error, timedOut, output, log: logFile});
    };
    child.stdout.on('data', data => {output += data.toString(); appendFileSync(logFile, data);});
    child.stderr.on('data', data => {output += data.toString(); appendFileSync(logFile, data);});
    const timer = setTimeout(() => {
      timedOut = true;
      if (process.platform === 'win32' && child.pid) {
        const killer = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], {windowsHide: true, stdio: 'ignore'});
        killer.on('error', () => child.kill());
      } else child.kill('SIGKILL');
    }, timeoutMs);
    child.on('error', error => finish(null, error.message));
    child.on('close', code => finish(code));
  });
}

export function summaryMarkdown(report) {
  const lines = ['# Arcádia — sessão de QA por fluxos', '', `Sessão: ${report.startedAt}. Resultado dos gateways executados: **${report.status}**.`, '',
    '| Vertente | Gateway | Resultado | Evidência |', '|---|---|---|---|'];
  for (const axis of report.axes) lines.push(`| ${axis.title} | ${axis.gate} | ${axis.status} | ${axis.counts ? `${axis.counts.passed} testes Rust; ${axis.counts.ignored} ignorados` : axis.suiteCount ? `${axis.suiteCount} suítes JS` : axis.reason || 'fluxo nativo'}${axis.log ? `; ${path.basename(axis.log)}` : ''} |`);
  lines.push('', `Totais sem duplicar alvos: **${report.totals.rustPassed} testes Rust passaram**, ${report.totals.rustFailed} falharam, ${report.totals.rustIgnored} ignorados; **${report.totals.frontendSuites} suítes JS passaram**. Suítes JS e checks nativos não são somados como testes Rust.`, '',
    '## Limites da evidência', '',
    '- Os gateways locais usam SQLite/fixtures/transportes de teste e adaptadores reais do código. Não comprovam login em contas pessoais.',
    '- O catálogo de modelos atual suporta OpenAI; dez vertentes não significam dez provedores.',
    '- Sucesso, renovação e revogação de contas Google/IA permanecem BLOCKED até conexão pelo aplicativo. Não foram lidos segredos nem alteradas conexões pessoais.',
    '- Testes Rust ignorados por desempenho/opt-in permanecem identificados nos logs. Use --system, --native e --live-public para as verificações adicionais.',
    '- Frontend aqui significa suítes de comportamento/contratos existentes; QA visual/nativo tem gateway separado. FPS, instalador e CI remota não são homologados por esta sessão.', '',
    'Relatório detalhado: results.json; cada gateway executado tem log próprio.');
  return lines.join('\n') + '\n';
}

export async function main(args = process.argv.slice(2)) {
  const known = new Set(['--list', '--system', '--native', '--live-public']);
  for (const arg of args) if (!known.has(arg) && !arg.startsWith('--out=')) throw new Error(`Unknown option: ${arg}`);
  validateManifest(manifest, readdirSync(path.join(root, 'src-tauri/tests')).filter(file => file.endsWith('.rs')).map(file => file.slice(0, -3)));
  if (args.includes('--list')) {console.log(JSON.stringify(manifest.axes, null, 2)); return;}
  const outArg = args.find(arg => arg.startsWith('--out='));
  const out = path.resolve(root, outArg ? outArg.slice(6) : `review/flow-matrix/${new Date().toISOString().replaceAll(':', '-')}`);
  mkdirSync(out, {recursive: true});
  const report = {schemaVersion: 1, startedAt: new Date().toISOString(), profile: 'isolated QA fixtures', axes: [], totals: {rustPassed: 0, rustFailed: 0, rustIgnored: 0, frontendSuites: 0}};
  const checkpoint = () => {writeFileSync(path.join(out, 'results.json'), JSON.stringify(report, null, 2) + '\n');};
  const cargoBase = ['test', '--manifest-path', 'src-tauri/Cargo.toml', '--no-default-features', '--locked'];
  async function run(axis, command, commandArgs, kind, timeoutMs = 900000) {
    console.log(`RUN ${axis.id}: ${axis.title}`);
    const execution = await execute(command, commandArgs, path.join(out, `${axis.id}.log`), timeoutMs);
    const counts = kind === 'rust' ? parseRustCounts(execution.output) : undefined;
    const suiteMatch = kind === 'frontend' ? execution.output.match(/(\d+)\/(\d+) current suites passed/) : null;
    const validFrontend = kind !== 'frontend' || (suiteMatch && Number(suiteMatch[1]) > 0 && suiteMatch[1] === suiteMatch[2]);
    const status = commandPassed(execution, counts) && validFrontend ? 'PASS' : 'FAIL';
    const {output, ...details} = execution;
    const entry = {...axis, ...details, status, counts, suiteCount: suiteMatch ? Number(suiteMatch[1]) : undefined};
    if (status === 'FAIL') entry.failureTail = output.slice(-5000);
    report.axes.push(entry);
    if (counts) {report.totals.rustPassed += counts.passed; report.totals.rustFailed += counts.failed; report.totals.rustIgnored += counts.ignored;}
    if (suiteMatch) report.totals.frontendSuites += Number(suiteMatch[1]);
    checkpoint(); console.log(`${status} ${axis.id}${counts ? ` (${counts.passed} passed, ${counts.failed} failed, ${counts.ignored} ignored)` : ''}`);
  }
  for (const axis of manifest.axes) {
    if (axis.kind === 'frontend') await run(axis, process.execPath, ['scripts/test-current.mjs'], 'frontend');
    else {
      const selected = axis.targets.flatMap(target => target === '@lib' ? ['--lib'] : ['--test', target]);
      const skips = manifest.systemSkips.flatMap(test => ['--skip', test]);
      await run(axis, 'cargo', [...cargoBase, ...selected, '--', '--test-threads=1', ...skips], 'rust');
    }
  }
  const optional = [
    {id:'windows', title:'Recursos do Windows', gate:'Credential Manager, reabertura, junction/hardlink e ACL.', flag:'--system', command:process.execPath, args:['scripts/test-system.mjs'], kind:'system'},
    {id:'native', title:'Interface nativa e reinício', gate:'UI → IPC → SQLite → arquivos; isolamento A/B, execução e reabertura.', flag:'--native', command:'python', args:['scripts/run-project-loop-qa.py'], kind:'native'},
    {id:'live-public', title:'Endpoints públicos reais', gate:'GitHub público e rejeição de token sintético Google; sem contas.', flag:'--live-public', command:'cargo', args:[...cargoBase,'--test','integration_live','--','--ignored','--nocapture','--test-threads=1'], kind:'rust'}
  ];
  for (const axis of optional) {
    if (args.includes(axis.flag)) {
      if (axis.kind === 'system') {
        // Each system test is excluded above and appears exactly once here.
        await run(axis, axis.command, axis.args, 'system');
        const entry = report.axes.at(-1);
        let systemResults = [];
        try {systemResults = JSON.parse(readFileSync(path.join(root,'review/current-tests/system.json'),'utf8'));} catch {entry.status = 'FAIL';}
        if (entry.status === 'PASS' && systemResults.length === manifest.systemSkips.length && systemResults.every(result => result.status === 0 && parseRustCounts(result.output).passed === 1)) {
          entry.counts = {passed:systemResults.length,failed:0,ignored:0}; report.totals.rustPassed += systemResults.length;
        } else {entry.status = 'FAIL'; entry.reason = 'Windows runner did not confirm all five tests';}
        checkpoint();
      } else await run(axis, axis.command, axis.args, axis.kind, 300000);
    } else report.axes.push({id:axis.id,title:axis.title,gate:axis.gate,status:'SKIP',reason:`Opt-in ${axis.flag} não solicitado`});
  }
  report.axes.push({id:'real-accounts',title:'Contas Google/IA reais',gate:'Login bem-sucedido, renovação e revogação pelo aplicativo.',status:'BLOCKED',reason:'Requer conta conectada e fluxo interativo; não comprovado por fixtures'});
  report.completedAt = new Date().toISOString();
  report.status = report.axes.some(axis => axis.status === 'FAIL') ? 'FAIL' : 'PASS';
  report.coverageComplete = report.axes.every(axis => axis.status === 'PASS');
  checkpoint(); writeFileSync(path.join(out,'report.md'), summaryMarkdown(report));
  console.log(`Report: ${path.join(out,'report.md')}`);
  process.exitCode = report.status === 'PASS' ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => {console.error(error); process.exitCode = 1;});
}
