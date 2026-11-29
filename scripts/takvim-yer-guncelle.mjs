// scripts/takvim-yer-guncelle.mjs
// ─────────────────────────────────────────────────────────────────────────
// Takvimdeki BİR etkinliğin "yer" alanını (Zoom salon ID / bağlantı) güvenle günceller.
// Güvenlik: yalnız `yer` alanı değişir; tam 1 etkinlik eşleşmezse HİÇBİR ŞEY yazılmaz;
// önce eski değer yedeklenir (çıktıya basılır); varsayılan KURU koşudur.
//
//   node scripts/takvim-yer-guncelle.mjs --tarih 01.12.2026 --baslik "girisimcilik semineri" \
//        --yer "ZOOM SALON ID: 926 2016 1444"            # kuru koşu (yazmaz)
//   ... --uygula                                         # yazar
// Ortam: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
// ─────────────────────────────────────────────────────────────────────────
import admin from 'firebase-admin';

const arg = (ad) => { const i = process.argv.indexOf(`--${ad}`); return i > -1 ? process.argv[i + 1] : ''; };
const UYGULA = process.argv.includes('--uygula');
const tarih = (arg('tarih') || '').trim();
const baslik = (arg('baslik') || '').trim();
const yer = (arg('yer') || '').trim();

const katla = (s) => String(s || '').toLocaleLowerCase('tr-TR')
  .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
  .replace(/\s+/g, ' ').trim();

if (!/^\d{2}\.\d{2}\.\d{4}$/.test(tarih)) { console.error('HATA: --tarih GG.AA.YYYY olmalı'); process.exit(2); }
if (baslik.length < 4) { console.error('HATA: --baslik en az 4 harf'); process.exit(2); }
// Yalnız Zoom salon ID biçimi ya da zoom.us bağlantısı yazılabilir.
if (!/^ZOOM SALON ID: \d{3} \d{4} \d{4}$/.test(yer) && !/^https:\/\/([a-z0-9-]+\.)?zoom\.us\/j\/\d{9,11}(\?pwd=[A-Za-z0-9._-]+)?$/.test(yer)) {
  console.error('HATA: --yer "ZOOM SALON ID: 926 2016 1444" ya da https://zoom.us/j/<id> biçiminde olmalı'); process.exit(2);
}
for (const k of ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY']) {
  if (!process.env[k]) { console.error(`HATA: ${k} tanımlı değil`); process.exit(2); }
}

admin.initializeApp({
  credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  }),
});
const db = admin.firestore();

const snap = await db.collection('takvim').where('tarih', '==', tarih).get();
const adaylar = snap.docs.filter((d) => katla(d.data().egitim).includes(katla(baslik)));
console.log(`${tarih} tarihinde ${snap.size} etkinlik, başlığa uyan: ${adaylar.length}`);
for (const d of adaylar) {
  const e = d.data();
  console.log(`  - ${d.id} | ${e.egitim} | ${e.saat || ''} | eski yer: ${JSON.stringify(e.yer)}`);
}
if (adaylar.length !== 1) {
  console.error('DURDU: tam 1 etkinlik eşleşmedi, hiçbir şey yazılmadı.');
  process.exit(adaylar.length === 0 ? 3 : 4);
}
const doc = adaylar[0];
const eski = doc.data().yer ?? null;
console.log(`YEDEK (eski yer): ${JSON.stringify(eski)}`);
console.log(`YENİ yer: ${JSON.stringify(yer)}`);
if (!UYGULA) { console.log('KURU KOŞU: yazılmadı. Yazmak için --uygula.'); process.exit(0); }
await doc.ref.update({ yer });
const son = (await doc.ref.get()).data().yer;
console.log(`YAZILDI. Doğrulama okuması: ${JSON.stringify(son)}`);
if (son !== yer) { console.error('HATA: yazma sonrası değer tutmuyor'); process.exit(5); }
