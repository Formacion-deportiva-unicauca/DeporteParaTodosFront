import { GrupoListadoDTO, ListadoInscritosDTO, PersonaListadoDTO, ResumenListadoDTO } from '../Models/DTOs/listado-inscritos-dto';
import { normalizarBusqueda } from './reporte-detalle.util';
import { nombreDePersona } from './nombre-persona.util';
import { etiquetaMes, formatoNumero, nombrePublico } from './reporte-mensual.util';

/** Reglas puras del panel "Listado de inscritos" y de sus descargas (PDF y Excel): sin Angular, sin red. */

export const AVISO_DATOS_PERSONALES = 'Contiene datos personales. Úselo solo para la gestión del programa.';
export const SIN_PROGRAMA = 'Sin programa';
export const CABECERA_LISTADO = ['Nombre completo', 'Vínculo', 'Programa', 'Grupo', 'Atenciones'];

/** "Grupo 1 · Lunes y miércoles 4:00 p. m." (sin horario, solo el nombre). */
export function etiquetaGrupo(g: GrupoListadoDTO): string {
  return g.horario ? `${g.nombre} · ${g.horario}` : g.nombre;
}

/** Valor del selector de grupo: "" = todos los grupos; si no, "anio|iterable" (los dos van siempre juntos). */
export function claveGrupo(g: GrupoListadoDTO): string {
  return `${g.grpAnio}|${g.grpIterable}`;
}

export function grupoDeClave(grupos: GrupoListadoDTO[], clave: string): GrupoListadoDTO | null {
  return clave ? grupos.find(g => claveGrupo(g) === clave) ?? null : null;
}

/** "6 inscritos · 16 atenciones · Hombres 3 · Mujeres 3" (con singular cuando es 1). */
export function textoResumen(r: ResumenListadoDTO): string {
  const n = formatoNumero;
  return `${n(r.inscritos)} ${r.inscritos === 1 ? 'inscrito' : 'inscritos'} · ${n(r.atenciones)} ${r.atenciones === 1 ? 'atención' : 'atenciones'}`
    + ` · Hombres ${n(r.hombres)} · Mujeres ${n(r.mujeres)}`;
}

export function programaDe(p: PersonaListadoDTO): string {
  return p.programa?.trim() ? p.programa : SIN_PROGRAMA;
}

/** Debajo del nombre (tarjetas del celular): "vínculo · programa" (sin programa lo dice). */
export function lineaPersona(p: PersonaListadoDTO): string {
  return `${p.vinculo} · ${programaDe(p)}`;
}

/** Filtra por nombre sin distinguir mayúsculas ni tildes y respeta el orden recibido. */
export function filtrarPersonas(personas: PersonaListadoDTO[], busqueda: string): PersonaListadoDTO[] {
  const buscado = normalizarBusqueda(busqueda);
  return buscado ? personas.filter(p => normalizarBusqueda(p.nombreCompleto).includes(buscado)) : personas;
}

/** minúsculas, sin tildes, solo letras y números separados por guion: sirve para nombres de archivo. */
export function nombreSeguro(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** inscritos_<curso>_<grupo o todos>_<AAAA-MM>.<ext> */
export function nombreArchivo(curso: string, grupo: GrupoListadoDTO | null, mes: string, extension: 'pdf' | 'xlsx'): string {
  const partes = [nombreSeguro(curso) || 'curso', grupo ? nombreSeguro(grupo.nombre) || 'grupo' : 'todos', mes];
  return `inscritos_${partes.join('_')}.${extension}`;
}

/** Lo que llevan el PDF y el Excel: exactamente lo que muestra el panel (grupo y búsqueda aplicados). */
export interface ContenidoListado {
  titulo: string;
  curso: string;
  deporte: string;
  categoria: string;
  publico: string;
  grupo: string;
  mes: string;
  generado: string;
  resumen: string;
  /** Las cifras del resumen (el Excel las muestra en un recuadro). */
  cifras: ResumenListadoDTO;
  /** Texto buscado (ya sin espacios sobrantes) o null si no hay búsqueda. */
  busqueda: string | null;
  cabecera: string[];
  filas: string[][];
  aviso: string;
  archivoPdf: string;
  archivoExcel: string;
}

export interface EstadoDelPanel {
  /** Mes del reporte aplicado, "yyyy-MM". */
  mes: string;
  grupo: GrupoListadoDTO | null;
  busqueda: string;
  generado: string;
}

export function contenidoListado(respuesta: ListadoInscritosDTO, visibles: PersonaListadoDTO[], estado: EstadoDelPanel): ContenidoListado {
  const busqueda = estado.busqueda.trim();
  return {
    titulo: 'Listado de inscritos',
    curso: respuesta.curso.curso,
    deporte: respuesta.curso.deporte,
    categoria: respuesta.curso.categoria,
    publico: nombrePublico(respuesta.curso.publico),
    grupo: estado.grupo ? etiquetaGrupo(estado.grupo) : 'Todos los grupos',
    mes: etiquetaMes(estado.mes),
    generado: estado.generado,
    resumen: textoResumen(respuesta.resumen),
    cifras: respuesta.resumen,
    busqueda: busqueda || null,
    cabecera: CABECERA_LISTADO,
    filas: visibles.map(p => [nombreDePersona(p.nombreCompleto), p.vinculo, programaDe(p), p.grupo ?? '—', String(p.atenciones)]),
    aviso: AVISO_DATOS_PERSONALES,
    archivoPdf: nombreArchivo(respuesta.curso.curso, estado.grupo, estado.mes, 'pdf'),
    archivoExcel: nombreArchivo(respuesta.curso.curso, estado.grupo, estado.mes, 'xlsx'),
  };
}

/** Mensaje de cada error del listado y si tiene sentido ofrecer "Reintentar". */
export function errorDeListado(status: number | undefined): { mensaje: string; reintentar: boolean } {
  switch (status) {
    case 403: return { mensaje: 'No tiene permiso para ver este listado. Solo el Coordinador puede consultarlo.', reintentar: false };
    case 404: return { mensaje: 'El curso o el grupo ya no existe. Cierre el panel y actualice el reporte.', reintentar: false };
    case 422: return { mensaje: 'La consulta no es válida. Cierre el panel y vuelva a aplicar los filtros del reporte.', reintentar: false };
    default: return { mensaje: 'No se pudo cargar el listado. Revise su conexión e intente de nuevo.', reintentar: true };
  }
}
