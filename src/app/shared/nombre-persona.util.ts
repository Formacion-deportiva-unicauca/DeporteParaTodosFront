/** Partículas que van en minúscula dentro de un nombre (salvo al inicio). */
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e']);

const mayusculaInicial = (palabra: string): string =>
  palabra.charAt(0).toLocaleUpperCase('es') + palabra.slice(1);

/** "maría-josé" → "María-José"; "o'brien" → "O'Brien". */
function capitalizar(palabra: string): string {
  return palabra.split(/([-'’])/).map(mayusculaInicial).join('');
}

/**
 * Pasa a "Nombre Propio" SOLO si el nombre viene todo en mayúsculas o todo en minúsculas.
 * Si ya mezcla mayúsculas y minúsculas se devuelve tal cual (no se corrige lo que alguien escribió con cuidado).
 */
export function nombreDePersona(nombre: string | null | undefined): string {
  const texto = (nombre ?? '').trim();
  const minusculas = texto.toLocaleLowerCase('es');
  const mayusculas = texto.toLocaleUpperCase('es');
  if (!texto || (texto !== minusculas && texto !== mayusculas)) return texto;
  return minusculas.split(/(\s+)/).map((parte, i, partes) => {
    if (!parte.trim()) return parte;
    const esPrimera = partes.slice(0, i).every(p => !p.trim());
    return !esPrimera && PARTICULAS.has(parte) ? parte : capitalizar(parte);
  }).join('');
}
