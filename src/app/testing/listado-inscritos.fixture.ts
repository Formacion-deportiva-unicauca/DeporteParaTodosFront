import { ListadoInscritosDTO, PersonaListadoDTO } from '../Models/DTOs/listado-inscritos-dto';

/** Datos ficticios: curso "Baloncesto masculino" con 6 personas, 16 atenciones, 3 hombres y 3 mujeres. */
const persona = (nombreCompleto: string, vinculo: string, programa: string | null, grupo: string, atenciones: number): PersonaListadoDTO =>
  ({ nombreCompleto, vinculo, programa, grupo, atenciones });

export const PERSONAS_FICTICIAS: PersonaListadoDTO[] = [
  persona('Administrativo Ficticio 06', 'Administrativo', null, 'Grupo 2', 2),
  persona('Docente Ficticio 05', 'Docente', 'Programa Ficticio B', 'Grupo 2', 3),
  persona('Estudiante Ficticio 01', 'Estudiante', 'Programa Ficticio A', 'Grupo 1', 4),
  persona('Estudiante Ficticio 02', 'Estudiante', 'Programa Ficticio A', 'Grupo 1', 3),
  persona('Estudiante Ficticio 03', 'Estudiante', 'Programa Ficticio A', 'Grupo 1', 2),
  persona('Estudiante Ficticio 04', 'Estudiante', 'Programa Ficticio B', 'Grupo 1', 2),
];

export const LISTADO_FICTICIO: ListadoInscritosDTO = {
  curso: { categoria: 'Recreativo', curso: 'Baloncesto masculino', deporte: 'Baloncesto', publico: 'MIXTO' },
  grupos: [
    { grpAnio: 2026, grpIterable: 1, nombre: 'Grupo 1', horario: 'Lunes y miércoles 4:00 p. m.' },
    { grpAnio: 2026, grpIterable: 2, nombre: 'Grupo 2', horario: null },
  ],
  resumen: { inscritos: 6, atenciones: 16, hombres: 3, mujeres: 3 },
  personas: PERSONAS_FICTICIAS,
};

export const LISTADO_GRUPO_1: ListadoInscritosDTO = {
  ...LISTADO_FICTICIO,
  resumen: { inscritos: 4, atenciones: 11, hombres: 2, mujeres: 2 },
  personas: PERSONAS_FICTICIAS.filter(p => p.grupo === 'Grupo 1'),
};
