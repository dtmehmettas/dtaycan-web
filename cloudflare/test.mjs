import {choices} from './choices.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {appointment,recover,purge} from './appointments.mjs';

const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
const db = {
  prepare(query) {
    const s = sql.prepare(query);
    return {bind:(...args)=>({first:()=>s.get(...args),run:()=>s.run(...args)})};
  },
  batch(statements) { for(const s of statements) s.run(); }
};
const env = {DT_REQUESTS:db,DT_KEY:btoa('x'.repeat(32))};
const url = 'https://dtaycan.com.tr/form/randevu';
const sample = {ad:'Synthetic',konu:choices.tr.konu[0],zaman:choices.tr.zaman[0],telefon:'+۹۰۵۵۵۱۲۳۴۵۶۷',kvkk:'on',not:'private-note'};
let counter = 0;
function req(overrides={}, ip=String(++counter)) {
  return new Request(url,{method:'POST',headers:{'cf-connecting-ip':ip},
    body:new URLSearchParams({...sample,...overrides})});
}
test('invalid input cannot send',async()=>{
  const never = ()=>assert.fail();
  for (const fields of [{kvkk:''},{ad:''},{telefon:'abcd'},{site:'bot'},{konu:'invalid'},{dil:'xx'},{zaman:'invalid'},{not:'x'.repeat(1001)}])
    assert.equal((await appointment(req(fields),env,never)).status,422);
  assert.equal((await appointment(new Request(url),env,never)).status,405);
  const foreign=req();
  foreign.headers.set('origin','https://example.org');
  assert.equal((await appointment(foreign,env,never)).status,403);
  assert.equal((await appointment(req({not:'x'.repeat(65537)}),env,never)).status,413);
  assert.equal((await appointment(req(),{},never)).status,503);
});
test('failure, encrypted recovery, retry, deduplication and cleanup',async()=>{
  const failed=await appointment(req(),env,()=>{throw Error('private-note')});
  assert.equal(failed.status,503);
  assert.equal(failed.headers.get('cache-control'),'no-store, private');
  const row=sql.prepare('SELECT * FROM dt_requests').get();
  assert.equal(row.state,'pending');
  assert.ok(!JSON.stringify(row).includes(sample.not));
  assert.equal((await recover(row,env.DT_KEY)).telefon,'+905551234567');
  await assert.rejects(recover(row,btoa('y'.repeat(32))));
  let sent=0;
  const deliver=()=>sent++;
  const results=await Promise.all([appointment(req(),env,deliver),appointment(req(),env,deliver)]);
  assert.equal(sent,1);
  assert.ok(results.some(r=>r.ok));
  assert.equal(sql.prepare('SELECT payload FROM dt_requests').get().payload,null);
  assert.ok((await appointment(req({},'repeat'),env,deliver)).ok);
  assert.equal(sent,1);
  assert.equal((await appointment(req({},'repeat'),env,deliver)).status,429);
  await purge(db,Date.now()+700000);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM dt_requests').get().n,0);
});
if(process.env.DT_FIXTURE) test('actual Worker adapter with simulated Cloudflare mail',async()=>{
  const original=readFileSync(process.env.DT_FIXTURE,'utf8');
  const mock=original.replace('import { EmailMessage } from "cloudflare:email";',
    'class EmailMessage {constructor(from,to,raw){this.raw=raw}}');
  const worker=(await import('data:text/javascript;base64,'+Buffer.from(mock).toString('base64'))).default;
  let calls=0;
  const binding={send(msg){
    const body=Buffer.from(msg.raw.split('\r\n\r\n')[1],'base64').toString();
    assert.ok(body.includes(sample.not) && !body.includes('IP '));
    calls++;
  }};
  const logs=[];
  const old=console.log;
  try {
    console.log=(...args)=>logs.push(args);
    const response=await worker.fetch(req(),{...env,MAIL_DTAYCAN:binding});
    assert.equal(response.status,200);
    assert.equal(calls,1);
    assert.equal(logs.length,0);
    assert.equal((await worker.fetch(new Request('https://lsdenttek.com.tr/form/iletisim'),{})).status,405);
  } finally {console.log=old}
});

test('accept real selections for each language',async()=>{
  for (const [dil,menu] of Object.entries(choices)) {
    const input = {dil,konu:menu.konu[1],zaman:menu.zaman?.[1] ?? ''};
    const res = await appointment(req(input),env,async()=>{});
    assert.equal(res.status,200,dil);
  }
});
