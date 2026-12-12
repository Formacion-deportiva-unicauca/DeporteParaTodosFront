import { CursoDTO } from '../Models/DTOs/curso-dto';
import { SeccionCatalogo, claseEstadoInscripciones, claveSeccion, seccionesDeCatalogo, textoEstadoInscripciones } from './estado-inscripciones';

// El estado de inscripciones de un curso lo calcula el backend a partir de sus grupos.
describe('estado-inscripciones', () => {
  it('ABIERTO → "Inscripciones abiertas"', () => {
    expect(textoEstadoInscripciones('ABIERTO')).toBe('Inscripciones abiertas');
  });

  it('CERRADO → "Inscripciones cerradas"', () => {
    expect(textoEstadoInscripciones('CERRADO')).toBe('Inscripciones cerradas');
  });

  it('SIN_GRUPOS → "Sin grupos"', () => {
    expect(textoEstadoInscripciones('SIN_GRUPOS')).toBe('Sin grupos');
  });

  it('un valor ausente o desconocido se trata como cerradas (nunca como abiertas)', () => {
    expect(textoEstadoInscripciones(undefined)).toBe('Inscripciones cerradas');
    expect(textoEstadoInscripciones(null)).toBe('Inscripciones cerradas');
  });

  it('cada estado tiene su color', () => {
    expect(claseEstadoInscripciones('ABIERTO')).toBe('bg-primary');
    expect(claseEstadoInscripciones('CERRADO')).toBe('bg-warning text-dark');
    expect(claseEstadoInscripciones('SIN_GRUPOS')).toBe('bg-secondary');
  });

  describe('seccionesDeCatalogo (catálogo del Alumno)', () => {
    const curso = (nombre: string, estado?: CursoDTO['estadoInscripciones']): CursoDTO =>
      ({ nombre, deporte: 'x', categoriaCurso: 'Recreativo', descripcion: '', estadoInscripciones: estado });
    const nombres = (secciones: SeccionCatalogo[]): string[][] => secciones.map(s => s.cursos.map(c => c.nombre));

    it('ordena ABIERTO → CERRADO → SIN_GRUPOS con su título, aunque lleguen mezclados', () => {
      const secciones = seccionesDeCatalogo([
        curso('Próximo', 'SIN_GRUPOS'), curso('Lleno de cierres', 'CERRADO'), curso('Con cupos', 'ABIERTO'),
      ]);
      expect(secciones.map(s => s.clave)).toEqual(['ABIERTO', 'CERRADO', 'SIN_GRUPOS']);
      expect(secciones.map(s => s.titulo)).toEqual(['Con inscripciones abiertas', 'Inscripciones cerradas', 'Próximamente']);
      expect(nombres(secciones)).toEqual([['Con cupos'], ['Lleno de cierres'], ['Próximo']]);
    });

    it('respeta el orden recibido dentro de cada sección y no pierde ningún curso', () => {
      const entrada = [curso('c2', 'CERRADO'), curso('a2', 'ABIERTO'), curso('s1', 'SIN_GRUPOS'), curso('a1', 'ABIERTO'), curso('c1', 'CERRADO')];
      const secciones = seccionesDeCatalogo(entrada);
      expect(nombres(secciones)).toEqual([['a2', 'a1'], ['c2', 'c1'], ['s1']]);
      expect(secciones.reduce((n, s) => n + s.cursos.length, 0)).toBe(entrada.length);
    });

    it('omite las secciones vacías', () => {
      expect(seccionesDeCatalogo([curso('a', 'ABIERTO')]).map(s => s.clave)).toEqual(['ABIERTO']);
      expect(seccionesDeCatalogo([curso('s', 'SIN_GRUPOS'), curso('c', 'CERRADO')]).map(s => s.clave)).toEqual(['CERRADO', 'SIN_GRUPOS']);
      expect(seccionesDeCatalogo([])).toEqual([]);
    });

    it('un estado ausente o desconocido cuenta como cerrado (nunca se ofrece inscribirse)', () => {
      expect(claveSeccion(undefined)).toBe('CERRADO');
      expect(claveSeccion(null)).toBe('CERRADO');
      expect(claveSeccion('OTRO')).toBe('CERRADO');
      expect(nombres(seccionesDeCatalogo([curso('sin estado')]))).toEqual([['sin estado']]);
      expect(seccionesDeCatalogo([curso('sin estado')])[0].clave).toBe('CERRADO');
    });
  });
});
