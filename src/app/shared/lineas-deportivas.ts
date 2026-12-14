import { InstructorDTO } from '../Models/DTOs/instructor-dto';

/** Compara líneas sin tildes ni mayúsculas (igual que la base de datos). */
export function normalizarLinea(linea: string | null | undefined): string {
  return (linea ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
}

export function dictaLinea(instructor: InstructorDTO, linea: string): boolean {
  const buscada = normalizarLinea(linea);
  return (instructor.lineas ?? []).some(l => normalizarLinea(l) === buscada);
}
