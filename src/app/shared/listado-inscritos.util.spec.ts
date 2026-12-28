import { LISTADO_FICTICIO, PERSONAS_FICTICIAS } from '../testing/listado-inscritos.fixture';
import {
  AVISO_DATOS_PERSONALES, claveGrupo, contenidoListado, errorDeListado, etiquetaGrupo, filtrarPersonas, grupoDeClave, lineaPersona, nombreArchivo,
  nombreSeguro, textoResumen,
} from './listado-inscritos.util';

const G1 = LISTADO_FICTICIO.grupos[0];
const G2 = LISTADO_FICTICIO.grupos[1];

describe('listado-inscritos.util', () => {
  it('etiqueta del grupo: "<nombre> · <horario>" y solo el nombre si no hay horario', () => {
    expect(etiquetaGrupo(G1)).toBe('Grupo 1 · Lunes y miércoles 4:00 p. m.');
    expect(etiquetaGrupo(G2)).toBe('Grupo 2');
  });

  it('la clave del grupo lleva año e iterable juntos; vacía = todos los grupos', () => {
    expect(claveGrupo(G1)).toBe('2026|1');
    expect(grupoDeClave(LISTADO_FICTICIO.grupos, '2026|2')).toBe(G2);
    expect(grupoDeClave(LISTADO_FICTICIO.grupos, '')).toBeNull();
    expect(grupoDeClave(LISTADO_FICTICIO.grupos, '1999|9')).toBeNull();
  });

  it('resumen: inscritos · atenciones · Hombres · Mujeres, con singular', () => {
    expect(textoResumen(LISTADO_FICTICIO.resumen)).toBe('6 inscritos · 16 atenciones · Hombres 3 · Mujeres 3');
    expect(textoResumen({ inscritos: 1, atenciones: 1, hombres: 0, mujeres: 1 })).toBe('1 inscrito · 1 atención · Hombres 0 · Mujeres 1');
  });

  it('debajo del nombre: "vínculo · programa", y "Sin programa" si es null o vacío', () => {
    expect(lineaPersona(PERSONAS_FICTICIAS[2])).toBe('Estudiante · Programa Ficticio A');
    expect(lineaPersona(PERSONAS_FICTICIAS[0])).toBe('Administrativo · Sin programa');
    expect(lineaPersona({ ...PERSONAS_FICTICIAS[0], programa: '  ' })).toBe('Administrativo · Sin programa');
  });

  describe('búsqueda por nombre', () => {
    it('no distingue mayúsculas ni tildes y conserva el orden recibido', () => {
      expect(filtrarPersonas(PERSONAS_FICTICIAS, 'ESTUDIANTE').map(p => p.nombreCompleto)).toEqual([
        'Estudiante Ficticio 01', 'Estudiante Ficticio 02', 'Estudiante Ficticio 03', 'Estudiante Ficticio 04']);
      expect(filtrarPersonas([{ ...PERSONAS_FICTICIAS[0], nombreCompleto: 'María Ñandú Pérez' }], 'maria nandu')).toHaveSize(1);
      expect(filtrarPersonas([{ ...PERSONAS_FICTICIAS[0], nombreCompleto: 'Maria Perez' }], 'MARÍA')).toHaveSize(1);
    });

    it('sin texto (o solo espacios) devuelve todo; sin coincidencias, nada; solo mira el nombre', () => {
      expect(filtrarPersonas(PERSONAS_FICTICIAS, '')).toHaveSize(6);
      expect(filtrarPersonas(PERSONAS_FICTICIAS, '   ')).toHaveSize(6);
      expect(filtrarPersonas(PERSONAS_FICTICIAS, 'zzz')).toHaveSize(0);
      expect(filtrarPersonas(PERSONAS_FICTICIAS, 'Programa')).toHaveSize(0);
    });
  });

  describe('nombres de archivo', () => {
    it('minúsculas, sin tildes, sin espacios ni caracteres especiales', () => {
      expect(nombreSeguro('Acondicionamiento físico / Nivel Básico (Ñ)')).toBe('acondicionamiento-fisico-nivel-basico-n');
      expect(nombreSeguro('  ../../etc\\passwd  ')).toBe('etc-passwd');
    });

    it('inscritos_<curso>_<grupo o todos>_<AAAA-MM>.<extensión>', () => {
      expect(nombreArchivo('Baloncesto masculino', null, '2026-11', 'pdf')).toBe('inscritos_baloncesto-masculino_todos_2026-11.pdf');
      expect(nombreArchivo('Baloncesto masculino', G1, '2026-11', 'xlsx')).toBe('inscritos_baloncesto-masculino_grupo-1_2026-11.xlsx');
      expect(nombreArchivo('???', null, '2026-11', 'pdf')).toBe('inscritos_curso_todos_2026-11.pdf');
    });
  });

  describe('contenido de las descargas', () => {
    const estado = { mes: '2026-11', grupo: null, busqueda: '', generado: '30/11/2026, 10:33 p. m.' };

    it('curso, deporte, categoría, público, grupo, mes, generación, resumen y aviso', () => {
      const c = contenidoListado(LISTADO_FICTICIO, PERSONAS_FICTICIAS, estado);
      expect(c).toEqual(jasmine.objectContaining({
        titulo: 'Listado de inscritos', curso: 'Baloncesto masculino', deporte: 'Baloncesto', categoria: 'Recreativo', publico: 'Toda la comunidad',
        grupo: 'Todos los grupos', mes: 'Noviembre de 2026', generado: '30/11/2026, 10:33 p. m.', busqueda: null, aviso: AVISO_DATOS_PERSONALES,
        resumen: '6 inscritos · 16 atenciones · Hombres 3 · Mujeres 3',
        archivoPdf: 'inscritos_baloncesto-masculino_todos_2026-11.pdf', archivoExcel: 'inscritos_baloncesto-masculino_todos_2026-11.xlsx',
      }));
    });

    it('cinco columnas, con "Sin programa" y las atenciones como texto', () => {
      const c = contenidoListado(LISTADO_FICTICIO, PERSONAS_FICTICIAS, estado);
      expect(c.cabecera).toEqual(['Nombre completo', 'Vínculo', 'Programa', 'Grupo', 'Atenciones']);
      expect(c.filas).toHaveSize(6);
      expect(c.filas[0]).toEqual(['Administrativo Ficticio 06', 'Administrativo', 'Sin programa', 'Grupo 2', '2']);
    });

    it('lleva exactamente lo visible: la búsqueda activa y el grupo elegido', () => {
      const visibles = filtrarPersonas(PERSONAS_FICTICIAS, ' docente ');
      const c = contenidoListado(LISTADO_FICTICIO, visibles, { ...estado, grupo: G2, busqueda: ' docente ' });
      expect(c.filas).toHaveSize(1);
      expect(c.busqueda).toBe('docente');
      expect(c.grupo).toBe('Grupo 2');
      expect(c.archivoPdf).toBe('inscritos_baloncesto-masculino_grupo-2_2026-11.pdf');
    });
  });

  describe('errores', () => {
    it('cada código tiene su mensaje y solo el genérico ofrece reintentar', () => {
      expect(errorDeListado(403).mensaje).toContain('No tiene permiso');
      expect(errorDeListado(404).mensaje).toContain('ya no existe');
      expect(errorDeListado(422).mensaje).toContain('no es válida');
      expect([403, 404, 422].every(s => !errorDeListado(s).reintentar)).toBeTrue();
      expect(errorDeListado(500).reintentar).toBeTrue();
      expect(errorDeListado(0).mensaje).toContain('Revise su conexión');
      expect(errorDeListado(undefined).reintentar).toBeTrue();
    });
  });
});
