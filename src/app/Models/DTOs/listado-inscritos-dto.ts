/** Respuesta de GET /api/v2/reportes/mensual/cursos/inscritos (datos personales: solo el Coordinador puede pedirla). */
export interface ListadoInscritosDTO {
  curso: CursoListadoDTO;
  grupos: GrupoListadoDTO[];
  resumen: ResumenListadoDTO;
  /** Ya viene ordenado por nombre. */
  personas: PersonaListadoDTO[];
}

export interface CursoListadoDTO {
  categoria: string;
  curso: string;
  deporte: string;
  publico: string | null;
}

export interface GrupoListadoDTO {
  grpAnio: number;
  grpIterable: number;
  nombre: string;
  horario: string | null;
}

export interface ResumenListadoDTO {
  inscritos: number;
  atenciones: number;
  hombres: number;
  mujeres: number;
}

/** Nunca incluye identificación ni correo. */
export interface PersonaListadoDTO {
  nombreCompleto: string;
  vinculo: string;
  programa: string | null;
  grupo: string | null;
  atenciones: number;
}

/** Qué se le pide al backend: curso (siempre el par) del mes aplicado y, opcionalmente, un grupo (siempre el par). */
export interface ConsultaListado {
  categoria: string;
  curso: string;
  anio: number;
  mes: number;
  grupo?: { grpAnio: number; grpIterable: number } | null;
}
