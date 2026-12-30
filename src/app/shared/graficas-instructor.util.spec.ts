import { PorInstructorDTO, SubtotalResumenDTO } from '../Models/DTOs/resumen-deporte-instructor-dto';
import { RESUMEN_FICTICIO } from '../testing/resumen-instructor.fixture';
import { COLOR_GENERO_PANTALLA, COLOR_VINCULO_PANTALLA } from './graficas-mes.util';
import {
  COLOR_INSTRUCTOR, COLOR_PISTA, COLOR_RELLENO, COLOR_SIN_INSTRUCTOR, MAXIMO_BARRAS, NOMBRE_SIN_INSTRUCTOR, datosAsistencia, datosInstructores,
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
    it('son tokens, sin naranja, sin el morado ni el cian de antes; el relleno es el primario y la pista un tonal claro', () => {
      const propios = [COLOR_PISTA, COLOR_RELLENO, COLOR_INSTRUCTOR, COLOR_SIN_INSTRUCTOR];
      expect(propios.every(c => /^var\(--color-[a-z0-9-]+\)$/.test(c))).toBeTrue();
      expect(propios.filter(c => /ed7d31|error|ec6c1f|orange|naranja/i.test(c))).toHaveSize(0);
      expect([COLOR_PISTA, COLOR_RELLENO].filter(c => /pdi-4|pdi-5/.test(c))).toHaveSize(0);
      expect(COLOR_RELLENO).toBe('var(--color-primario)');
      expect(COLOR_PISTA).toBe('var(--color-tonal-95)');
      expect(COLOR_PISTA).not.toBe(COLOR_RELLENO);
    });
  });

  describe('datosAsistencia', () => {
    it('una barra por deporte con inscritos, asistentes del backend, porcentaje y texto "A de B"', () => {
      const d = datosAsistencia(RESUMEN_FICTICIO.subtotalesPorDeporte);
      const baloncesto = d.barras.find(b => b.deporte === 'Baloncesto')!;
      expect(baloncesto.inscritos).toBe(5);
      expect(baloncesto.asistentes).toBe(4);
      expect(baloncesto.porcentaje).toBe(80);
      expect(baloncesto.textoDetalle).toBe('· 4 de 5');
      expect(baloncesto.etiqueta).toBe('Baloncesto: 4 de 5 inscritos asistieron, 80 por ciento');
    });

    it('orden por defecto: más inscritos de mayor a menor (empates por nombre); la pista se escala al deporte con más inscritos', () => {
      const d = datosAsistencia([sub('Tenis', 4, 2), sub('Ajedrez', 10, 9), sub('Atletismo', 4, 4)]);
      expect(d.barras.map(b => b.deporte)).toEqual(['Ajedrez', 'Atletismo', 'Tenis']);
      expect(d.barras[0].fraccionPista).toBe(1);
      expect(d.barras[2].fraccionPista).toBeCloseTo(0.4);
      expect(d.barras[0].fraccionRelleno).toBeCloseTo(0.9);
      expect(d.barras[1].fraccionRelleno).toBe(1);
    });

    it('menor asistencia: porcentaje de menor a mayor y, en empate, más inscritos primero (luego nombre)', () => {
      const d = datosAsistencia([sub('Ajedrez', 10, 9), sub('Tenis', 4, 2), sub('Pesas', 8, 4), sub('Atletismo', 6, 3), sub('Yoga', 6, 3), sub('Boxeo', 5, 0)], 'asistencia');
      expect(d.barras.map(b => b.deporte)).toEqual(['Boxeo', 'Pesas', 'Atletismo', 'Yoga', 'Tenis', 'Ajedrez']);
      expect(d.barras.map(b => b.porcentaje)).toEqual([0, 50, 50, 50, 50, 90]);
    });

    it('menor asistencia ordena por el porcentaje que se ve (redondeado)', () => {
      const d = datosAsistencia([sub('Uno', 3, 1), sub('Dos', 200, 67)], 'asistencia');
      expect(d.barras.map(b => b.porcentaje)).toEqual([33, 34]);
      expect(d.barras.map(b => b.deporte)).toEqual(['Uno', 'Dos']);
      const igual = datosAsistencia([sub('Uno', 3, 1), sub('Dos', 300, 100)], 'asistencia');
      expect(igual.barras.map(b => b.deporte)).toEqual(['Dos', 'Uno']);
    });

    it('cambiar el orden no cambia las cifras ni cuáles deportes se muestran', () => {
      const lista = Array.from({ length: 12 }, (_, i) => sub(`Deporte ${String(i).padStart(2, '0')}`, 20 - i, i));
      const a = datosAsistencia(lista, 'inscritos');
      const b = datosAsistencia(lista, 'asistencia');
      expect(b.barras.map(x => x.deporte).sort()).toEqual(a.barras.map(x => x.deporte).sort());
      expect(b.barras[0].deporte).toBe('Deporte 00');
      expect(b.nota).toBe(a.nota);
    });

    it('asistentes mayores que inscritos: el relleno se limita al 100 % de la pista y el texto muestra el valor real', () => {
      const d = datosAsistencia([sub('Ajedrez', 3, 5)]);
      expect(d.barras[0].asistentes).toBe(5);
      expect(d.barras[0].porcentaje).toBe(167);
      expect(d.barras[0].fraccionRelleno).toBe(1);
      expect(d.barras[0].textoDetalle).toBe('· 5 de 3');
    });

    it('porcentaje redondeado a entero y deporte con 0 asistentes', () => {
      expect(datosAsistencia([sub('Uno', 3, 1)]).barras[0].porcentaje).toBe(33);
      expect(datosAsistencia([sub('Uno', 3, 2)]).barras[0].porcentaje).toBe(67);
      expect(datosAsistencia([sub('Uno', 10, 1)]).barras[0].textoDetalle).toBe('· 1 de 10');
      const cero = datosAsistencia([sub('Pesas', 7, 0)]).barras[0];
      expect(cero.porcentaje).toBe(0);
      expect(cero.fraccionRelleno).toBe(0);
      expect(cero.etiqueta).toBe('Pesas: 0 de 7 inscritos asistieron, 0 por ciento');
    });

    it('el aria-label con un solo inscrito va en singular', () => {
      expect(datosAsistencia([sub('Pesas', 1, 1)]).barras[0].etiqueta).toBe('Pesas: 1 de 1 inscrito asistieron, 100 por ciento');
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
