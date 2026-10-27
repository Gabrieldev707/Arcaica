/** Render-only comparison stages. No Core/controller state is stored here. */
export const visualStage = (() => {
  const stage = new URLSearchParams(location.search).get('visual-stage');
  return stage && ['graybox','agent','room'].includes(stage) ? stage : 'integrated';
})();
export const assetPaths = {
  agent:'/assets/arcadia/decor-agent.glb',
  room:'/assets/arcadia/alpha-consolidation-command.glb',
  vessel:'/assets/arcadia/nucleus-vessel.glb',
  campus:'/assets/arcadia/nucleus-campus.glb',
  habitat:'/assets/arcadia/vessel-habitat.glb',
};
/** Source metres. Agent enlargement is deliberate for legibility, not architectural 1:1. */
export const assetScale = {agent:3.18,command:1,vessel:.46,campus:.72};
/** Render anchors only; agent/room identity and presence remain in Core. */
export const commandAgentPositions:[number,number,number][]=[[.20,.45,2.35],[1.72,.45,1.6]];
