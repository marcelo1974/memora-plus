import {type SavedSummary, type SummaryLibrary, validateSavedSummary} from './summaryLibrary';

export async function syncSummaryLibrary(userId: string, library: SummaryLibrary, cloud: {
  currentUserId(): string | null;
  loadUserSummaries(uid: string): Promise<SavedSummary[]>;
  syncSummaries(uid: string, items: SavedSummary[]): Promise<void>;
}, guard: () => Promise<void>): Promise<number> {
  await guard();
  const local = await library.list();
  const remote = (await cloud.loadUserSummaries(userId)).map(validateSavedSummary);
  await guard();
  const union = new Map(local.map(item => [item.id, item]));
  for (const item of remote) {
    const previous = union.get(item.id);
    if (previous && JSON.stringify(previous) !== JSON.stringify(item)) throw new Error('Conflito entre resumos com o mesmo identificador. Nenhum resumo foi sobrescrito.');
    union.set(item.id, item);
  }
  if (union.size > 1000) throw new Error('Sincronização limitada a 1.000 resumos nesta versão.');
  await cloud.syncSummaries(userId, [...union.values()]);
  await guard();
  await library.importBackup(JSON.stringify({format: 'MEMORA_SUMMARIES_V1', summaries: [...union.values()]}), {uid: userId, currentUid: cloud.currentUserId});
  await guard();
  return (await library.list()).length;
}
