import { nombreDePersona } from './nombre-persona.util';
import { LISTADO_FICTICIO } from '../testing/listado-inscritos.fixture';
import { contenidoListado } from './listado-inscritos.util';

describe('nombreDePersona', () => {
  it('todo en mayúsculas pasa a Nombre Propio', () => {
    expect(nombreDePersona('ANA MARÍA GÓMEZ')).toBe('Ana María Gómez');
  });

  it('todo en minúsculas pasa a Nombre Propio', () => {
    expect(nombreDePersona('pedro pablo pérez')).toBe('Pedro Pablo Pérez');
  });

  it('un nombre con mayúsculas y minúsculas mezcladas no se toca', () => {
    expect(nombreDePersona('Ana McDonald')).toBe('Ana McDonald');
    expect(nombreDePersona('Juan DE LA Cruz')).toBe('Juan DE LA Cruz');
    expect(nombreDePersona('estudiante Ficticio 01')).toBe('estudiante Ficticio 01');
  });

  it('las partículas de, del, la, las, los, y, e van en minúscula salvo al inicio', () => {
    expect(nombreDePersona('JUAN DE LA CRUZ DEL RÍO')).toBe('Juan de la Cruz del Río');
    expect(nombreDePersona('MARÍA DE LOS ÁNGELES Y LAS FLORES E HIJOS')).toBe('María de los Ángeles y las Flores e Hijos');
    expect(nombreDePersona('DE LA ROSA PÉREZ')).toBe('De la Rosa Pérez');
  });

  it('conserva tildes y la ñ', () => {
    expect(nombreDePersona('NÚÑEZ PEÑA JOSÉ')).toBe('Núñez Peña José');
    expect(nombreDePersona('ñandú álvarez')).toBe('Ñandú Álvarez');
  });

  it('nombres compuestos con guion o apóstrofo', () => {
    expect(nombreDePersona('MARÍA-JOSÉ O\'BRIEN')).toBe('María-José O\'Brien');
  });

  it('espacios sobrantes, vacío, nulo y sin letras', () => {
    expect(nombreDePersona('  ANA   GÓMEZ ')).toBe('Ana   Gómez');
    expect(nombreDePersona('')).toBe('');
    expect(nombreDePersona(null)).toBe('');
    expect(nombreDePersona(undefined)).toBe('');
    expect(nombreDePersona('123')).toBe('123');
  });

  it('el contenido de las descargas (PDF y Excel) usa los nombres ya normalizados, sin cambiar el orden', () => {
    const personas = [
      { nombreCompleto: 'ESTUDIANTE FICTICIO 02', vinculo: 'Estudiante', programa: null, grupo: 'Grupo 1', atenciones: 1 },
      { nombreCompleto: 'docente ficticio de la 01', vinculo: 'Docente', programa: null, grupo: 'Grupo 1', atenciones: 2 },
      { nombreCompleto: 'Administrativo Ficticio 03', vinculo: 'Administrativo', programa: null, grupo: 'Grupo 2', atenciones: 0 },
    ];
    const c = contenidoListado(LISTADO_FICTICIO, personas, { mes: '2026-11', grupo: null, busqueda: '', generado: 'x' });
    expect(c.filas.map(f => f[0])).toEqual(['Estudiante Ficticio 02', 'Docente Ficticio de la 01', 'Administrativo Ficticio 03']);
  });
});
