import { ConteoResumenDTO, ResumenDeporteInstructorDTO, VinculoResumenDTO } from '../Models/DTOs/resumen-deporte-instructor-dto';

/** Datos ficticios: Baloncesto con dos instructores y Atletismo con uno. En cada bloque hombres + mujeres = total. */
const c = (hombres: number, mujeres: number): ConteoResumenDTO => ({ hombres, mujeres, total: hombres + mujeres });
const v = (e: number, d: number, a: number, k: number, ae: number, ad: number, aa: number, ak: number): VinculoResumenDTO[] => [
  { vinculo: 'Estudiante', inscritos: e, asistentes: ae }, { vinculo: 'Docente', inscritos: d, asistentes: ad },
  { vinculo: 'Administrativo', inscritos: a, asistentes: aa }, { vinculo: 'Contratista', inscritos: k, asistentes: ak },
];

export const RESUMEN_FICTICIO: ResumenDeporteInstructorDTO = {
  anio: 2026,
  mes: 11,
  filas: [
    { deporte: 'Atletismo', instructor: 'Instructor Ficticio 03', cursosOfertados: 1, inscritos: c(4, 1), atenciones: c(8, 2), asistentes: c(3, 1), porVinculo: v(5, 0, 0, 0, 4, 0, 0, 0) },
    { deporte: 'Baloncesto', instructor: 'INSTRUCTOR FICTICIO 01', cursosOfertados: 2, inscritos: c(3, 2), atenciones: c(6, 5), asistentes: c(2, 2), porVinculo: v(3, 1, 1, 0, 2, 1, 1, 0) },
    { deporte: 'Baloncesto', instructor: 'Instructor Ficticio 02', cursosOfertados: 1, inscritos: c(1, 2), atenciones: c(2, 3), asistentes: c(1, 1), porVinculo: v(2, 0, 0, 1, 1, 0, 0, 1) },
  ],
  subtotalesPorDeporte: [
    { deporte: 'Atletismo', cursosOfertados: 1, inscritos: c(4, 1), atenciones: c(8, 2), asistentes: c(3, 1), porVinculo: v(5, 0, 0, 0, 4, 0, 0, 0) },
    { deporte: 'Baloncesto', cursosOfertados: 3, inscritos: c(4, 4), atenciones: c(8, 8), asistentes: c(3, 3), porVinculo: v(5, 1, 1, 1, 3, 1, 1, 1) },
  ],
  totales: { cursosOfertados: 4, inscritos: c(8, 5), atenciones: c(16, 10), asistentes: c(6, 4), porVinculo: v(10, 1, 1, 1, 7, 1, 1, 1) },
  calidad: { clasesDeOtroInstructor: 3 },
  noDisponible: ['familiares', 'postgrado', 'tipoVinculacionInstructor'],
};

/** Un deporte con un solo instructor y nada más. */
export const RESUMEN_UNICO: ResumenDeporteInstructorDTO = {
  ...RESUMEN_FICTICIO,
  filas: [RESUMEN_FICTICIO.filas[0]],
  subtotalesPorDeporte: [RESUMEN_FICTICIO.subtotalesPorDeporte[0]],
  totales: { ...RESUMEN_FICTICIO.filas[0] },
  calidad: { clasesDeOtroInstructor: 0 },
};

export const RESUMEN_VACIO: ResumenDeporteInstructorDTO = {
  ...RESUMEN_FICTICIO,
  filas: [],
  subtotalesPorDeporte: [],
  totales: { cursosOfertados: 0, inscritos: c(0, 0), atenciones: c(0, 0), asistentes: c(0, 0), porVinculo: v(0, 0, 0, 0, 0, 0, 0, 0) },
  calidad: { clasesDeOtroInstructor: 0 },
};
