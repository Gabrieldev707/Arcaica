import type {ProjectSourceDto} from './types';
import {ProjectExecutionPanel} from './ProjectExecutionPanel';
/** Compatibility entry point. All execution controls share the same Project-scoped implementation. */
export function ProjectCommandsPanel({source}:{source:ProjectSourceDto}){return <ProjectExecutionPanel key={source.projectId} projectId={source.projectId}/>;}
