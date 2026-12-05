// zoomSalon.js — DÖRT SABİT ZOOM SALONUNUN ŞİFRESİ (5 Ara 2026; Ahmet Kılıç: "girerken en sonunda şifre istiyor").
// Takvimde salon yalnız "ZOOM SALON ID: 937 3761 2425" yazılı; ondan üretilen bağlantıda ?pwd= yoktu, Zoom şifre ekranı açıyordu.
// Değerler Zoom'un kendi join_url'sinden (WhatsApp'ta dolaşan linklerdekiyle aynı). Salonun şifresi Zoom'da DEĞİŞİRSE burası da güncellenir
// (oneteamai-automation: cloudflare/app/functions/_zoom-salon.js ile AYNI tutulur).
export const SALON_PWD = {
  "93737612425": "LmSUqTPtskGD3Mubi4N7urseJYIyfo.1",
  "93145468091": "Q0qpEajF7anR0Ynkbp6aq0H3EgaSXr.1",
  "92620161444": "9jKiXZq5GVZKioCeqbEVQEf9k53dT6.1",
  "98120168867": "0SupPtBFZvh1XX0IG9o8RKQSABa6XO.1"
};

/** Toplantı kimliği → katılım adresi; bilinen salonsa şifreli. */
export const zoomJoin = (id) => {
  const k = String(id || '').replace(/\D/g, '');
  return 'https://zoom.us/j/' + k + (SALON_PWD[k] ? '?pwd=' + SALON_PWD[k] : '');
};

/** Hazır Zoom adresine (şifresizse) bilinen salonun şifresini ekler; başka adrese dokunmaz. */
export const zoomSifrele = (url) => {
  try {
    const u = new URL(url);
    if (!/(^|\.)zoom\.us$/i.test(u.hostname) || u.searchParams.has('pwd')) return url;
    const m = /\/(?:j|w|wc\/join|s)\/(\d{7,12})/.exec(u.pathname);
    if (!m || !SALON_PWD[m[1]]) return url;
    u.searchParams.set('pwd', SALON_PWD[m[1]]);
    return u.toString();
  } catch (_) { return url; }
};
