// Filtro básico de groserías en español para los apodos del ranking público. Vive SOLO en el servidor (netlify/lib/): el juego
// nunca la incluye ni la muestra; al jugador solo le llega «Ese apodo no está permitido».
// Se compara después de normalizar: minúsculas, sin tildes (la ñ se conserva), números y símbolos «leet» a letras (4→a, 3→e,
// 1→i, 0→o, 5→s, 7→t, @→a, $→s) y letras repetidas juntas a una sola («puuuta» → «puta»). También se prueba quitando los números.

/** Palabras que se rechazan solo enteras (con plural): son cortas y aparecen dentro de palabras inocentes (computadora, Penélope). */
const ENTERAS = [
  'puta', 'puto', 'culo', 'pene', 'teta', 'coño', 'verga', 'marica', 'joto', 'perra', 'zorra', 'polla', 'vagina', 'nazi', 'hdp',
  'ctm', 'csm', 'ptm', 'idiota', 'mamon', 'pajero', 'culon', 'cagon', 'facho', 'nalga', 'mierda', 'gonorrea', 'tarado',
];

/** Raíces que se rechazan en cualquier parte del apodo (no aparecen en palabras inocentes). */
const RAICES = [
  'mierd', 'pendej', 'malparid', 'hijueput', 'hijodeput', 'hijaeput', 'gonorre', 'maricon', 'cabron', 'chingad', 'chingatu',
  'comemierd', 'mamaguev', 'mamahuev', 'careverg', 'carepich', 'carechimb', 'pedofil', 'pederast', 'violador', 'hitler',
  'prostitut', 'putit', 'puton', 'imbecil', 'estupid', 'retrasad', 'sudaca', 'negrata', 'follad', 'cojud', 'huevon',
  'weon', 'culiao', 'culiad', 'malnacid', 'singao', 'pajuo', 'pelotud', 'boludo', 'gilipoll', 'subnormal',
];

const LEET = { 4: 'a', '@': 'a', 3: 'e', 1: 'i', '!': 'i', 0: 'o', 5: 's', $: 's', 7: 't', 8: 'b' };
const TILDES = { á: 'a', à: 'a', ä: 'a', â: 'a', é: 'e', è: 'e', ë: 'e', ê: 'e', í: 'i', ì: 'i', ï: 'i', î: 'i', ó: 'o', ò: 'o', ö: 'o', ô: 'o', ú: 'u', ù: 'u', ü: 'u', û: 'u' };

const comprimir = (s) => s.replace(/(.)\1+/gu, '$1');

/** Versiones normalizadas del texto: con los números como letras y sin los números. */
export function variantes(texto) {
  const base = String(texto).normalize('NFC').toLowerCase().replace(/[áàäâéèëêíìïîóòöôúùüû]/g, (c) => TILDES[c]);
  const leet = base.replace(/[4@31!05$78]/g, (c) => LEET[c]);
  const sinNumeros = base.replace(/[0-9]/g, '');
  return [...new Set([leet, sinNumeros])].map((v) => comprimir(v.replace(/[^a-zñ\s-]/g, '')));
}

const NORMAL_ENTERAS = new Set(ENTERAS.map((p) => comprimir(variantes(p)[0])));
const NORMAL_RAICES = RAICES.map((p) => comprimir(variantes(p)[0]));

/** ¿El apodo tiene una grosería de la lista? */
export function esGroseria(apodo) {
  for (const v of variantes(apodo)) {
    const palabras = v.split(/[\s-]+/).filter(Boolean);
    const junto = palabras.join('');
    const candidatas = [...palabras, junto];
    for (const p of candidatas) {
      for (const q of [p, p.replace(/es$/, ''), p.replace(/s$/, '')]) if (NORMAL_ENTERAS.has(q)) return true;
    }
    if (NORMAL_RAICES.some((r) => junto.includes(r))) return true;
  }
  return false;
}
