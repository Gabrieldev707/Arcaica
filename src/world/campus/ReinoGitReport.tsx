import {useSyncExternalStore} from 'react';
import {Html} from '@react-three/drei';
import {actions} from '../../core/store';
import {githubReport, onGithubReport} from '../../support/githubBridge';
import type {GithubReport} from '../../support/githubBridge';
import {markWorldHit} from '../worldHit';
import './reino.css';

/** How long the Git Bot stays at the lot presenting a finished sync. */
export const GIT_REPORT_MS = 120_000;   // long enough to cross the Reino and present at the lot
export function useGithubReport() {return useSyncExternalStore(onGithubReport, githubReport);}
export const reportFresh = (r: GithubReport | null) => !!r && (r.status === 'SYNCING' || Date.now() - r.at < GIT_REPORT_MS);

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const KIND: Record<string, string> = {ISSUE: 'Issue', PULL_REQUEST: 'PR', COMMIT: 'Commit'};

/** Floating board over the Git Bot: what the last real GitHub sync brought to this project. Click → the project. */
export function ReinoGitReport({report}: {report: GithubReport}) {
  const total = report.items.length;
  return <Html position={[0, 2.35, 0]} center distanceFactor={9} zIndexRange={[20, 0]} occlude={false}>
    <button className="reino-git-report glass" data-status={report.status}
      onClick={() => {markWorldHit(); actions.navigate('projects', report.projectId);}}>
      <strong>{report.repo}</strong>
      {report.status === 'SYNCING' && <small>Sincronizando com o GitHub…</small>}
      {report.status === 'FAILED' && <small className="amber">Falhou: {report.error}</small>}
      {report.status === 'DONE' && <>
        <span className="reino-git-counts">
          <i>{plural(report.counts.ISSUE, 'issue')}</i><i>{plural(report.counts.PULL_REQUEST, 'PR')}</i><i>{plural(report.counts.COMMIT, 'commit')}</i>
        </span>
        {total === 0 ? <small>Nada novo desde a última sincronização.</small> :
          <ul>{report.items.slice(0, 4).map(item =>
            <li key={item.externalId}><b>{KIND[item.kind]}</b>{item.kind === 'COMMIT' ? '' : ` #${item.number}`} {item.title}</li>)}
            {total > 4 && <li className="more">+{total - 4} no painel do projeto</li>}
          </ul>}
      </>}
    </button>
  </Html>;
}
