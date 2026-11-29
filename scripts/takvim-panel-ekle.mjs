// scripts/takvim-panel-ekle.mjs
// ─────────────────────────────────────────────────────────────────────────
// Sağlıklı Yaşam Paneli'ni her PAZARTESİ 21:00'e takvime ekler.
// Kurallar: ayın SON günü Pazartesi ise o hafta panel yok (ay kapanışı); --haric ile ek gün atlanır.
// Güvenlik: varsayılan KURU koşu; aynı tarihte panel zaten varsa atlanır (mükerrer yok);
// ekleme öncesi mevcut kayıttan şablon alınır (alan yapısı aynı kalsın); en çok 40 etkinlik.
//
//   node scripts/takvim-panel-ekle.mjs --bas 07.12.2026 --bit 28.02.2027 --yer "ZOOM SALON ID: 981 2016 8867"
//   ... --haric 28.12.2026,04.01.2027     # ek atlanacak tarihler (tatil vb.)
//   ... --uygula                          # yazar
// Ortam: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
// ─────────────────────────────────────────────────────────────────────────
import admin from 'firebase-admin';

const arg = (ad) => { const i = process.argv.indexOf(`--${ad}`); return i > -1 ? process.argv[i + 1] : ''; };
const UYGULA = process.argv.includes('--uygula');
const bas = (arg('bas') || '').trim();
const bit = (arg('bit') || '').trim();
const yer = (arg('yer') || '').trim();
const baslikArg = (arg('baslik') || 'SAĞLIKLI YAŞAM PANELİ').trim();
const haric = new Set((arg('haric') || '').split(',').map((s) => s.trim()).filter(Boolean));
const SAAT = '21:00';

const TR = /^\d{2}\.\d{2}\.\d{4}$/;
if (!TR.test(bas) || !TR.test(bit)) { console.error('HATA: --bas ve --bit GG.AA.YYYY olmalı'); process.exit(2); }
if (!/^ZOOM SALON ID: \d{3} \d{4} \d{4}$/.test(yer)) { console.error('HATA: --yer "ZOOM SALON ID: 981 2016 8867" biçiminde olmalı'); process.exit(2); }
for (const k of ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY']) {
  if (!process.env[k]) { console.error(`HATA: ${k} tanımlı değil`); process.exit(2); }
}

const parse = (s) => { const [d, m, y] = s.split('.').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fmt = (dt) => `${String(dt.getUTCDate()).padStart(2, '0')}.${String(dt.getUTCMonth() + 1).padStart(2, '0')}.${dt.getUTCFullYear()}`;
const katla = (s) => String(s || '').toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/\s+/g, ' ').trim();
const panelMi = (b) => /saglik\w*( yasam| profesyonel\w*)? paneli/.test(katla(b));

// Tarih listesi
const gunler = [], atlanan = [];
for (let d = parse(bas); d <= parse(bit); d = new Date(d.getTime() + 86400000)) {
  if (d.getUTCDay() !== 1) continue; // Pazartesi
  const yarin = new Date(d.getTime() + 86400000);
  const ayinSonu = yarin.getUTCMonth() !== d.getUTCMonth();
  if (ayinSonu) { atlanan.push(`${fmt(d)} (ayın son günü)`); continue; }
  if (haric.has(fmt(d))) { atlanan.push(`${fmt(d)} (--haric)`); continue; }
  gunler.push(fmt(d));
}
console.log(`Eklenecek aday Pazartesi: ${gunler.length} | atlanan: ${atlanan.length}`);
atlanan.forEach((a) => console.log(`  atlandı: ${a}`));
if (gunler.length === 0 || gunler.length > 40) { console.error('DURDU: tarih sayısı 1-40 arasında olmalı'); process.exit(3); }

admin.initializeApp({ credential: admin.credential.cert({
  projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }) });
const db = admin.firestore();

// Şablon: en yeni mevcut panel kaydı (alan yapısını korumak için)
const tum = (await db.collection('takvim').get()).docs.map((d) => ({ id: d.id, ...d.data() }));
const paneller = tum.filter((e) => panelMi(e.egitim));
const trh = (s) => { const [d, m, y] = String(s).split('.').map(Number); return (y || 0) * 10000 + (m || 0) * 100 + (d || 0); };
paneller.sort((a, b) => trh(b.tarih) - trh(a.tarih));
const sablon = paneller[0] || null;
console.log(sablon ? `Şablon: ${sablon.id} | ${sablon.tarih} | ${sablon.egitim}` : 'Şablon yok: varsayılan alanlar kullanılacak');
if (sablon) {
  const { id, ...ham } = sablon;
  console.log('Şablon alanları:', JSON.stringify(ham, (k, v) => (v && typeof v === 'object' && v._seconds !== undefined ? '[zaman]' : v)));
}

const var_ = new Set(paneller.map((e) => e.tarih));
const eklenecek = gunler.filter((g) => !var_.has(g));
gunler.filter((g) => var_.has(g)).forEach((g) => console.log(`  zaten var, atlandı: ${g}`));

// Şablondan YALNIZ sabit alanlar kopyalanır. O toplantıya ait olanlar (konuşmacı, afiş, katılım/Zoom
// istatistiği, slot, tıklama sayısı) ASLA kopyalanmaz.
const SABIT = ['biletLink', 'acikAdres', 'aciklama', 'mekanAdi', 'etkinlikTuru', 'programAkisi', 'kategori', 'sehir', 'katilimSayisi'];
const kayit = (tarih) => {
  const temel = {};
  if (sablon) for (const k of SABIT) if (sablon[k] !== undefined) temel[k] = sablon[k];
  const gun = Number(tarih.slice(0, 2));
  return {
    kategori: '', sehir: '', aciklama: '', ...temel,
    hafta: Math.ceil(gun / 7), gun: 'PAZARTESİ', tarih, saat: SAAT,
    bitisSaati: (sablon && sablon.bitisSaati) || '21:45', sure: (sablon && sablon.sure) || '45 dk',
    slot: `${tarih}_${SAAT}`, egitim: (sablon && sablon.egitim) || baslikArg,
    egitmen: '', sunucular: '', yer, kaynak: 'panel-tekrar', saatGirilmedi: false,
    eklemeTarihi: admin.firestore.FieldValue.serverTimestamp(),
  };
};
if (eklenecek[0]) console.log('ÖRNEK KAYIT (ilk):', JSON.stringify(kayit(eklenecek[0]), (k, v) => (v && v._methodName ? '[zaman]' : v)));
console.log(`\nEKLENECEK (${eklenecek.length}):`);
eklenecek.forEach((g) => console.log(`  + ${g} ${SAAT} | ${kayit(g).egitim} | ${yer}`));
if (!UYGULA) { console.log('\nKURU KOŞU: yazılmadı. Yazmak için --uygula.'); process.exit(0); }

for (const g of eklenecek) {
  const ref = await db.collection('takvim').add(kayit(g));
  const oku = (await ref.get()).data();
  if (oku.tarih !== g || oku.yer !== yer) { console.error(`HATA: ${g} doğrulanamadı`); process.exit(5); }
  console.log(`YAZILDI ${g} → ${ref.id}`);
}
console.log('Tamam.');
