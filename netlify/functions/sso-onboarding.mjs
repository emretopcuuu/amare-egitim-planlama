// netlify/functions/sso-onboarding.mjs
// ─────────────────────────────────────────────────────────────────────────
// KAPATILDI (28 Kas 2026) — HESAP ELE GEÇİRME AÇIĞI.
//
// Eskiden: GET ?amare_id=X → "members'ta son 30 dk aktif kayıt var mı" bakıp
// o Amare ID'nin e-postasına Firebase custom token + e-posta dönüyordu.
// Sorun: onboarding sayfaları (oneteamglobal.ai / projepd101) `members`
// satırını herkese açık (anon) anahtarla KENDİSİ yazıyor ve Amare ID'yi
// adresten (`?amid=`) alıyor. Yani biri kurbanın Amare ID'siyle onboarding'i
// açıp hemen bu uca sorarak kurbanın takvim hesabına girebiliyor ve
// e-postasını öğrenebiliyordu. Kimlik kanıtı yok; bekçi "aktif kayıt" değil.
//
// Şimdi: uç hiçbir koşulda anahtar ya da kişisel veri vermez (410).
// Çağıran iki sayfa (deploy/index.html, cloudflare/pd101/index.html)
// başarısız yanıtta zaten takvimin normal girişine (/takvim ya da dönüş
// adresi) düşüyor; kişi e-posta koduyla girer.
//
// Tek tıkla giriş yeniden istenirse: kişinin E-POSTASINA giden tek
// kullanımlık bağlantı ya da onboarding oturumunun SUNUCUDA imzalanmış
// kanıtı şart. Amare ID tek başına kimlik değildir.
// ─────────────────────────────────────────────────────────────────────────

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  return new Response(
    JSON.stringify({
      error: 'Tek tıkla giriş kapatıldı. Takvime e-posta kodunla giriş yap.',
    }),
    {
      status: 410,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        ...CORS_HEADERS,
      },
    },
  );
};
