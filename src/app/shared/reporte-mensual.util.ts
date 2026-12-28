import { FiltrosReporte, FilaReporteDTO, ReporteMensualDTO } from '../Models/DTOs/reporte-mensual-dto';

/** Reglas de presentación del reporte mensual (funciones puras, sin Angular): formato es-CO, meses, estados y datos de gráficos. */

const ZONA = 'America/Bogota';
const NUMERO = new Intl.NumberFormat('es-CO');
const PORCENTAJE = new Intl.NumberFormat('es-CO', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });

export type Medida = 'atenciones' | 'inscritos';
export type EstadoVistaReporte = 'cargando' | 'sinPermiso' | 'error' | 'filtrosInvalidos' | 'sinDatosDelMes' | 'vacioPorFiltros' | 'listo';

export const VINCULOS = ['Estudiante', 'Docente', 'Administrativo', 'Contratista'];
export const AVISO_FACULTAD = 'Administrativos y contratistas no tienen facultad registrada y no se incluyen';

/** Qué cuenta y qué no: el mismo texto en la pantalla y en el PDF (describe lo que hace el cálculo del backend). */
export const DEFINICIONES = 'Atención = una asistencia presente de una persona a una sesión de un grupo (quien asiste a dos cursos suma una '
  + 'atención en cada uno). Inscritos = inscritos en algún momento del mes, sin lista de espera. Personas distintas = cada persona '
  + 'cuenta una sola vez, aunque esté en varios cursos. Género según el registro del perfil. Se excluyen las inasistencias, los grupos, '
  + 'cursos, modalidades, clases y asistencias eliminados, y la categoría «Representativa institucional».';

export function formatoNumero(n: number | null | undefined): string {
  return NUMERO.format(n ?? 0);
}

/** 0,25 → "25,0 %" (siempre un decimal): con 0 de total no hay porcentaje que mostrar. */
export function formatoPorcentaje(parte: number, total: number): string {
  return total > 0 ? PORCENTAJE.format(parte / total).replace(/\s?%/, ' %') : '—';
}

/** "2026-10" → "Octubre de 2026". */
export function etiquetaMes(mes: string): string {
  const [anio, m] = mes.split('-').map(Number);
  const texto = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(anio, m - 1, 1)));
  return texto.replace(/^(.)/, c => c.toUpperCase());
}

const MESES_CORTOS = ['Ene.', 'Feb.', 'Mar.', 'Abr.', 'May.', 'Jun.', 'Jul.', 'Ago.', 'Sep.', 'Oct.', 'Nov.', 'Dic.'];

/** "2026-11" → "Nov. 2026": cabe entero en el selector de mes, con el año completo. */
export function etiquetaMesCorta(mes: string): string {
  const [anio, m] = mes.split('-').map(Number);
  return `${MESES_CORTOS[m - 1]} ${anio}`;
}

/** El mes de hoy en Bogotá, "yyyy-MM". */
export function mesActual(ahora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit' }).formatToParts(ahora);
  const valor = (t: string): string => partes.find(p => p.type === t)?.value ?? '';
  return `${valor('year')}-${valor('month')}`;
}

function siguiente(mes: string): string {
  const [anio, m] = mes.split('-').map(Number);
  return m === 12 ? `${anio + 1}-01` : `${anio}-${String(m + 1).padStart(2, '0')}`;
}

function anterior(mes: string): string {
  const [anio, m] = mes.split('-').map(Number);
  return m === 1 ? `${anio - 1}-12` : `${anio}-${String(m - 1).padStart(2, '0')}`;
}

/** Meses del selector: desde el primer mes con datos hasta el mes actual, del más reciente al más antiguo. Sin datos, solo el actual. */
export function mesesDisponibles(primerMes: string | null, hoy: string = mesActual()): { valor: string; etiqueta: string }[] {
  const desde = primerMes && primerMes <= hoy ? primerMes : hoy;
  const meses: string[] = [];
  for (let m = desde; m <= hoy; m = siguiente(m)) meses.push(m);
  return meses.reverse().map(valor => ({ valor, etiqueta: etiquetaMesCorta(valor) }));
}

/** Mes con el que abre el reporte: el anterior al actual si ya hay datos desde entonces; si no, el primero con datos (o el actual). */
export function mesInicial(primerMes: string | null, hoy: string = mesActual()): string {
  const previo = anterior(hoy);
  if (primerMes && primerMes <= previo) return previo;
  return primerMes && primerMes <= hoy ? primerMes : hoy;
}

export function filtrosVacios(mes: string): FiltrosReporte {
  return { mes, disciplina: '', modalidad: '', publico: '', vinculos: [], agruparFuncionarios: false, genero: '', facultad: '', curso: null, programa: '' };
}

/** Hay algún filtro distinto del mes. */
export function hayFiltros(f: FiltrosReporte): boolean {
  return !!(f.disciplina || f.modalidad || f.publico || f.agruparFuncionarios || f.genero || f.facultad
    || f.curso || f.programa);
}

export function nombrePublico(publico: string | null | undefined): string {
  switch (publico) {
    case 'ESTUDIANTE': return 'Estudiantes';
    case 'FUNCIONARIO': return 'Funcionarios';
    case 'MIXTO': return 'Toda la comunidad';
    default: return 'Sin dato';
  }
}

