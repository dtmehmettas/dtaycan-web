import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

// The original Worker includes other tenants' configuration. Keep it outside Git.
const source = readFileSync(process.argv[2],'utf8').trimEnd()+'\n';
const signature = createHash('sha256').update(source).digest('hex');
if (signature !== '93263ef69d404ae8ee98b0a3240498cbfbf1d66de67515fc405ac4791fb1255f') throw Error('Worker changed. Review the new source before rebuilding.');
const choices = readFileSync(new URL('./choices.mjs',import.meta.url),'utf8');
const handler = readFileSync(new URL('./appointments.mjs',import.meta.url),'utf8')
  .replace("import {choices} from './choices.mjs';", choices.replace('export const','const'));
const hook = `
    if (alanAdi === "dtaycan.com.tr") {
      return appointment(request, env, async f => {
        const metin = s.govde(f, {tarih:trTarih(),ip:""}).replace(/\\nIP +: *\\n$/, "\\n");
        const ham = mime({gonderen:s.gonderen,gonderenAdi:s.gonderenAdi,alici:s.alici,
          konu:"Randevu talebi",metin,alanAdi});
        await env[s.baglama].send(new EmailMessage(s.gonderen,s.alici,ham));
      });
    }
`;
const output = source.replace('    // Düz HTML',hook+'    // Düz HTML')
  .replace('export default {','export default {\n  async scheduled(event,env) { await purge(env.DT_REQUESTS); },');
if (!output.includes(hook) || !output.includes('async scheduled')) throw Error('Missing integration point');
writeFileSync(process.argv[3],output+'\n'+handler.replaceAll('export async function','async function'),{flag:'wx',mode:0o600});
