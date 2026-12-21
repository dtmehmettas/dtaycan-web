import {Miniflare} from 'miniflare';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
const read = file => readFileSync('cloudflare/'+file,'utf8');
const worker = read('appointments.mjs').replace("import {choices} from './choices.mjs';",read('choices.mjs').replace('export const','const'));
const mf = new Miniflare({
  modules:true,compatibilityDate:'2025-12-01',
  d1Databases:['DT_REQUESTS'],bindings:{DT_KEY:randomBytes(32).toString('base64')},
  script:worker.replaceAll('export async function','async function')+
    read('worker.mjs').replace(/^import .*$/gm,'')
      .replace('export default {','const adapter = {')+`
    export default {fetch(request,env) {
      if (request.headers.has('simulate-error')) return adapter.fetch(request,env);
      return appointment(request,env,async()=>{})
    },scheduled(event,env) {return maintain(env, async()=>{})}}
  `
});
try {
  const db = await mf.getD1Database('DT_REQUESTS');
  for(const statement of read('schema.sql').split(';').filter(s=>s.trim())) await db.prepare(statement).run();
  const submit = (headers={})=>mf.dispatchFetch('https://dtaycan.com.tr/form/randevu',{method:'POST',headers,body:new URLSearchParams({ad:'Test',telefon:'05551234567',konu:'Genel muayene',zaman:'Fark etmez',kvkk:'on'})});
  assert.equal((await submit({'simulate-error':'1'})).status,503);
  const row=()=>db.prepare('SELECT state,payload FROM dt_requests').first();
  assert.equal((await row()).state,'pending');
  assert.ok(!(await row()).payload.includes('Test'));
  assert.equal((await submit()).status,429);
  await db.prepare('UPDATE dt_requests SET created=created-120000').run();
  const runtime=await mf.getWorker();
  await runtime.scheduled();
  assert.deepEqual(await row(),{state:'sent',payload:null});
  await db.prepare('UPDATE dt_limits SET expires=0').run();
  assert.equal((await submit()).status,200);
  assert.deepEqual(await row(),{state:'sent',payload:null});
  console.log('Local workerd + D1 passed');
} finally {await mf.dispose()}
