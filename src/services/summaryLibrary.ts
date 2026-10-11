import { indexedDbStorage, INDEXED_DB_CONFIG, type IndexedDbStorage } from './indexedDbStorage';

export interface SummaryContent { title: string; summary: string; keyPoints: string[]; excerpts: string[] }
export interface SummaryResult { source: string; pages: number[]; content: SummaryContent }
export interface SavedSummary extends SummaryResult { id: string; createdAt: string }
const PREFIX = 'study_summary_v1:';
export function validateSavedSummary(value: unknown): SavedSummary {
  const v = value as SavedSummary;
  const text = (s: unknown, max: number) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
  if (!v || !text(v.id, 100) || !/^[a-zA-Z0-9_-]+$/.test(v.id) || !text(v.source, 500) || !text(v.createdAt, 40) || !Number.isFinite(Date.parse(v.createdAt)) ||
    !Array.isArray(v.pages) || v.pages.length < 1 || v.pages.length > 10 || v.pages.some(n => !Number.isInteger(n) || n < 1 || n > 500) ||
    !v.content || !text(v.content.title, 200) || !text(v.content.summary, 8000) || !Array.isArray(v.content.keyPoints) || v.content.keyPoints.length < 1 || v.content.keyPoints.length > 10 || v.content.keyPoints.some(s => !text(s, 800)) ||
    !Array.isArray(v.content.excerpts) || v.content.excerpts.length > 3 || v.content.excerpts.some(s => !text(s, 250))) throw new Error('Resumo inválido. Nenhum dado foi importado.');
  return { id: v.id, createdAt: v.createdAt, source: v.source, pages: [...v.pages], content: { title: v.content.title, summary: v.content.summary, keyPoints: [...v.content.keyPoints], excerpts: [...v.content.excerpts] } };
}
export class SummaryLibrary {
  constructor(private storage: IndexedDbStorage = indexedDbStorage) {}
  async list(): Promise<SavedSummary[]> {
    const rows = await this.storage.getAll<{key: string; value: unknown}>(INDEXED_DB_CONFIG.STORES.METADATA);
    return rows.filter(row => row.key.startsWith(PREFIX)).map(row => validateSavedSummary(row.value)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async save(items: SavedSummary[]): Promise<void> {
    const valid = items.map(validateSavedSummary);
    await this.storage.batchPut(INDEXED_DB_CONFIG.STORES.METADATA, valid.map(value => ({key: PREFIX + value.id, value})));
  }
  async remove(id: string): Promise<void> {
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id)) throw new Error('Resumo inválido.');
    await this.storage.delete(INDEXED_DB_CONFIG.STORES.METADATA, PREFIX + id);
  }
  async exportBackup(): Promise<string> {
    return JSON.stringify({ format: 'MEMORA_SUMMARIES_V1', exportedAt: new Date().toISOString(), summaries: await this.list() }, null, 2);
  }
  async importBackup(text: string, account?: {uid: string; currentUid: () => string | null}): Promise<number> {
    if (text.length > 10 * 1024 * 1024) throw new Error('Backup de resumos maior que 10 MB.');
    const data = JSON.parse(text);
    if (data.format !== 'MEMORA_SUMMARIES_V1' || !Array.isArray(data.summaries) || data.summaries.length > 1000) throw new Error('Selecione um backup da biblioteca de resumos.');
    const valid: SavedSummary[] = data.summaries.map(validateSavedSummary);
    if (new Set(valid.map(item => item.id)).size !== valid.length) throw new Error('Backup contém identificadores repetidos.');
    // Add missing IDs only: importing the same backup twice is harmless and preserves local edits.
    const db = await this.storage.getDb();
    return new Promise<number>((resolve, reject) => {
      const tx = db.transaction(INDEXED_DB_CONFIG.STORES.METADATA, 'readwrite');
      const store = tx.objectStore(INDEXED_DB_CONFIG.STORES.METADATA); let added = 0;
      tx.oncomplete = () => resolve(added);
      tx.onabort = () => reject(tx.error ?? new Error('Importação não foi concluída.'));
      tx.onerror = () => { /* Abort handles the rejection after rollback. */ };
      const insert = () => valid.forEach(value => {const key = PREFIX + value.id; const request = store.get(key); request.onsuccess = () => {if (!request.result) {store.add({key, value}); added++;}};});
      if (account) {
        const owner = store.get('cloud_account_owner_v1');
        owner.onsuccess = () => {
          if (owner.result?.value !== account.uid || account.currentUid() !== account.uid) { tx.abort(); return; }
          insert();
        };
      } else insert();
    });
  }
}
export const summaryLibrary = new SummaryLibrary();
