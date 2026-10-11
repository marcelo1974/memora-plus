import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {IndexedDbStorage} from '../src/services/indexedDbStorage';
import {SummaryLibrary, validateSavedSummary, type SavedSummary} from '../src/services/summaryLibrary';
const sample: SavedSummary = {id:'test-summary', createdAt:'2026-10-11T12:00:00.000Z', source:'frações.pdf', pages:[3], content:{title:'Frações', summary:'Representam partes de um todo.', keyPoints:['Numerador e denominador.'], excerpts:[]}};
test('summary commits persist across adapter instances; owner metadata and study data remain intact', async () => {
  const storage = new IndexedDbStorage();
  await storage.putMetadata('cloud_account_owner_v1', 'owner');
  const library = new SummaryLibrary(storage); await library.save([sample]);
  const reopened = new SummaryLibrary(new IndexedDbStorage());
  assert.deepEqual(await reopened.list(), [sample]);
  assert.equal(await storage.getMetadata('cloud_account_owner_v1'), 'owner');
  await library.remove(sample.id); assert.deepEqual(await reopened.list(), []);
});
test('summary backup import validates before writing, merges without replacing and is idempotent', async () => {
  const library = new SummaryLibrary(new IndexedDbStorage());
  await library.save([sample]); const backup = await library.exportBackup();
  assert.equal(await library.importBackup(backup), 0);
  const other = {...sample, id:'other-summary'};
  assert.equal(await library.importBackup(JSON.stringify({format:'MEMORA_SUMMARIES_V1', summaries:[sample,other]})), 1);
  await assert.rejects(library.importBackup(JSON.stringify({format:'MEMORA_SUMMARIES_V1', summaries:[{...sample,id:'new-summary'}, {...other, content:null}]})));
  assert.equal((await library.list()).length, 2);
  await library.remove(sample.id); await library.remove(other.id);
});
test('summary validation rejects unsafe keys and invalid content while retaining literal text', () => {
  assert.throws(() => validateSavedSummary({...sample,id:'../owner'}));
  assert.throws(() => validateSavedSummary({...sample,pages:[0]}));
  assert.throws(() => validateSavedSummary({...sample,createdAt:'invalid'}));
  const literal = {...sample,content:{...sample.content,summary:'<script>test</script>'}};
  assert.equal(validateSavedSummary(literal).content.summary, literal.content.summary);
});
test('concurrent summary imports do not overwrite existing records', async () => {
  const library = new SummaryLibrary(new IndexedDbStorage());
  const backup = JSON.stringify({format:'MEMORA_SUMMARIES_V1', summaries:[sample]});
  const counts = await Promise.all([library.importBackup(backup),library.importBackup(backup)]);
  assert.equal(counts.reduce((a,b)=>a+b,0),1);
  assert.equal((await library.list()).length,1); await library.remove(sample.id);
});

test('summary sync unions devices, is repeatable and blocks conflicts before cloud writes', async () => {
  const {syncSummaryLibrary} = await import('../src/services/summarySync');
  const storage = new IndexedDbStorage(); const library = new SummaryLibrary(storage);
  await storage.putMetadata('cloud_account_owner_v1', 'owner');
  await library.save([sample]);
  let remote = [{...sample, id:'remote-summary'}]; let writes = 0;
  const cloud = {currentUserId: () => 'owner', loadUserSummaries: async () => remote,
    syncSummaries: async (_uid: string, items: SavedSummary[]) => {writes++; remote = items;}};
  const guard = async () => {};
  assert.equal(await syncSummaryLibrary('owner', library, cloud, guard),2);
  assert.equal(await syncSummaryLibrary('owner', library, cloud, guard),2);
  assert.equal(writes,2);
  remote = [{...sample, content:{...sample.content,title:'Conflicting title'}}];
  await assert.rejects(syncSummaryLibrary('owner',library,cloud,guard), /Conflito/);
  assert.equal(writes,2); assert.equal((await library.list()).length,2);
  await library.remove(sample.id); await library.remove('remote-summary');
});
test('summary sync fails closed on cloud failure or changed account without importing', async () => {
  const {syncSummaryLibrary} = await import('../src/services/summarySync');
  const storage = new IndexedDbStorage(); const library = new SummaryLibrary(storage);
  await storage.putMetadata('cloud_account_owner_v1','owner');
  const cloud = {currentUserId: () => 'other', loadUserSummaries: async () => [sample], syncSummaries: async () => {}};
  await assert.rejects(syncSummaryLibrary('owner', library, cloud, async () => {}));
  assert.equal((await library.list()).length,0);
  await assert.rejects(syncSummaryLibrary('owner', library, {...cloud,loadUserSummaries:async () => {throw new Error('permission-denied');}}, async () => {}), /permission-denied/);
  assert.equal((await library.list()).length,0);
});
