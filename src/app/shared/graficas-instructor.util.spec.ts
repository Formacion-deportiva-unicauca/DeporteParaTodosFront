import { PorInstructorDTO, SubtotalResumenDTO } from '../Models/DTOs/resumen-deporte-instructor-dto';
import { RESUMEN_FICTICIO } from '../testing/resumen-instructor.fixture';
import { COLOR_GENERO_PANTALLA, COLOR_VINCULO_PANTALLA } from './graficas-mes.util';
import {
  COLOR_ASISTENTES, COLOR_INSCRITOS, COLOR_INSTRUCTOR, COLOR_SIN_INSTRUCTOR, MAXIMO_BARRAS, NOMBRE_SIN_INSTRUCTOR, datosAsistencia, datosInstructores,
} from './graficas-instructor.util';

/** Datos ficticios. */
const conteo = (total: number) => ({ hombres: total, mujeres: 0, total });
const sub = (deporte: string, inscritos: number, asistentes: number): SubtotalResumenDTO => ({
  deporte, cursosOfertados: 1, inscritos: conteo(inscritos), atenciones: conteo(inscritos * 2), asistentes: conteo(asistentes), porVinculo: [],
});
const instr = (nombre: string, cursos: number, atenciones: number): PorInstructorDTO => ({
  instructor: nombre, cursosOfertados: cursos, inscritos: conteo(1), atenciones: conteo(atenciones), asistentes: conteo(1), porVinculo: [], deportes: [],
});

