import { zoomJoin, zoomSifrele } from './zoomSalon';
// Eğitim kartı aksiyonları: takvime ekle, WhatsApp paylaş, deep link kopyala
// ICS (RFC 5545) standartı tüm takvim uygulamalarınca desteklenir.

const parseTarih = (t) => {
  if (!t) return null;
  const parts = String(t).split('.').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const [d, m, y] = parts;
  const dt = new Date(y, m - 1, d);
  return isNaN(dt.getTime()) ? null : dt;
};

// Tarih + saat → Date objesi
// NaN/Invalid Date durumlarını koru — toISOString'in RangeError atmasını engelle
const egitimZamani = (egitim) => {
  const d = parseTarih(egitim?.tarih);
  if (!d) return null;

  // Saat parse — geçersizse 0 al
  const saatStr = (egitim?.saat || '0:0').toString();
  const [saatRaw = 0, dkRaw = 0] = saatStr.split(':').map(n => parseInt(n, 10));
  const saat = Number.isFinite(saatRaw) ? saatRaw : 0;
  const dk = Number.isFinite(dkRaw) ? dkRaw : 0;

  const baslangic = new Date(d);
  baslangic.setHours(saat, dk, 0, 0);
  if (isNaN(baslangic.getTime())) return null;

  let bitis;
  if (egitim?.bitisSaati) {
    const [bSaatRaw, bDkRaw] = String(egitim.bitisSaati).split(':').map(n => parseInt(n, 10));
    const bSaat = Number.isFinite(bSaatRaw) ? bSaatRaw : saat + 1;
    const bDk = Number.isFinite(bDkRaw) ? bDkRaw : dk;
    bitis = new Date(d);
    bitis.setHours(bSaat, bDk, 0, 0);
    if (isNaN(bitis.getTime())) bitis = new Date(baslangic.getTime() + 60 * 60000);
  } else {
    bitis = new Date(baslangic.getTime() + 60 * 60000); // 1 saat default
  }
  if (isNaN(bitis.getTime())) return null;

  return { baslangic, bitis };
};

// ICS için tarih formatı: YYYYMMDDTHHmmssZ (UTC)
const icsDate = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}00Z`;
};

const escapeIcs = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

// Zoom URL'i yer'den çıkart
export const extractZoomUrl = (yer) => {
  if (!yer) return null;
  const httpsMatch = yer.match(/https?:\/\/\S+/);
  if (httpsMatch) return zoomSifrele(httpsMatch[0]);
  const idMatch = yer.match(/(\d[\d\s]{6,})/);
  if (idMatch) return zoomJoin(idMatch[1].replace(/\s/g, ''));
  return null;
};

// Fiziki etkinlik konumu: mekan adı + açık adres (yoksa yer). Online ise zoom URL.
const konumStr = (egitim) => {
  const zoomUrl = extractZoomUrl(egitim.yer);
  if (zoomUrl) return zoomUrl;
  return [egitim.mekanAdi, egitim.acikAdres].filter(Boolean).join(', ') || egitim.yer || '';
};

// Program akışı + tür + sunucular → açıklama/body için satır dizisi (boşsa [])
const programDetay = (egitim) => {
  const lines = [];
  if (egitim.etkinlikTuru) lines.push(egitim.etkinlikTuru);
  const prog = (Array.isArray(egitim.programAkisi) ? egitim.programAkisi : [])
    .filter(p => p && (p.baslik || p.baslangic))
    .map(p => {
      const saat = [p.baslangic, p.bitis].filter(Boolean).join('–');
      return (saat ? saat + ' ' : '') + (p.baslik || '');
    })
    .filter(s => s.trim());
  if (prog.length) lines.push('Program:', ...prog);
  if (egitim.sunucular) lines.push(`Sunucular: ${egitim.sunucular}`);
  return lines;
};

// ICS dosyası oluştur (Apple Calendar, Outlook, Thunderbird, vs)
export const generateICS = (egitim) => {
  const zaman = egitimZamani(egitim);
  if (!zaman) return null;

  const zoomUrl = extractZoomUrl(egitim.yer);
  const konum = konumStr(egitim);
  const aciklama = [
    egitim.egitmen ? `Eğitmen: ${egitim.egitmen}` : '',
    egitim.kategori ? `Kategori: ${egitim.kategori}` : '',
    ...programDetay(egitim),
    zoomUrl ? `\n${zoomUrl}` : '',
    egitim.aciklama || '',
  ].filter(Boolean).join('\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Amare Global//One Team Egitim//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${egitim.id || 'egitim'}-${zaman.baslangic.getTime()}@oneteamglobal.ai`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(zaman.baslangic)}`,
    `DTEND:${icsDate(zaman.bitis)}`,
    `SUMMARY:${escapeIcs(egitim.egitim)}`,
    `DESCRIPTION:${escapeIcs(aciklama)}`,
    konum ? `LOCATION:${escapeIcs(konum)}` : '',
    zoomUrl ? `URL:${zoomUrl}` : '',
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs(egitim.egitim)} 15 dakika sonra başlıyor`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');

  return lines;
};

