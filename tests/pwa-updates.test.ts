import test from 'node:test';
import assert from 'node:assert/strict';
import {PwaUpdates, canApplyPwaUpdate} from '../src/services/pwaUpdates';

async function withBrowser(run: (env: ReturnType<typeof mockBrowser>, updates: PwaUpdates) => Promise<void>) {
  const originals = new Map(['navigator','window','document'].map(key => [key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  const env = mockBrowser(); const updates = new PwaUpdates();
  for (const key of ['navigator','window','document'] as const) Object.defineProperty(globalThis,key,{value:env[key],configurable:true});
  try {await run(env, updates);} finally {
    updates.dispose();
    for (const [key,descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis,key,descriptor); else Reflect.deleteProperty(globalThis,key);
    }
  }
}
function mockBrowser() {
  const counts = {reloads:0,posts:0,checks:0};
  const sw = Object.assign(new EventTarget(),{controller:null as object | null});
  const worker = Object.assign(new EventTarget(),{postMessage:(message:unknown) => {
    assert.deepEqual(message,{type:'SKIP_WAITING'}); counts.posts++;
    queueMicrotask(() => sw.dispatchEvent(new Event('controllerchange')));
  }});
  const reg = Object.assign(new EventTarget(),{waiting:null as typeof worker | null,installing:null,
    update:async () => {counts.checks++;return reg;}});
  return {counts,sw,worker,reg,navigator:{serviceWorker:sw,onLine:true},
    window:Object.assign(new EventTarget(),{location:{reload:()=>{counts.reloads++;}}}),
    document:Object.assign(new EventTarget(),{visibilityState:'visible'})};
}

test('reload is restricted to home, away from unsaved material and active sync', () => {
  for (const view of ['quiz','simulado','revisao','banco','ia','configuracoes']) assert.equal(canApplyPwaUpdate(view),false);
  assert.equal(canApplyPwaUpdate('dashboard'),true);
});
test('first PWA installation is silent and never forces reload', async () => withBrowser(async (env,updates) => {
  let available=false; const off=updates.subscribe(value=>{available=value;});
  updates.monitor(env.reg as unknown as ServiceWorkerRegistration);
  env.sw.controller={}; env.sw.dispatchEvent(new Event('controllerchange'));
  assert.equal(available,false);assert.equal(env.counts.reloads,0);off();
}));
test('waiting worker requires explicit update and successful persistence flush', async () => withBrowser(async (env,updates) => {
  env.sw.controller={};env.reg.waiting=env.worker;
  updates.monitor(env.reg as unknown as ServiceWorkerRegistration);
  let available=false;updates.subscribe(value=>{available=value;});
  assert.equal(available,true);assert.equal(env.counts.posts,0);assert.equal(env.counts.reloads,0);
  await assert.rejects(updates.apply(async()=>{throw new Error('disk failure');}),/disk failure/);
  assert.equal(env.counts.posts,0);assert.equal(env.counts.reloads,0);
  let flushed=false;
  await updates.apply(async()=>{flushed=true;});
  assert.equal(flushed,true);assert.equal(env.counts.posts,1);assert.equal(env.counts.reloads,1);
}));
test('another tab activation announces but preserves this tab until explicit reload', async () => withBrowser(async (env,updates) => {
  env.sw.controller={};updates.monitor(env.reg as unknown as ServiceWorkerRegistration);
  env.sw.dispatchEvent(new Event('controllerchange'));
  assert.equal(env.counts.reloads,0);
  await updates.apply(async()=>{});
  assert.equal(env.counts.posts,0);assert.equal(env.counts.reloads,1);
}));
test('offline mode blocks activation; reconnect checks once and disposal stops listeners', async () => withBrowser(async (env,updates) => {
  env.navigator.onLine=false;env.sw.controller={};env.reg.waiting=env.worker;
  updates.monitor(env.reg as unknown as ServiceWorkerRegistration);
  assert.equal(env.counts.checks,0);
  await assert.rejects(updates.apply(async()=>{}),/internet/);
  assert.equal(env.counts.posts,0);assert.equal(env.counts.reloads,0);
  env.navigator.onLine=true;env.window.dispatchEvent(new Event('online'));
  env.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(env.counts.checks,1);
  updates.dispose();env.sw.dispatchEvent(new Event('controllerchange'));
  assert.equal(env.counts.reloads,0);
}));
