import {roomHealth, useProjectSources} from '../backend/projectHealth';

const LABEL = {ONLINE: 'vivo', OFFLINE: 'parado', UNKNOWN: 'sem verificação', MISSING: 'pasta sumiu'} as const;

/** One line on a room tag: the repository that lives in this room (.arcadia/project.json) and whether it is alive. */
export function RoomRepoHealth({template}: {template: string}) {
  const sources = useProjectSources();
  const top = roomHealth(sources, template);
  if (!top) return null;
  const others = sources.filter(s => s.roomKey === template).length - 1;
  return <small className="room-repo-health" data-health={top.healthStatus} title={top.healthDetail ?? undefined}>
    <i/>{top.manifest.name}{others > 0 ? ` +${others}` : ''} · {LABEL[top.healthStatus]}
  </small>;
}
