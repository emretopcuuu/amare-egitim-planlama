// Afişte ham Zoom linki / uzun salon ID yerine kısa, paylaşılabilir adres gösterilir.
// "Yer" alanında Zoom linki ya da "ZOOM SALON ID …" varsa → zoom.oneteamglobal.ai
export const ZOOM_ADRES = 'zoom.oneteamglobal.ai';

export function zoomLinkiMi(yer) {
  const s = String(yer || '');
  return /https?:\/\//i.test(s) || /zoom\.us/i.test(s) || /zoom/i.test(s);
}

export function afisZoomMetni(yer) {
  return zoomLinkiMi(yer) ? ZOOM_ADRES : String(yer || '').trim();
}
