/**
 * Paleta del reporte mensual (Manual de Identidad Visual Unicauca): la usan la pantalla y el PDF para que cada categoría tenga
 * siempre el mismo color. El color nunca es lo único: cada barra lleva su nombre y su valor.
 */
export const AZUL_INSTITUCIONAL = '#001282';
export const ROJO_INSTITUCIONAL = '#AD0000';

/**
 * Los mismos colores de la pantalla (src/styles/tokens.css) escritos como hex, porque el PDF no entiende variables CSS:
 * Hombres = --color-primario, Mujeres = --color-secundario-light. Una prueba compara estos valores con los tokens.
 */
export const COLOR_GENERO: Record<string, string> = {
  Hombres: '#000066',
  Mujeres: '#DB141C',
};

/** Estudiante = --color-terciario, Docente y Funcionarios = --color-accesibilidad, Administrativo = --color-primario-light, Contratista = --color-neutro-texto. */
export const COLOR_VINCULO: Record<string, string> = {
  Estudiante: '#1D72D3',
  Docente: '#249300',
  Administrativo: '#5056AC',
  Contratista: '#454444',
  Funcionarios: '#249300',
};

/** Sin vínculo u otro: --color-deshabilitado-texto. */
const COLOR_SIN_VINCULO = '#6B6B6B';

export function colorDeVinculo(nombre: string): string {
  return COLOR_VINCULO[nombre] ?? COLOR_SIN_VINCULO;
}