describe('graficas-instructor.util', () => {
  describe('colores', () => {
    it('son tokens, sin naranja, y los de Inscritos y Asistentes no son de género ni de vínculo', () => {
      const propios = [COLOR_INSCRITOS, COLOR_ASISTENTES, COLOR_INSTRUCTOR, COLOR_SIN_INSTRUCTOR];
      const otros = [...Object.values(COLOR_GENERO_PANTALLA), ...Object.values(COLOR_VINCULO_PANTALLA)];
      expect(propios.every(c => /^var\(--color-[a-z0-9-]+\)$/.test(c))).toBeTrue();
      expect(propios.filter(c => /ed7d31|error|ec6c1f|orange|naranja/i.test(c))).toHaveSize(0);
      expect([COLOR_INSCRITOS, COLOR_ASISTENTES].filter(c => otros.includes(c))).toHaveSize(0);
      expect(COLOR_INSCRITOS).not.toBe(COLOR_ASISTENTES);
    });
  });

  describe('datosAsistencia', () => {
    it('una barra por deporte con inscritos, asistentes del backend y porcentaje al final', () => {
      const d = datosAsistencia(RESUMEN_FICTICIO.subtotalesPorDeporte);
      const baloncesto = d.barras.find(b => b.deporte === 'Baloncesto')!;
      expect(baloncesto.inscritos).toBe(5);
      expect(baloncesto.asistentes).toBe(4);
      expect(baloncesto.porcentaje).toBe(80);
      expect(baloncesto.etiqueta).toBe('Baloncesto: 5 inscritos, 4 asistentes, asistencia del 80 %');
    });

    it('ordena por inscritos de mayor a menor (empates por nombre) y escala todo a la barra más larga', () => {
      const d = datosAsistencia([sub('Tenis', 4, 2), sub('Ajedrez', 10, 9), sub('Atletismo', 4, 4)]);
      expect(d.barras.map(b => b.deporte)).toEqual(['Ajedrez', 'Atletismo', 'Tenis']);
      expect(d.barras[0].fraccionInscritos).toBe(1);
      expect(d.barras[0].fraccionAsistentes).toBeCloseTo(0.9);
      expect(d.barras[2].fraccionInscritos).toBeCloseTo(0.4);
    });

    it('no recalcula los asistentes: usa tal cual los del backend, aunque superen a los inscritos', () => {
      const d = datosAsistencia([sub('Ajedrez', 3, 5)]);
      expect(d.barras[0].asistentes).toBe(5);
      expect(d.barras[0].porcentaje).toBe(167);
      expect(d.barras[0].fraccionAsistentes).toBe(1);
    });

    it('con más de 10 deportes muestra 10 y lo avisa', () => {
      const lista = Array.from({ length: 13 }, (_, i) => sub(`Deporte ${String(i).padStart(2, '0')}`, 20 - i, 5));
      const d = datosAsistencia(lista);
      expect(d.barras).toHaveSize(MAXIMO_BARRAS);
      expect(d.barras[0].deporte).toBe('Deporte 00');
      expect(d.nota).toBe('Mostrando los 10 deportes con más inscritos de 13.');
    });

    it('los deportes sin inscritos quedan fuera y una nota dice cuántos', () => {
      const uno = datosAsistencia([sub('Ajedrez', 3, 2), sub('Tenis', 0, 0)]);
      expect(uno.barras.map(b => b.deporte)).toEqual(['Ajedrez']);
      expect(uno.notaSinInscritos).toBe('1 deporte sin inscritos no se muestra.');
      const dos = datosAsistencia([sub('Ajedrez', 3, 2), sub('Tenis', 0, 0), sub('Natación', 0, 0)]);
      expect(dos.notaSinInscritos).toBe('2 deportes sin inscritos no se muestran.');
      expect(dos.nota).toBe('');
    });

    it('casos borde: un solo deporte, ninguno con inscritos y sin datos', () => {
      expect(datosAsistencia([sub('Ajedrez', 4, 4)]).barras).toHaveSize(1);
      const sinInscritos = datosAsistencia([sub('Ajedrez', 0, 0)]);
      expect(sinInscritos.barras).toHaveSize(0);
      expect(sinInscritos.notaSinInscritos).toContain('1 deporte');
      expect(datosAsistencia([]).barras).toHaveSize(0);
      expect(datosAsistencia(null).barras).toHaveSize(0);
      expect(datosAsistencia(undefined).notaSinInscritos).toBe('');
    });
  });

  describe('datosInstructores', () => {
    it('cursos ofertados y atenciones por instructor, con el nombre en formato Nombre Propio', () => {
      const d = datosInstructores(RESUMEN_FICTICIO.porInstructor);
      expect(d.barras.map(b => b.nombre)).toEqual(['Instructor Ficticio Uno', 'Instructor Ficticio Dos', NOMBRE_SIN_INSTRUCTOR]);
      expect(d.barras[0].texto).toBe('3 cursos · 17 atenciones');
      expect(d.barras[1].texto).toBe('1 curso · 10 atenciones');
    });

    it('"Sin instructor" va al final, en gris y con "N cursos sin instructor registrado"', () => {
      const d = datosInstructores([instr('Sin instructor', 9, 4), instr('Instructor Ficticio Uno', 2, 6)]);
      const ultima = d.barras[d.barras.length - 1];
      expect(ultima.sinInstructor).toBeTrue();
      expect(ultima.nombre).toBe('Sin instructor');
      expect(ultima.texto).toBe('9 cursos sin instructor registrado · 4 atenciones');
      expect(d.barras[0].sinInstructor).toBeFalse();
      expect(datosInstructores([instr('Sin instructor', 1, 0)]).barras[0].texto).toContain('1 curso sin instructor registrado');
    });

    it('top 10 por cursos (empates por atenciones y nombre) y "Sin instructor" no cuenta dentro del top', () => {
      const lista = [...Array.from({ length: 12 }, (_, i) => instr(`Instructor Ficticio ${String(i).padStart(2, '0')}`, 12 - i, 5)), instr('Sin instructor', 1, 0)];
      const d = datosInstructores(lista);
      expect(d.barras).toHaveSize(11);
      expect(d.barras[0].nombre).toBe('Instructor Ficticio 00');
      expect(d.barras[9].nombre).toBe('Instructor Ficticio 09');
      expect(d.barras[10].sinInstructor).toBeTrue();
      expect(d.nota).toBe('Mostrando los 10 instructores con más cursos ofertados de 12.');
    });

    it('casos borde: "Sin instructor" solo, un registro sin nombre, sin instructores', () => {
      const solo = datosInstructores([instr('Sin instructor', 3, 7)]);
      expect(solo.barras).toHaveSize(1);
      expect(solo.barras[0].fraccion).toBe(1);
      expect(solo.nota).toBe('');
      const sinNombre = datosInstructores([instr('  ', 2, 1), instr('Sin instructor', 1, 1)]);
      expect(sinNombre.barras).toHaveSize(1);
      expect(sinNombre.barras[0].cursos).toBe(3);
      expect(datosInstructores([]).barras).toHaveSize(0);
      expect(datosInstructores(null).barras).toHaveSize(0);
    });

    it('el resumen para lectores de pantalla lleva todos los nombres completos', () => {
      expect(datosInstructores(RESUMEN_FICTICIO.porInstructor).resumen)
        .toContain('Instructor Ficticio Uno: 3 cursos · 17 atenciones; Instructor Ficticio Dos: 1 curso · 10 atenciones');
    });
  });
});