// ICS dosyasını indirme tetikle
export const downloadICS = (egitim) => {
  const ics = generateICS(egitim);
  if (!ics) return false;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeName = String(egitim.egitim || 'egitim')
    .replace(/[^a-zA-Z0-9ğüşıöçĞÜŞİÖÇ]+/g, '_')
    .slice(0, 50);
  a.download = `${safeName}_${egitim.tarih || ''}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
};

// Google Calendar URL — tek tıkla ekle
export const googleCalendarUrl = (egitim) => {
  const zaman = egitimZamani(egitim);
  if (!zaman) return null;
  const fmt = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
  };
  const zoomUrl = extractZoomUrl(egitim.yer);
  const details = [
    egitim.egitmen ? `Eğitmen: ${egitim.egitmen}` : '',
    egitim.kategori ? `Kategori: ${egitim.kategori}` : '',
    ...programDetay(egitim),
    zoomUrl ? zoomUrl : '',
    egitim.aciklama || '',
  ].filter(Boolean).join('\n');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: egitim.egitim || 'Eğitim',
    dates: `${fmt(zaman.baslangic)}/${fmt(zaman.bitis)}`,
    details,
    location: konumStr(egitim),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

// Outlook web add — Microsoft 365 + Outlook.com
export const outlookCalendarUrl = (egitim) => {
  const zaman = egitimZamani(egitim);
  if (!zaman) return null;
  // Defensive: toISOString throw etmesin
  let startdt, enddt;
  try {
    startdt = zaman.baslangic.toISOString();
    enddt = zaman.bitis.toISOString();
  } catch {
    return null;
  }
  const zoomUrl = extractZoomUrl(egitim.yer);
  const body = [
    egitim.egitmen ? `Eğitmen: ${egitim.egitmen}` : '',
    egitim.kategori ? `Kategori: ${egitim.kategori}` : '',
    ...programDetay(egitim),
    zoomUrl ? zoomUrl : '',
  ].filter(Boolean).join('\n');
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: egitim.egitim || 'Eğitim',
    startdt,
    enddt,
    body,
    location: konumStr(egitim),
  });
  return `https://outlook.office.com/calendar/0/deeplink/compose?${params.toString()}`;
};

// WhatsApp paylaş — eğitim bilgisi + zoom linki
// Detay linki BAŞTA — WhatsApp ilk URL'i preview olarak gösterir
// (mesajda 2 link varsa sadece birini önizler). Zoom altta zaten /e/ sayfasında da var.
export const whatsappShareUrl = (egitim, baseUrl) => {
  const zoomUrl = extractZoomUrl(egitim.yer);
  const dl = deepLink(egitim, baseUrl);
  const fizikiKonum = !zoomUrl ? [egitim.mekanAdi, egitim.acikAdres].filter(Boolean).join(', ') : '';
  const prog = !zoomUrl ? programDetay(egitim) : [];
  const lines = [
    `${dl}\n`, // ← İLK URL: bizim sayfamız, WhatsApp bunu önizler (zengin OG)
    `📅 *${egitim.egitim || 'Eğitim'}*`,
    `🗓️ ${egitim.tarih || ''} ${egitim.gun || ''}`,
    egitim.saat ? `⏰ ${egitim.saat}${egitim.bitisSaati ? ` - ${egitim.bitisSaati}` : ''}` : '',
    egitim.egitmen ? `🎤 ${egitim.egitmen}` : '',
    fizikiKonum ? `📍 ${fizikiKonum}` : '',
    prog.length ? `\n${prog.join('\n')}` : '',
    zoomUrl ? `\n📡 Zoom toplantı: ${zoomUrl}` : '',
  ].filter(Boolean).join('\n');
  return `https://wa.me/?text=${encodeURIComponent(lines)}`;
};

// Deep link — paylaşılabilir URL (/e/:id formatı SEO + OG önizleme için)
export const deepLink = (egitim, baseUrl) => {
  const origin = baseUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${origin}/e/${encodeURIComponent(egitim.id || '')}`;
};

// Linki kopyala
export const copyDeepLink = async (egitim) => {
  const dl = deepLink(egitim);
  try {
    await navigator.clipboard.writeText(dl);
    return true;
  } catch {
    // Fallback for older browsers
    const ta = document.createElement('textarea');
    ta.value = dl;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch {}
    document.body.removeChild(ta);
    return true;
  }
};
