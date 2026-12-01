// Takvim tarihi tek biçimde saklanır: "GG.AA.YYYY" (sıfırlı). Serbest yazılan tarih ("1.12.2026", "2.12.206", "01/12/26")
// Firestore'a girmeden önce düzeltilir; düzeltilemiyorsa null döner ve kayıt REDDEDİLİR.
// Sebep: 1 Aralık 2026'da "1.12.2026" ve "2.12.206" yazılı kayıtlar eğitimi uygulamada ve zoom sayfasında gizledi.
export function tarihNormalize(girdi) {
  const m = String(girdi == null ? '' : girdi).trim().match(/^(\d{1,2})[./\-](\d{1,2})[./\-](\d{2}|\d{4})$/);
  if (!m) return null;
  const g = Number(m[1]), a = Number(m[2]);
  let y = Number(m[3]);
  if (m[3].length === 2) y += 2000;
  if (y < 2020 || y > 2100) return null;
  const d = new Date(Date.UTC(y, a - 1, g));
  if (d.getUTCFullYear() !== y || d.getUTCMonth() !== a - 1 || d.getUTCDate() !== g) return null;
  return `${String(g).padStart(2, '0')}.${String(a).padStart(2, '0')}.${y}`;
}

/** Yazılacak kayıttaki tarih + slot alanını düzeltir. Bozuksa { hata } döner. */
export function kayitTarihiniDuzelt(veri) {
  if (!veri || veri.tarih === undefined) return { veri };
  const t = tarihNormalize(veri.tarih);
  if (!t) return { hata: `Geçersiz tarih: "${veri.tarih}". GG.AA.YYYY biçiminde yaz (örn. 01.12.2026).` };
  const cikti = { ...veri, tarih: t };
  if (typeof veri.slot === 'string' && veri.slot.startsWith(String(veri.tarih) + '_')) cikti.slot = t + veri.slot.slice(String(veri.tarih).length);
  return { veri: cikti };
}
