/** Respuesta de GET /api/v2/reportes/mensual/resumen-deporte-instructor (solo Coordinador). Del instructor solo llega el nombre. */
export interface ConteoResumenDTO {
  hombres: number;
  mujeres: number;
  /** Siempre hombres + mujeres. */
  total: number;
}

/** Inscritos y asistentes (personas distintas) de un vínculo. */
export interface VinculoResumenDTO {
  vinculo: string;
  inscritos: number;
  asistentes: number;
}

/** Lo que tienen en común una fila de instructor, el subtotal de un deporte y el total general. */
export interface CifrasResumenDTO {
  cursosOfertados: number;
  inscritos: ConteoResumenDTO;
  /** Cada vez que una persona asistió a una clase. */
  atenciones: ConteoResumenDTO;
  /** Personas distintas que asistieron. */
  asistentes: ConteoResumenDTO;
  porVinculo: VinculoResumenDTO[];
}

export interface FilaResumenDTO extends CifrasResumenDTO {
  deporte: string;
  instructor: string;
}

export interface SubtotalResumenDTO extends CifrasResumenDTO {
  deporte: string;
}

export type TotalesResumenDTO = CifrasResumenDTO;

export interface ResumenDeporteInstructorDTO {
  anio: number;
  mes: number;
  filas: FilaResumenDTO[];
  subtotalesPorDeporte: SubtotalResumenDTO[];
  totales: TotalesResumenDTO;
  calidad: { clasesDeOtroInstructor: number };
  /** Datos del informe oficial que la base aún no guarda (familiares, postgrado…): la pantalla no los muestra. */
  noDisponible: string[];
}
