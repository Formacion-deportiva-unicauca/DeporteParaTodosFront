import { ConteoGeneroDTO } from './reporte-mensual-dto';

/** Un mes de la serie de GET /api/v2/reportes/mensual/tendencia (solo cifras agregadas). */
export interface MesTendenciaDTO {
  anio: number;
  mes: number;
  /** Inscripciones vigentes en algún momento del mes (no solo las nuevas). */
  inscritos: ConteoGeneroDTO;
  /** Asistencias del mes. */
  atenciones: ConteoGeneroDTO;
  personasDistintasInscritas: number;
  personasDistintasAtendidas: number;
}

/** Del mes más antiguo al más reciente; siempre trae todos los meses pedidos (con ceros si no hay datos). El último es el mes del reporte. */
export interface TendenciaDTO {
  meses: MesTendenciaDTO[];
}
