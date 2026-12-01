/**
 * Paleta del reporte mensual (Manual de Identidad Visual Unicauca): la usan la pantalla y el PDF para que cada categoría tenga
 * siempre el mismo color. El color nunca es lo único: cada barra lleva su nombre y su valor.
 */
export const AZUL_INSTITUCIONAL = '#001282';
export const ROJO_INSTITUCIONAL = '#AD0000';

export const COLOR_GENERO: Record<string, string> = {
  Hombres: '#0051C6',
  Mujeres: '#EC6C1F',
};

export const COLOR_VINCULO: Record<string, string> = {
  Estudiante: AZUL_INSTITUCIONAL,
  Docente: '#04B2B5',
  Administrativo: '#249337',
  Contratista: '#4C19AF',
  Funcionarios: '#4C19AF',
};

export function colorDeVinculo(nombre: string): string {
  return COLOR_VINCULO[nombre] ?? AZUL_INSTITUCIONAL;
}
