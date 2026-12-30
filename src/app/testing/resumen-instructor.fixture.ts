import { ConteoResumenDTO, FilaResumenDTO, PorInstructorDTO, ResumenDeporteInstructorDTO, VinculoResumenDTO } from '../Models/DTOs/resumen-deporte-instructor-dto';

/**
 * Datos ficticios con la forma del backend v0.6.0 (una fila por instructor). En cada bloque hombres + mujeres = total.
 * "Instructor Ficticio Uno" tiene dos deportes y 6 asistentes distintos (la suma de sus deportes sería 7: una persona asiste a ambos);
 * "Instructor Ficticio Dos" tiene uno; "Sin instructor" tiene dos deportes.
 */
const c = (hombres: number, mujeres: number): ConteoResumenDTO => ({ hombres, mujeres, total: hombres + mujeres });
const v = (e: number, d: number, a: number, k: number, ae: number, ad: number, aa: number, ak: number): VinculoResumenDTO[] => [
  { vinculo: 'Estudiante', inscritos: e, asistentes: ae }, { vinculo: 'Docente', inscritos: d, asistentes: ad },
  { vinculo: 'Administrativo', inscritos: a, asistentes: aa }, { vinculo: 'Contratista', inscritos: k, asistentes: ak },
];
const deporte = (nombre: string, instructor: string, cursos: number, ins: ConteoResumenDTO, atn: ConteoResumenDTO, asi: ConteoResumenDTO, pv: VinculoResumenDTO[]): FilaResumenDTO =>
  ({ deporte: nombre, instructor, cursosOfertados: cursos, inscritos: ins, atenciones: atn, asistentes: asi, porVinculo: pv });

const UNO = 'INSTRUCTOR FICTICIO UNO';
const DOS = 'Instructor Ficticio Dos';
const SIN = 'Sin instructor';

export const INSTRUCTOR_VARIOS: PorInstructorDTO = {
  instructor: UNO, cursosOfertados: 3, inscritos: c(5, 3), atenciones: c(10, 7), asistentes: c(3, 3), porVinculo: v(5, 2, 1, 0, 4, 1, 1, 0),
  deportes: [
    deporte('Ajedrez', UNO, 1, c(2, 1), c(4, 2), c(2, 1), v(2, 1, 0, 0, 2, 1, 0, 0)),
    deporte('Baloncesto', UNO, 2, c(3, 2), c(6, 5), c(2, 2), v(3, 1, 1, 0, 2, 1, 1, 0)),
  ],
};
export const INSTRUCTOR_UNICO: PorInstructorDTO = {
  instructor: DOS, cursosOfertados: 1, inscritos: c(4, 1), atenciones: c(8, 2), asistentes: c(3, 1), porVinculo: v(5, 0, 0, 0, 4, 0, 0, 0),
  deportes: [deporte('Atletismo', DOS, 1, c(4, 1), c(8, 2), c(3, 1), v(5, 0, 0, 0, 4, 0, 0, 0))],
};
export const SIN_INSTRUCTOR: PorInstructorDTO = {
  instructor: SIN, cursosOfertados: 2, inscritos: c(1, 3), atenciones: c(2, 5), asistentes: c(1, 2), porVinculo: v(4, 0, 0, 0, 3, 0, 0, 0),
  deportes: [
    deporte('Natación', SIN, 1, c(0, 2), c(0, 3), c(0, 2), v(2, 0, 0, 0, 2, 0, 0, 0)),
    deporte('Tenis', SIN, 1, c(1, 1), c(2, 2), c(1, 1), v(2, 0, 0, 0, 2, 0, 0, 0)),
  ],
};