/** Texto de "Dirigido a" (para quién se creó el curso): el valor sin filtro se muestra como "Cualquier público". */
export const CUALQUIER_PUBLICO = 'Cualquier público';
export function etiquetaDirigidoA(publico: string | null | undefined): string {
  switch (publico) {
    case 'ESTUDIANTE': return 'Solo para estudiantes';
    case 'FUNCIONARIO': return 'Solo para funcionarios';
    case 'MIXTO': return 'Abierto a toda la comunidad';
    default: return CUALQUIER_PUBLICO;
  }
}

/** Cuántos de los filtros de "Más filtros" (curso, facultad, programa, género) tienen un valor distinto del predeterminado. */
export function filtrosAvanzadosActivos(f: FiltrosReporte): number {
  return (f.curso ? 1 : 0) + (f.facultad ? 1 : 0) + (f.programa ? 1 : 0) + (f.genero ? 1 : 0);
}

export function nombreGenero(genero: string): string {
  return genero === 'M' ? 'Hombres' : genero === 'F' ? 'Mujeres' : genero;
}

/** Los filtros activos como texto legible, para las etiquetas de la pantalla y el encabezado del archivo exportado. */
export function filtrosEnTexto(f: FiltrosReporte): { nombre: string; valor: string }[] {
  const lista: { nombre: string; valor: string }[] = [{ nombre: 'Mes', valor: etiquetaMes(f.mes) }];
  if (f.disciplina) lista.push({ nombre: 'Deporte', valor: f.disciplina });
  if (f.modalidad) lista.push({ nombre: 'Categoría', valor: f.modalidad });
  if (f.publico) lista.push({ nombre: 'Dirigido a', valor: etiquetaDirigidoA(f.publico) });
  if (f.curso) lista.push({ nombre: 'Curso', valor: `${f.curso.curso} (${f.curso.categoria})` });
  if (f.agruparFuncionarios) lista.push({ nombre: 'Agrupado', valor: 'Funcionarios (docentes, administrativos y contratistas)' });
  if (f.genero) lista.push({ nombre: 'Género', valor: nombreGenero(f.genero) });
  if (f.facultad) lista.push({ nombre: 'Facultad', valor: f.facultad });
  if (f.programa) lista.push({ nombre: 'Programa', valor: f.programa });
  return lista;
}

/** Estado de la pantalla a partir de lo que llegó (sin datos del mes ≠ filtros que no dejan nada). */
export function estadoDelReporte(reporte: ReporteMensualDTO, filtros: FiltrosReporte): EstadoVistaReporte {
  const sinNada = reporte.filas.length === 0
    && (reporte.totales?.atencionesTotal ?? 0) === 0 && (reporte.totales?.inscritosTotal ?? 0) === 0;
  if (!sinNada) return 'listo';
  return hayFiltros(filtros) ? 'vacioPorFiltros' : 'sinDatosDelMes';
}

export function valorDeFila(fila: FilaReporteDTO, medida: Medida): { hombres: number; mujeres: number; total: number } {
  return medida === 'atenciones'
    ? { hombres: fila.atencionesHombres, mujeres: fila.atencionesMujeres, total: fila.atencionesTotal }
    : { hombres: fila.inscritosHombres, mujeres: fila.inscritosMujeres, total: fila.inscritosTotal };
}

/** Barras agrupadas por curso: hombres y mujeres. */
export function datosBarrasPorCurso(reporte: ReporteMensualDTO, medida: Medida): { name: string; series: { name: string; value: number }[] }[] {
  return reporte.filas.map(f => {
    const v = valorDeFila(f, medida);
    return { name: f.curso, series: [{ name: 'Hombres', value: v.hombres }, { name: 'Mujeres', value: v.mujeres }] };
  });
}

export function datosDonaGenero(reporte: ReporteMensualDTO, medida: Medida): { name: string; value: number }[] {
  const t = reporte.totales;
  if (!t) return [];
  return medida === 'atenciones'
    ? [{ name: 'Hombres', value: t.atencionesHombres }, { name: 'Mujeres', value: t.atencionesMujeres }]
    : [{ name: 'Hombres', value: t.inscritosHombres }, { name: 'Mujeres', value: t.inscritosMujeres }];
}

export function datosBarrasPorVinculo(reporte: ReporteMensualDTO, medida: Medida): { name: string; value: number }[] {
  return reporte.porVinculo.map(v => ({ name: v.vinculo, value: medida === 'atenciones' ? v.atenciones : v.inscritos }));
}

/** Texto para lectores de pantalla de una gráfica: lo mismo que dice la tabla equivalente. */
export function resumenGrafica(datos: { name: string; value: number }[]): string {
  return datos.map(d => `${d.name}: ${formatoNumero(d.value)}`).join('; ');
}

/** Fecha y hora de generación del archivo, en Bogotá: "30/11/2026, 10:33 p. m.". */
export function fechaDeGeneracion(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: ZONA,
  }).format(ahora);
}

/** Plural de cada vínculo para los encabezados de la tabla; "Funcionarios" y "Sin vínculo" ya vienen así. */
export function etiquetaVinculoPlural(vinculo: string): string {
  switch (vinculo) {
    case 'Estudiante': return 'Estudiantes';
    case 'Docente': return 'Docentes';
    case 'Administrativo': return 'Administrativos';
    case 'Contratista': return 'Contratistas';
    default: return vinculo;
  }
}
