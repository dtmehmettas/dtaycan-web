import {choices} from './choices.mjs';
// Only the dtaycan handler uses these bindings. Keep shared Worker routing intact.
function reply(status, ok = false) {
  const headers = {'Cache-Control':'no-store, private'};
  if (status === 429) headers['Retry-After'] = '20';
  if (status === 405) headers.Allow = 'POST';
  return Response.json({ok, mail:ok}, {status, headers});
}

function fields(form) {
  const result = {};
  for (const [key, limit] of Object.entries({ad:80, telefon:24, konu:80, zaman:80, not:500, dil:2, kvkk:8, site:0})) {
    const values = form.getAll(key);
    const value = values[0] ?? '';
    if (values.length > 1 || typeof value !== 'string' || value.length > limit) return;
    result[key] = value.trim().replace(/[\r\n]+/g,' ');
    if (/\p{Cc}/u.test(result[key])) return;
  }
  if (!result.ad || result.kvkk !== 'on') return;
  const language = result.dil || 'tr';
  if (!Object.hasOwn(choices, language)) return;
  const menu = choices[language];
  if (!menu.konu.includes(result.konu) || !(menu.zaman ?? ['']).includes(result.zaman)) return;
  result.telefon = result.telefon.replace(/[٠-٩۰-۹]/g, n => String(n.charCodeAt(0) & 15));
  if (!/^\+?[0-9 ().-]+$/.test(result.telefon) ||
      !/^\d{10,15}$/.test(result.telefon.replace(/\D/g,''))) return;
  return result;
}

const utf8 = new TextEncoder();
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));

async function keys(secret) {
  const raw = decode(secret);
  if (raw.length !== 32) throw Error('key');
  const master = await crypto.subtle.importKey('raw',raw,'HKDF',false,['deriveKey']);
  const derive = (label,algorithm,usage) => crypto.subtle.deriveKey({
    name:'HKDF',hash:'SHA-256',salt:utf8.encode('dtaycan-v1'),info:utf8.encode(label)
  },master,algorithm,false,usage);
  const hash = await derive('index',{name:'HMAC',hash:'SHA-256'},['sign']);
  return {
    aes:await derive('payload',{name:'AES-GCM',length:256},['encrypt','decrypt']),
    token:async text => encode(await crypto.subtle.sign('HMAC',hash,utf8.encode(text)))
  };
}

export async function recover(row,secret) {
  const [iv,cipher] = row.payload.split('.');
  const bytes = await crypto.subtle.decrypt({
    name:'AES-GCM',iv:decode(iv),additionalData:utf8.encode(row.id)
  },(await keys(secret)).aes,decode(cipher));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function purge(db, now = Date.now()) {
  await db.batch([
    db.prepare("DELETE FROM dt_requests WHERE created < ? OR (state='sent' AND created < ?)").bind(now-7*86400000,now-600000),
    db.prepare('DELETE FROM dt_limits WHERE expires <= ?').bind(now)
  ]);
}

export async function appointment(request,env,deliver) {
  if (request.method !== 'POST') return reply(405);
  const origin = request.headers.get('origin');
  if (origin && !['https://dtaycan.com.tr','https://www.dtaycan.com.tr'].includes(origin)) return reply(403);
  if (Number(request.headers.get('content-length')) > 65536) return reply(413);
  let data;
  try {
    const reader = request.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      if ((size += value.length) > 65536) { await reader.cancel(); return reply(413); }
      chunks.push(value);
    }
    data = fields(await new Response(new Blob(chunks),{headers:{
      'Content-Type':request.headers.get('content-type') || ''
    }}).formData());
  } catch { return reply(400); }
  if (!data) return reply(422);

  const db = env.DT_REQUESTS;
  try {
    const {aes,token} = await keys(env.DT_KEY);
    const now = Date.now();
    const plain = JSON.stringify(data);
    const id = await token('request:'+plain);
    const ip = request.headers.get('cf-connecting-ip');
    const limit = await token(ip ? 'ip:'+ip : 'phone:'+data.telefon.replace(/\D/g,''));
    const allowed = await db.prepare(
      'INSERT INTO dt_limits VALUES (?,?) ON CONFLICT(token) DO UPDATE SET expires=excluded.expires WHERE expires<=? RETURNING token'
    ).bind(limit,now+20000,now).first();
    if (!allowed) return reply(429);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8.encode(id)},aes,utf8.encode(plain));
    const saved = await db.prepare(`
      INSERT INTO dt_requests VALUES (?,?,'sending',?)
      ON CONFLICT(id) DO UPDATE SET created=excluded.created,state='sending',payload=excluded.payload
      WHERE state='pending' OR (state='sent' AND created < ?) RETURNING id
    `).bind(id,now,encode(iv)+'.'+encode(cipher),now-600000).first();
    if (!saved) {
      const row = await db.prepare('SELECT state FROM dt_requests WHERE id=?').bind(id).first();
      return row?.state === 'sent' ? reply(200,true) : reply(409);
    }
    try {
      await deliver(data);
    } catch {
      await db.prepare("UPDATE dt_requests SET state='pending' WHERE id=?").bind(id).run();
      console.error('dtaycan: notification pending');
      return reply(503);
    }
    try {
      await db.prepare("UPDATE dt_requests SET state='sent',payload=NULL WHERE id=?").bind(id).run();
    } catch { console.error('dtaycan: reconcile sending'); }
    return reply(200,true);
  } catch {
    console.error('dtaycan: storage unavailable');
    return reply(503);
  }
}
