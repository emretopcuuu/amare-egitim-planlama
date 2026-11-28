// scripts/test-sso-onboarding-kapali.mjs — sso-onboarding ucu ANAHTAR VERMEZ (28 Kas 2026, hesap ele geçirme açığı).
// Çalıştır: node scripts/test-sso-onboarding-kapali.mjs
import fs from 'node:fs';
import uc from '../netlify/functions/sso-onboarding.mjs';
let kirik = 0;
const ol = (ad, ok) => { if (!ok) kirik++; console.log(`  ${ok ? '✓' : '✗'} ${ad}`); };
let ag = 0; globalThis.fetch = async () => { ag++; return new Response('[]'); };
for (const id of ['727614', '2210978', 'abc', '']) {
  const r = await uc(new Request('https://egitimtakvimi.oneteamglobal.ai/.netlify/functions/sso-onboarding?amare_id=' + id));
  const g = await r.text();
  ol(`amare_id=${id || '(boş)'} → 410, yanıtta token/e-posta yok`, r.status === 410 && !/token|email|@|uid/i.test(g));
}
ol('hiçbir dış istek atılmaz (veritabanına/Firebase\'e gidilmez)', ag === 0);
const kod = fs.readFileSync(new URL('../netlify/functions/sso-onboarding.mjs', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
ol('kodda createCustomToken / firebase-admin yok', !/createCustomToken|firebase-admin/.test(kod));
const op = await uc(new Request('https://x/', { method: 'OPTIONS' }));
ol('OPTIONS 204', op.status === 204);
if (kirik) { console.log(`\n${kirik} kırık`); process.exit(1); } else console.log('\ntamam');
