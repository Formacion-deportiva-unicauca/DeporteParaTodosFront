/**
 * ÚNICO archivo con los datos institucionales del PDF de reportes. Lo que está entre corchetes está PENDIENTE de confirmar
 * (se imprime en rojo): reemplácelo por el valor oficial. No invente códigos: los asigna el sistema de gestión de calidad.
 */
export interface FirmaReporte {
  rotulo: string;
  /** Nombre y cargo; entre corchetes mientras esté pendiente. */
  nombre: string;
}

export interface ImagenInstitucional {
  /** data:image/png;base64,… (jsPDF no dibuja SVG: el vectorial oficial se exporta a PNG de alta resolución). */
  dataUrl: string;
  /** Proporción ancho / alto del archivo, para no deformarlo. */
  proporcion: number;
}

export interface ConfiguracionInstitucional {
  institucion: string;
  proceso: string;
  nombreDocumento: string;
  titulo: string;
  fuente: string;
  codigo: string;
  version: string;
  fechaAprobacion: string;
  /** null mientras no llegue el archivo oficial: se dibuja un espacio reservado. */
  escudo: ImagenInstitucional | null;
  firmas: FirmaReporte[];
  pie: {
    acreditacion: string;
    direccion: string;
    telefono: string;
    correo: string;
    /** null: se escribe el texto pendiente "[Logos Icontec]". */
    logosIcontec: ImagenInstitucional | null;
  };
  /** Marca visible mientras el formato no esté aprobado: apáguela con `visible: false`. */
  marcaPropuesta: { visible: boolean; texto: string };
}

export const CONFIG_INSTITUCIONAL: ConfiguracionInstitucional = {
  institucion: 'Universidad del Cauca',
  proceso: 'Gestión de Cultura y Bienestar',
  nombreDocumento: 'Informe mensual de participación – Deporte para Todos',
  titulo: 'Informe mensual de participación',
  fuente: 'Sistema Deporte para Todos',
  codigo: '[PA-GU-7-FOR-__]',
  version: '[__]',
  fechaAprobacion: '[dd-mm-aaaa]',
  escudo: null,
  firmas: [
    { rotulo: 'Elaboración', nombre: '[Nombre y cargo]' },
    { rotulo: 'Revisión', nombre: '[Nombre y cargo]' },
    { rotulo: 'Aprobación', nombre: '[Nombre y cargo]' },
  ],
  pie: {
    acreditacion: 'Acreditada en ALTA CALIDAD',
    direccion: '[Dirección]',
    telefono: '[Teléfono]',
    correo: '[Correo institucional]',
    logosIcontec: null,
  },
  marcaPropuesta: { visible: true, texto: 'PROPUESTA DE FORMATO' },
};
