import { FiltrosReporte, ReporteMensualDTO } from '../Models/DTOs/reporte-mensual-dto';
import {
  AVISO_FACULTAD, DEFINICIONES, Medida, datosBarrasPorCurso, datosBarrasPorVinculo, datosDonaGenero, etiquetaMes, filtrosEnTexto,
  formatoNumero, formatoPorcentaje, nombrePublico,
} from './reporte-mensual.util';

/** Contenido del PDF del reporte mensual (puro): las mismas cifras de la pantalla, ya formateadas en es-CO. */
export interface ContenidoExportable {
  periodo: string;
  generado: string;
  generadoPor: string;
  filtros: string;
  indicadores: { etiqueta: string; valor: string; detalle: string }[];
  medida: string;
  cursos: { nombre: string; hombres: number; mujeres: number }[];
  genero: { nombre: string; valor: number; porcentaje: string }[];
  totalGenero: number;
  vinculos: { nombre: string; valor: number }[];
  cabecera: string[];
  filas: string[][];
  pie: string[];
  calidad: { texto: string; conAlertas: boolean };
  definiciones: string;
}

export interface DatosDeGeneracion {
  generado: string;
  usuario: string;
  medida: Medida;
}

export function contenidoExportable(reporte: ReporteMensualDTO, filtros: FiltrosReporte, datos: DatosDeGeneracion): ContenidoExportable {
  const n = formatoNumero;
  const t = reporte.totales;
  const genero = datosDonaGenero(reporte, datos.medida);
  const totalGenero = genero.reduce((s, g) => s + g.value, 0);
  const activos = filtrosEnTexto(filtros).filter(f => f.nombre !== 'Mes').map(f => `${f.nombre}: ${f.valor}`);
  const sinConfirmar = reporte.calidad?.clasesSinConfirmar ?? 0;
  const sinInscripcion = reporte.calidad?.atencionesSinInscripcion ?? 0;
  const plural = (valor: number, uno: string, varios: string): string => `${n(valor)} ${valor === 1 ? uno : varios}`;

  return {
    periodo: etiquetaMes(filtros.mes).toLowerCase(),
    generado: datos.generado,
    generadoPor: datos.usuario.trim() || '[Nombre del coordinador]',
    filtros: activos.length ? activos.join('; ') : 'ninguno (todos los cursos)',
    indicadores: [
      { etiqueta: 'Inscritos del mes', valor: n(t?.inscritosTotal), detalle: `${n(t?.inscritosHombres)} hombres · ${n(t?.inscritosMujeres)} mujeres` },
      { etiqueta: 'Atenciones', valor: n(t?.atencionesTotal), detalle: `${n(t?.atencionesHombres)} hombres · ${n(t?.atencionesMujeres)} mujeres` },
      { etiqueta: 'Personas atendidas', valor: n(t?.personasDistintasAtendidas), detalle: 'distintas; no se suman entre cursos' },
      { etiqueta: 'Personas inscritas', valor: n(t?.personasDistintasInscritas), detalle: 'distintas; no se suman entre cursos' },
    ],
    medida: datos.medida === 'atenciones' ? 'Atenciones' : 'Inscritos',
    cursos: datosBarrasPorCurso(reporte, datos.medida).map(c => ({ nombre: c.name, hombres: c.series[0].value, mujeres: c.series[1].value })),
    genero: genero.map(g => ({ nombre: g.name, valor: g.value, porcentaje: formatoPorcentaje(g.value, totalGenero) })),
    totalGenero,
    vinculos: datosBarrasPorVinculo(reporte, datos.medida).map(v => ({ nombre: v.name, valor: v.value })),
    cabecera: ['Modalidad', 'Curso', 'Público', 'Inscritos H', 'Inscritos M', 'Inscritos total', 'Atenciones H', 'Atenciones M', 'Atenciones total'],
    filas: reporte.filas.map(f => [f.modalidad, f.curso, nombrePublico(f.publico), n(f.inscritosHombres), n(f.inscritosMujeres),
      n(f.inscritosTotal), n(f.atencionesHombres), n(f.atencionesMujeres), n(f.atencionesTotal)]),
    pie: ['Total', '', '', n(t?.inscritosHombres), n(t?.inscritosMujeres), n(t?.inscritosTotal), n(t?.atencionesHombres),
      n(t?.atencionesMujeres), n(t?.atencionesTotal)],
    calidad: {
      texto: `${plural(sinConfirmar, 'clase del mes sin confirmar', 'clases del mes sin confirmar')} · `
        + `${plural(sinInscripcion, 'atención de una persona sin inscripción en el grupo', 'atenciones de personas sin inscripción en el grupo')}.`,
      conAlertas: sinConfirmar > 0 || sinInscripcion > 0,
    },
    definiciones: filtros.facultad ? `${DEFINICIONES} ${AVISO_FACULTAD}.` : DEFINICIONES,
  };
}