const MUCHOS = 'Instructor Ficticio Tres';
const DEPORTES_MUCHOS = ['Ajedrez', 'Atletismo', 'Baloncesto', 'Natación', 'Tenis'];
/** Cinco deportes: la primera columna muestra "5 deportes" en lugar de la lista. */
export const INSTRUCTOR_MUCHOS: PorInstructorDTO = {
  instructor: MUCHOS, cursosOfertados: 5, inscritos: c(5, 5), atenciones: c(10, 10), asistentes: c(4, 4), porVinculo: v(10, 0, 0, 0, 8, 0, 0, 0),
  deportes: DEPORTES_MUCHOS.map(d => deporte(d, MUCHOS, 1, c(1, 1), c(2, 2), c(1, 1), v(2, 0, 0, 0, 2, 0, 0, 0))),
};

/** Subtotal de un deporte: las mismas cifras de su fila, sin instructor (en estos datos cada deporte tiene un solo instructor). */
const subtotales = (filas: FilaResumenDTO[]) => filas.map(({ instructor: _instructor, ...cifras }) => cifras);

const TOTAL_GENERAL = { cursosOfertados: 6, inscritos: c(10, 7), atenciones: c(20, 14), asistentes: c(7, 6), porVinculo: v(14, 2, 1, 0, 11, 1, 1, 0) };

export const RESUMEN_FICTICIO: ResumenDeporteInstructorDTO = {
  anio: 2026,
  mes: 11,
  filas: [...INSTRUCTOR_VARIOS.deportes, INSTRUCTOR_UNICO.deportes[0], ...SIN_INSTRUCTOR.deportes],
  subtotalesPorDeporte: subtotales([...INSTRUCTOR_VARIOS.deportes, INSTRUCTOR_UNICO.deportes[0], ...SIN_INSTRUCTOR.deportes]),
  totales: TOTAL_GENERAL,
  calidad: { clasesDeOtroInstructor: 3 },
  noDisponible: ['familiares', 'postgrado', 'tipoVinculacionInstructor'],
  porInstructor: [INSTRUCTOR_VARIOS, INSTRUCTOR_UNICO, SIN_INSTRUCTOR],
  totalGeneralPorInstructor: TOTAL_GENERAL,
};

/** Un instructor con cinco deportes y otro con cuatro (el límite de la lista). */
export const RESUMEN_MUCHOS: ResumenDeporteInstructorDTO = {
  ...RESUMEN_FICTICIO,
  porInstructor: [INSTRUCTOR_MUCHOS, { ...INSTRUCTOR_MUCHOS, instructor: 'Instructor Ficticio Cuatro', deportes: INSTRUCTOR_MUCHOS.deportes.slice(0, 4) }],
};

/** Un solo instructor, con un solo deporte. */
export const RESUMEN_UNICO: ResumenDeporteInstructorDTO = {
  ...RESUMEN_FICTICIO,
  filas: INSTRUCTOR_UNICO.deportes,
  subtotalesPorDeporte: subtotales(INSTRUCTOR_UNICO.deportes),
  totales: { ...INSTRUCTOR_UNICO },
  porInstructor: [INSTRUCTOR_UNICO],
  totalGeneralPorInstructor: { ...INSTRUCTOR_UNICO },
  calidad: { clasesDeOtroInstructor: 0 },
};

export const RESUMEN_VACIO: ResumenDeporteInstructorDTO = {
  ...RESUMEN_FICTICIO,
  filas: [],
  subtotalesPorDeporte: [],
  totales: { cursosOfertados: 0, inscritos: c(0, 0), atenciones: c(0, 0), asistentes: c(0, 0), porVinculo: v(0, 0, 0, 0, 0, 0, 0, 0) },
  porInstructor: [],
  totalGeneralPorInstructor: { cursosOfertados: 0, inscritos: c(0, 0), atenciones: c(0, 0), asistentes: c(0, 0), porVinculo: v(0, 0, 0, 0, 0, 0, 0, 0) },
  calidad: { clasesDeOtroInstructor: 0 },
};

/** Una respuesta del formato anterior (sin porInstructor): la pantalla debe tratarla como error de carga. */
export const RESUMEN_FORMATO_ANTERIOR = (() => {
  const { porInstructor, totalGeneralPorInstructor, ...anterior } = RESUMEN_FICTICIO;
  return anterior as unknown as ResumenDeporteInstructorDTO;
})();
