import test from 'node:test';
import assert from 'node:assert/strict';
import {FirestoreAiQuota,AiQuotaExceeded,AiQuotaUnavailable,createConfiguredAiQuota} from '../server/aiQuota';

type Doc = {name:string;fields:Record<string,{integerValue:string}>};
function fakeFirestore() {
  const documents = new Map<string,Doc>(); let revision=0, serial=0, commits=0;
  const transactions = new Map<string,{revision:number;documents:Map<string,Doc>}>();
  const fetcher = (async (url,options) => {
    assert.equal(new Headers(options?.headers).get('Authorization'),'Bearer token');
    assert.ok(String(url).includes('/databases/database-id/documents:'));
    const method=String(url).split(':').at(-1); const body=JSON.parse(String(options?.body));
    if (method==='beginTransaction') {
      const transaction=String(++serial);transactions.set(transaction,{revision,documents:structuredClone(documents)});
      return Response.json({transaction});
    }
    if (method==='rollback') {transactions.delete(body.transaction);return Response.json({});}
    const tx=transactions.get(body.transaction);assert.ok(tx);
    if (method==='batchGet') return Response.json(body.documents.map((name:string) => tx.documents.has(name)?{found:tx.documents.get(name)}:{missing:name}).reverse());
    assert.equal(method,'commit');
    if (tx.revision!==revision) return Response.json({error:{status:'ABORTED'}},{status:409});
    for (const write of body.writes) documents.set(write.update.name,write.update);
    revision++;commits++;transactions.delete(body.transaction);
    return Response.json({commitTime:'2026-11-28T18:00:00Z'});
  }) as typeof fetch;
  return {documents,fetcher,get commits(){return commits;}};
}
const create = (db:ReturnType<typeof fakeFirestore>) => new FirestoreAiQuota('project-id','database-id',async ()=>'token',db.fetcher);

test('quota survives new server instances and enforces per-user and global limits',async()=>{
  const db=fakeFirestore();
  for (let i=0;i<10;i++) await create(db).reserve('user-one',3600000);
  await assert.rejects(create(db).reserve('user-one',3600000),AiQuotaExceeded);
  for (let i=0;i<10;i++) await create(db).reserve('user-two',3600000);
  for (let i=0;i<10;i++) await create(db).reserve('user-three',3600000);
  await assert.rejects(create(db).reserve('user-four',3600000),AiQuotaExceeded);
  assert.equal(db.commits,30);assert.equal(db.documents.size,4);
  // Hour reset does not create unbounded hourly documents.
  await create(db).reserve('user-one',7200000);assert.equal(db.documents.size,4);
});
test('simultaneous server instances cannot both use the last global slot',async()=>{
  const db=fakeFirestore();for(let i=0;i<29;i++) await create(db).reserve('user-'+i,3600000);
  const results=await Promise.allSettled([create(db).reserve('last-a',3600000),create(db).reserve('last-b',3600000)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  const rejected=results.find(r=>r.status==='rejected');assert.ok(rejected?.status==='rejected' && rejected.reason instanceof AiQuotaExceeded);
  assert.equal(db.commits,30);
});
test('corrupt or future quota counters fail closed without resetting data',async()=>{
  const db=fakeFirestore();await create(db).reserve('u',7200000);
  await assert.rejects(create(db).reserve('u',3600000),AiQuotaUnavailable);
  const global=[...db.documents.values()].find(x=>x.name.endsWith('/global'))!;
  global.fields.count.integerValue='corrupt';
  await assert.rejects(create(db).reserve('u',7200000),AiQuotaUnavailable);assert.equal(db.commits,1);
});
test('ambiguous commit failure is not retried and does not expose credentials',async()=>{
  const db=fakeFirestore();let commitCalls=0;
  const fetcher=(async (url,options)=>{
    if(String(url).endsWith(':commit')) {commitCalls++;throw Error('SECRET_TOKEN_AND_PAYLOAD');}
    return db.fetcher(url,options);
  }) as typeof fetch;
  const store=new FirestoreAiQuota('project-id','database-id',async()=>'token',fetcher);
  await assert.rejects(store.reserve('u',3600000),{message:'AI_QUOTA_UNAVAILABLE'});
  assert.equal(commitCalls,1);
});
test('permission or malformed replies cannot fall back to memory',async()=>{
  for (const response of [()=>Response.json({error:{status:'PERMISSION_DENIED'}},{status:403}),()=>Response.json({})]) {
    const store=new FirestoreAiQuota('project-id','database-id',async()=>'token',(async()=>response()) as typeof fetch);
    await assert.rejects(store.reserve('u',3600000),AiQuotaUnavailable);
  }
});
test('configuration requires explicit activation and same-project server credentials',async()=>{
  assert.equal(createConfiguredAiQuota({},'project-id','database-id').mode,'memory');
  for(const env of [{AI_QUOTA_STORAGE:'typo'}, {AI_QUOTA_STORAGE:'firestore'}, {AI_QUOTA_STORAGE:'firestore',FIREBASE_SERVICE_ACCOUNT_JSON:JSON.stringify({type:'service_account',project_id:'wrong'})}]) {
    const config=createConfiguredAiQuota(env,'project-id','database-id');assert.equal(config.mode,'unavailable');
    await assert.rejects(config.store!.reserve('u',3600000),AiQuotaUnavailable);
  }
  const config=createConfiguredAiQuota({AI_QUOTA_STORAGE:'firestore',FIREBASE_SERVICE_ACCOUNT_JSON:JSON.stringify({type:'service_account',project_id:'project-id',client_email:'quota@project-id.iam.gserviceaccount.com',private_key:'-----BEGIN PRIVATE KEY-----\nplaceholder\n-----END PRIVATE KEY-----'})},'project-id','database-id');
  assert.equal(config.mode,'firestore');
});
