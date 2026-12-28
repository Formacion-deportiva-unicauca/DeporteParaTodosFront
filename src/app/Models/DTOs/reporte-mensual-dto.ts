/** Respuesta de GET /api/v2/reportes/mensual (solo cifras agregadas; solo el Coordinador puede pedirla). */
export interface ReporteMensualDTO {
  anio: number;
  mes: number;
  filtros: FiltrosAplicadosDTO | null;
  filas: FilaReporteDTO[];
  totales: TotalesReporteDTO | null;
  porVinculo: PorVinculoDTO[];
  calidad: CalidadReporteDTO | null;
  /** Una entrada por deporte, con sus cursos y su subtotal; llega ordenada. */
  detallePorDeporte: DetalleDeporteDTO[];
  totalGeneral: TotalGeneralDTO | null;
}

/** Hombres + mujeres + sinDato (sexo no registrado) = total. */
export interface ConteoGeneroDTO {
  hombres: number;
  mujeres: number;
  sinDato: number;
  total: number;
}

/** Inscritos de un vínculo (Estudiante, Docente, Administrativo, Contratista; o Funcionarios / Sin vínculo). */
export interface InscritosVinculoDTO {
  vinculo: string;
  inscritos: number;
}

/** Un curso se identifica por el par categoría + curso: el nombre solo se puede repetir entre categorías. */
export interface FilaCursoDTO {
  categoria: string;
  curso: string;
  publico: string | null;
  inscritos: ConteoGeneroDTO;
  atenciones: ConteoGeneroDTO;
  /** Ausente en un backend anterior a v0.5.2: entonces la vista "Vínculo" no está disponible. */
  inscritosPorVinculo?: InscritosVinculoDTO[];
}

/** Las personas distintas no se suman entre cursos: vienen de una consulta aparte. */
export interface SubtotalDeporteDTO {
  inscritos: ConteoGeneroDTO;
  atenciones: ConteoGeneroDTO;
  personasDistintasInscritas: number;
  personasDistintasAtendidas: number;
  inscritosPorVinculo?: InscritosVinculoDTO[];
}

export interface DetalleDeporteDTO {
  deporte: string;
  cursos: FilaCursoDTO[];
  subtotal: SubtotalDeporteDTO;
}

export type TotalGeneralDTO = SubtotalDeporteDTO;

export interface FiltrosAplicadosDTO {
  disciplina: string | null;
  modalidad: string | null;
  publico: string | null;
  vinculos: string[];
  genero: string | null;
  facultad: string | null;
  agruparFuncionarios: boolean;
}

/** Una fila por curso, con su modalidad ya normalizada ("seleccionado " llega como "Seleccionado"). */
export interface FilaReporteDTO {
  modalidad: string;
  curso: string;
  disciplina: string | null;
  publico: string | null;
  inscritosHombres: number;
  inscritosMujeres: number;
  inscritosTotal: number;
  atencionesHombres: number;
  atencionesMujeres: number;
  atencionesTotal: number;
}

/** Los totales son la suma de las filas; las personas distintas vienen de una consulta aparte (no se suman). */
export interface TotalesReporteDTO {
  inscritosHombres: number;
  inscritosMujeres: number;
  inscritosTotal: number;
  atencionesHombres: number;
  atencionesMujeres: number;
  atencionesTotal: number;
  personasDistintasInscritas: number;
  personasDistintasAtendidas: number;
}

export interface PorVinculoDTO {
  vinculo: string;
  inscritos: number;
  atenciones: number;
}

export interface CalidadReporteDTO {
  clasesSinConfirmar: number;
  atencionesSinInscripcion: number;
}

/** GET /api/v2/reportes/mensual/opciones: valores de los filtros y primer/último mes con datos (yyyy-MM, o null sin datos). */
export interface OpcionesReporteDTO {
  primerMes: string | null;
  ultimoMes: string | null;
  disciplinas: string[];
  modalidades: string[];
  publicos: string[];
  vinculos: string[];
  facultades: string[];
  /** Cursos con actividad en el mes consultado, ordenados por deporte y nombre. */
  cursos: CursoOpcionDTO[];
}

export interface CursoOpcionDTO {
  categoria: string;
  curso: string;
  deporte: string;
  publico: string | null;
}

/** Qué se pregunta a /reportes/mensual/opciones para acotar la lista de cursos (todo opcional). */
export interface ConsultaOpciones {
  anio?: number;
  mes?: number;
  disciplina?: string;
  categoria?: string;
}

/** Un curso elegido en el filtro: siempre el par, nunca solo el nombre. */
export interface CursoSeleccionado {
  categoria: string;
  curso: string;
}

/** Filtros del formulario (vacíos = sin filtro). */
export interface FiltrosReporte {
  /** yyyy-MM */
  mes: string;
  disciplina: string;
  modalidad: string;
  publico: string;
  /** Subconjunto de Estudiante, Docente, Administrativo, Contratista; vacío = todos. */
  vinculos: string[];
  agruparFuncionarios: boolean;
  genero: string;
  facultad: string;
  /** Curso puntual (categoría + curso) o null = todos los cursos. */
  curso: CursoSeleccionado | null;
  /** Nombre del programa académico ('' = todos); solo tiene sentido con una facultad elegida. */
  programa: string;
}
