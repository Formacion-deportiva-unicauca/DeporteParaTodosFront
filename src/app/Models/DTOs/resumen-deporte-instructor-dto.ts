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

/**
 * Un instructor con sus deportes. cursosOfertados, inscritos y atenciones son la suma exacta de sus deportes; los asistentes son
 * PERSONAS DISTINTAS en todos sus deportes (puede ser menos que la suma): nunca se recalculan en el cliente.
 */
export interface PorInstructorDTO extends CifrasResumenDTO {
  instructor: string;
  deportes: FilaResumenDTO[];
}

export interface SubtotalResumenDTO extends CifrasResumenDTO {
  deporte: string;
}

export type TotalesResumenDTO = CifrasResumenDTO;

export interface ResumenDeporteInstructorDTO {
  anio: number;
  mes: number;
  /** Formato anterior (una fila por deporte e instructor): la pantalla y el Excel ya no lo usan. */
  filas: FilaResumenDTO[];
  subtotalesPorDeporte: SubtotalResumenDTO[];
  totales: TotalesResumenDTO;
  /** Una fila por instructor, en el orden del backend (por nombre; "Sin instructor" y los sin nombre, al final). */
  porInstructor: PorInstructorDTO[];
  /** Suma de las filas de porInstructor (una persona que asistió con dos instructores cuenta en cada uno). */
  totalGeneralPorInstructor: TotalesResumenDTO;
  calidad: { clasesDeOtroInstructor: number };
  /** Datos del informe oficial que la base aún no guarda (familiares, postgrado…): la pantalla no los muestra. */
  noDisponible: string[];
}
