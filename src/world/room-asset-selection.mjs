const commandAssets = Object.freeze({
  integrated: '/assets/arcadia/completion-v3-command.glb',
  room: '/assets/arcadia/alpha-consolidation-command.glb',
});
const finishedAssets = Object.freeze({
  WORKSHOP: '/assets/arcadia/completion-v6-workshop.glb',
  ACADEMY: '/assets/arcadia/completion-v7-academy.glb',
});

export function selectCommandRoomAsset(worldTheme, template, visualStage) {
  if (worldTheme !== 'VESSEL' || template !== 'COMMAND') return null;
  return commandAssets[visualStage] ?? null;
}

export function selectFinishedRoomAsset(worldTheme, template, visualStage) {
  if (worldTheme !== 'VESSEL' || visualStage !== 'integrated') return null;
  return finishedAssets[template] ?? null;
}
