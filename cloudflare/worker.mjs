import {EmailMessage} from 'cloudflare:email';
import {appointment, recover, purge} from './appointments.mjs';

const sender = 'randevu@dtaycan.com.tr';
const base64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));

async function send(env, f, created = Date.now()) {
  const to = env.DT_RECIPIENT;
  const date = new Date(created).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'});
  const message = [
    'dtaycan.com.tr — Sizi Arayalım', '',
    'Ad Soyad: '+f.ad, 'Telefon: '+f.telefon, 'Konu: '+f.konu,
    'Zaman: '+f.zaman, 'Not: '+f.not, 'Dil: '+(f.dil || 'tr'), 'Tarih: '+date
  ].join('\r\n');
  const raw = [
    'From: dtaycan.com.tr <'+sender+'>', 'To: <'+to+'>',
    'Subject: Randevu talebi', 'Date: '+new Date().toUTCString(),
    'Message-ID: <'+crypto.randomUUID()+'@dtaycan.com.tr>',
    'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64','',base64(message).match(/.{1,76}/g).join('\r\n'),''
  ].join('\r\n');
  await env.MAIL_DTAYCAN.send(new EmailMessage(sender,to,raw));
}

export async function maintain(env, deliver=send) {
  const db = env.DT_REQUESTS;
  await purge(db);
  // Only retry explicit delivery failures, never an uncertain handoff.
  const {results} = await db.prepare(
    "SELECT id FROM dt_requests WHERE state='pending' AND created<? ORDER BY created LIMIT 5"
  ).bind(Date.now()-60000).all();
  for (const {id} of results) {
    const row = await db.prepare(
      "UPDATE dt_requests SET state='sending' WHERE id=? AND state='pending' RETURNING id,payload,created"
    ).bind(id).first();
    if (!row) continue;
    try {
      await deliver(env,await recover(row,env.DT_KEY),row.created);
    } catch {
      await db.prepare("UPDATE dt_requests SET state='pending' WHERE id=?").bind(id).run();
      console.error('Appointment delivery failed');
      continue;
    }
    await db.prepare("UPDATE dt_requests SET state='sent',payload=NULL WHERE id=?").bind(id).run();
  }
  const overdue = await db.prepare(
    "SELECT count(*) AS n FROM dt_requests WHERE state!='sent' AND created<?"
  ).bind(Date.now()-3600000).first();
  if (overdue.n) console.error('Unresolved appointment notifications',overdue.n);
}

export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    if (url.hostname !== 'dtaycan.com.tr' || !['/form/randevu','/form/randevu/'].includes(url.pathname)) {
      return new Response(null,{status:404});
    }
    return appointment(request,env,f=>send(env,f));
  },
  async scheduled(event,env) { await maintain(env); }
};
