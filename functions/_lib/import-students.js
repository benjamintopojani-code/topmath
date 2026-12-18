export function clean(value){ return String(value ?? '').trim(); }
export function normalize(value){
  return clean(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
}
export function normalizePhase(value){
  const m=clean(value).match(/([123])/);
  return m ? `Phase ${m[1]}` : 'Phase 1';
}
export function inferTrack(name){
  const n=normalize(name);
  return /\beco\b|economie|travaux\s*bureau|travaux\s*magasin|bureau|magasin/.test(n) ? 'ECO' : 'NORMAL';
}
