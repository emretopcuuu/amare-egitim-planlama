// Afişte ham Zoom linki / uzun salon ID yerine kısa, paylaşılabilir adres gösterilir.
//  - Eğitimler (Zoom)                    → zoom.oneteamglobal.ai
//  - Sunumlar (Girişimcilik Semineri)    → sunum.oneteamglobal.ai
//  - Paneller (Sağlıklı Yaşam Paneli)    → panel.oneteamglobal.ai
// Başlık kuralları uygulamadaki SUNUM_DESEN / PANEL_DESEN ile aynıdır.
export const ZOOM_ADRES = 'zoom.oneteamglobal.ai';
export const SUNUM_ADRES = 'sunum.oneteamglobal.ai';
export const PANEL_ADRES = 'panel.oneteamglobal.ai';

const katla = (s) => String(s || '')
  .toLocaleLowerCase('tr-TR')
  .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
  .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
  .replace(/\s+/g, ' ').trim();

const SUNUM_DESEN = [/girisimcilik semineri/];
const PANEL_DESEN = [/saglik\w*( yasam| profesyonel\w*)? paneli/];

export function sunumBasligiMi(baslik) {
  const b = katla(baslik);
  return !!b && SUNUM_DESEN.some((r) => r.test(b));
}

export function panelBasligiMi(baslik) {
  const b = katla(baslik);
  return !!b && PANEL_DESEN.some((r) => r.test(b));
}

export function zoomLinkiMi(yer) {
  return /https?:\/\//i.test(String(yer || '')) || /zoom/i.test(String(yer || ''));
}

export function zoomAdresi(baslik) {
  if (panelBasligiMi(baslik)) return PANEL_ADRES;
  return sunumBasligiMi(baslik) ? SUNUM_ADRES : ZOOM_ADRES;
}

export function afisZoomMetni(yer, baslik) {
  return zoomLinkiMi(yer) ? zoomAdresi(baslik) : String(yer || '').trim();
}
