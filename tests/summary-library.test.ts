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
