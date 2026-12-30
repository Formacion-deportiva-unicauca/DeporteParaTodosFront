import { FiltrosReporte, ReporteMensualDTO } from '../Models/DTOs/reporte-mensual-dto';
import {
  etiquetaVinculoPlural,
  CUALQUIER_PUBLICO, datosBarrasPorCurso, datosBarrasPorVinculo, datosDonaGenero, estadoDelReporte, etiquetaDirigidoA, etiquetaMes, fechaDeGeneracion,
  AVISO_COMBINACION, combinacionImposible, filtrosQuitablesQueVacian, fraseDeResumen, lineaDeFiltros, mesDeAnio, sinFiltro,
  filtrosEnTexto, filtrosVacios, formatoNumero, formatoPorcentaje, hayFiltros, mesActual, mesInicial, mesesDisponibles, nombrePublico, resumenGrafica,
  valorDeFila,
} from './reporte-mensual.util';
import { contenidoExportable } from './reporte-mensual-exportar.util';

const reporte = (extra: Partial<ReporteMensualDTO> = {}): ReporteMensualDTO => ({
  anio: 2026, mes: 10, filtros: null,
  filas: [
    { modalidad: 'Seleccionado', curso: 'Voleibol', disciplina: 'Voleibol', publico: 'MIXTO', inscritosHombres: 8, inscritosMujeres: 12, inscritosTotal: 20,
      atencionesHombres: 30, atencionesMujeres: 50, atencionesTotal: 80 },
    { modalidad: 'Recreativo', curso: 'Natación', disciplina: 'Natacion', publico: 'ESTUDIANTE', inscritosHombres: 5, inscritosMujeres: 5, inscritosTotal: 10,
      atencionesHombres: 10, atencionesMujeres: 20, atencionesTotal: 30 },
  ],
  totales: { inscritosHombres: 13, inscritosMujeres: 17, inscritosTotal: 30, atencionesHombres: 40, atencionesMujeres: 70, atencionesTotal: 110,
    personasDistintasInscritas: 28, personasDistintasAtendidas: 25 },
  porVinculo: [{ vinculo: 'Estudiante', inscritos: 20, atenciones: 80 }, { vinculo: 'Docente', inscritos: 10, atenciones: 30 }],
  calidad: { clasesSinConfirmar: 2, atencionesSinInscripcion: 1 },
  detallePorDeporte: [], totalGeneral: null,
  ...extra,
});

describe('reporte-mensual.util', () => {
  describe('formato es-CO', () => {
    it('separa los miles con punto y trata null como 0', () => {
      expect(formatoNumero(1234567)).toBe('1.234.567');
      expect(formatoNumero(12)).toBe('12');
      expect(formatoNumero(null)).toBe('0');
    });
    it('porcentaje con coma decimal y sin dividir por cero', () => {
      expect(formatoPorcentaje(1, 4)).toBe('25,0 %');                  // siempre un decimal
      expect(formatoPorcentaje(1, 8)).toBe('12,5 %');
      expect(formatoPorcentaje(0, 0)).toBe('—');
    });
    it('etiquetas de mes en español con mayúscula inicial', () => {
      expect(etiquetaMes('2026-10')).toBe('Octubre de 2026');
      expect(etiquetaMes('2026-01')).toBe('Enero de 2026');
    });
    it('la fecha de generación está en español y en la zona de Bogotá', () => {
      // 2026-11-20 02:30 UTC = 19 de noviembre, 21:30 en Bogotá.
      const texto = fechaDeGeneracion(new Date('2026-11-20T02:30:00Z'));
      expect(texto).toContain('19/11/2026');
      expect(texto).toContain('9:30');
    });
    it('el público del curso en palabras', () => {
      expect(nombrePublico('ESTUDIANTE')).toBe('Estudiantes');
      expect(nombrePublico('FUNCIONARIO')).toBe('Funcionarios');
      expect(nombrePublico('MIXTO')).toBe('Toda la comunidad');
      expect(nombrePublico(null)).toBe('Sin dato');
    });
  });

  describe('meses', () => {
    it('el mes actual es el de Bogotá: a las 23:59 del 31 de octubre sigue siendo octubre, a las 00:00 ya es noviembre', () => {
      expect(mesActual(new Date('2026-11-01T04:59:59Z'))).toBe('2026-10');
      expect(mesActual(new Date('2026-11-01T05:00:00Z'))).toBe('2026-11');
    });
    it('el selector empieza en el primer mes con datos y llega hasta el mes actual, del más reciente al más antiguo', () => {
      expect(mesesDisponibles('2026-09', '2026-11').map(m => m.valor)).toEqual(['2026-11', '2026-10', '2026-09']);
      expect(mesesDisponibles('2025-11', '2026-02').map(m => m.valor)).toEqual(['2026-02', '2026-01', '2025-12', '2025-11']);
      expect(mesesDisponibles('2026-09', '2026-11')[2].etiqueta).toBe('Sep. 2026');   // año completo, corto para que quepa en el selector
    });
    it('sin datos (o con un primer mes futuro) solo ofrece el mes actual', () => {
      expect(mesesDisponibles(null, '2026-11').map(m => m.valor)).toEqual(['2026-11']);
      expect(mesesDisponibles('2027-03', '2026-11').map(m => m.valor)).toEqual(['2026-11']);
    });
    it('abre en el mes anterior si ya hay datos desde entonces; si no, en el primer mes con datos', () => {
      expect(mesInicial('2026-09', '2026-11')).toBe('2026-10');
      expect(mesInicial('2026-10', '2026-11')).toBe('2026-10');
      expect(mesInicial('2026-11', '2026-11')).toBe('2026-11');
      expect(mesInicial(null, '2026-11')).toBe('2026-11');
      expect(mesInicial('2025-12', '2026-01')).toBe('2025-12');
    });
  });

  describe('etiquetaVinculoPlural', () => {
    it('pone en plural los cuatro vínculos y deja Funcionarios y Sin vínculo tal cual', () => {
      expect(['Estudiante', 'Docente', 'Administrativo', 'Contratista', 'Funcionarios', 'Sin vínculo'].map(etiquetaVinculoPlural))
        .toEqual(['Estudiantes', 'Docentes', 'Administrativos', 'Contratistas', 'Funcionarios', 'Sin vínculo']);
    });
  });

  describe('filtros', () => {
    it('sin filtros salvo el mes: no hay filtros; con cualquiera, sí', () => {
      expect(hayFiltros(filtrosVacios('2026-10'))).toBeFalse();
      for (const extra of [{ disciplina: 'Voleibol' }, { modalidad: 'Semillero' }, { publico: 'MIXTO' },
        { agruparFuncionarios: true }, { genero: 'F' }, { facultad: 'Ingeniería' }]) {
        expect(hayFiltros({ ...filtrosVacios('2026-10'), ...extra })).withContext(JSON.stringify(extra)).toBeTrue();
      }
    });
    it('los filtros activos en texto legible (para las etiquetas y el encabezado del archivo)', () => {
      const f: FiltrosReporte = { ...filtrosVacios('2026-10'), disciplina: 'Voleibol', publico: 'FUNCIONARIO',
        genero: 'F', facultad: 'Ingeniería', agruparFuncionarios: true };
      expect(filtrosEnTexto(f)).toEqual([
        { nombre: 'Mes', valor: 'Octubre de 2026' }, { nombre: 'Deporte', valor: 'Voleibol', clave: 'disciplina' },
        { nombre: 'Dirigido a', valor: 'Solo para funcionarios', clave: 'publico' },
        { nombre: 'Agrupado', valor: 'Funcionarios (docentes, administrativos y contratistas)', clave: 'agrupar' },
        { nombre: 'Género', valor: 'Mujeres', clave: 'genero' }, { nombre: 'Facultad', valor: 'Ingeniería', clave: 'facultad' },
      ]);
      expect(filtrosEnTexto(filtrosVacios('2026-10'))).toHaveSize(1);
      expect(filtrosEnTexto(f).map(x => x.nombre)).not.toContain('Vínculo');
    });

    it('los valores por defecto ("Todas", "Cualquier público") no son filtros ni etiquetas', () => {
      const porDefecto = filtrosVacios('2026-10');
      expect(porDefecto.modalidad).toBe('');
      expect(porDefecto.publico).toBe('');
      expect(hayFiltros(porDefecto)).toBeFalse();
      expect(filtrosEnTexto(porDefecto)).toEqual([{ nombre: 'Mes', valor: 'Octubre de 2026' }]);
    });

    it('curso y programa entran en las etiquetas y en los filtros activos', () => {
      const f: FiltrosReporte = { ...filtrosVacios('2026-10'), curso: { categoria: 'Recreativo', curso: 'Ajedrez funcionarios' }, facultad: 'Ingeniería', programa: 'Programa ficticio' };
      expect(filtrosEnTexto(f)).toEqual([
        { nombre: 'Mes', valor: 'Octubre de 2026' }, { nombre: 'Curso', valor: 'Ajedrez funcionarios (Recreativo)', clave: 'curso' },
        { nombre: 'Facultad', valor: 'Ingeniería', clave: 'facultad' }, { nombre: 'Programa', valor: 'Programa ficticio', clave: 'programa' }]);
      expect(hayFiltros(f)).toBeTrue();
      expect(hayFiltros({ ...filtrosVacios('2026-10'), curso: { categoria: 'A', curso: 'B' } })).toBeTrue();
    });

    it('la categoría y el deporte llevan sus nombres nuevos', () => {
      const f = { ...filtrosVacios('2026-12'), disciplina: 'Baloncesto', modalidad: 'Recreativo' };
      expect(filtrosEnTexto(f)).toEqual([
        { nombre: 'Mes', valor: 'Diciembre de 2026' }, { nombre: 'Deporte', valor: 'Baloncesto', clave: 'disciplina' }, { nombre: 'Categoría', valor: 'Recreativo', clave: 'modalidad' }]);
    });

    it('"Dirigido a": cada valor tiene su texto y el vacío es "Cualquier público"', () => {
      expect(etiquetaDirigidoA('ESTUDIANTE')).toBe('Solo para estudiantes');
      expect(etiquetaDirigidoA('FUNCIONARIO')).toBe('Solo para funcionarios');
      expect(etiquetaDirigidoA('MIXTO')).toBe('Abierto a toda la comunidad');
      expect(etiquetaDirigidoA('')).toBe(CUALQUIER_PUBLICO);
      expect(etiquetaDirigidoA(null)).toBe('Cualquier público');
    });

    describe('quitar filtros y mensajes', () => {
      const base = filtrosVacios('2026-10');
      const todos: FiltrosReporte = { ...base, disciplina: 'Voleibol', modalidad: 'Semillero', publico: 'MIXTO', genero: 'F', facultad: 'Ingeniería',
        programa: 'Programa ficticio A', curso: { categoria: 'Semillero', curso: 'Voleibol mixto' } };

      it('el mes no tiene clave: no se puede quitar', () => {
        expect(filtrosEnTexto(base)[0].clave).toBeUndefined();
      });

      it('sinFiltro quita solo ese filtro; quitar la facultad quita también el programa', () => {
        expect(sinFiltro(todos, 'genero')).toEqual({ ...todos, genero: '' });
        expect(sinFiltro(todos, 'curso')).toEqual({ ...todos, curso: null });
        expect(sinFiltro(todos, 'publico').publico).toBe('');
        expect(sinFiltro(todos, 'facultad')).toEqual({ ...todos, facultad: '', programa: '' });
        expect(sinFiltro(todos, 'programa')).toEqual({ ...todos, programa: '' });
        expect(sinFiltro({ ...base, agruparFuncionarios: true }, 'agrupar').agruparFuncionarios).toBeFalse();
        expect(sinFiltro(todos, 'disciplina').mes).toBe('2026-10');
      });

      it('los botones del vacío: solo filtros que pueden causarlo, en orden, sin mes ni agrupar', () => {
        expect(filtrosQuitablesQueVacian(todos).map(f => f.nombre)).toEqual(['Curso', 'Facultad', 'Programa', 'Género', 'Dirigido a', 'Deporte', 'Categoría']);
        expect(filtrosQuitablesQueVacian({ ...base, agruparFuncionarios: true })).toEqual([]);
        expect(filtrosQuitablesQueVacian(base)).toEqual([]);
      });

      it('la línea de filtros nombra los activos y no el mes', () => {
        expect(lineaDeFiltros({ ...base, genero: 'F', facultad: 'Ingeniería' })).toBe('Género: Mujeres · Facultad: Ingeniería');
        expect(lineaDeFiltros(base)).toBe('');
      });

      it('combinación imposible: facultad o programa con "Dirigido a" solo de funcionarios', () => {
        expect(combinacionImposible({ publico: 'FUNCIONARIO', facultad: 'Ingeniería', programa: '' })).toBeTrue();
        expect(combinacionImposible({ publico: 'FUNCIONARIO', facultad: '', programa: 'Programa ficticio A' })).toBeTrue();
        expect(combinacionImposible({ publico: 'FUNCIONARIO', facultad: '', programa: '' })).toBeFalse();
        expect(combinacionImposible({ publico: 'ESTUDIANTE', facultad: 'Ingeniería', programa: '' })).toBeFalse();
        expect(combinacionImposible({ publico: 'MIXTO', facultad: 'Ingeniería', programa: '' })).toBeFalse();
        expect(combinacionImposible({ publico: '', facultad: 'Ingeniería', programa: '' })).toBeFalse();
        expect(AVISO_COMBINACION).toContain('administrativos y contratistas');
      });

      it('la frase de resumen usa los totales que recibe y escribe el mes en letras', () => {
        expect(mesDeAnio('2026-10')).toBe('octubre de 2026');
        expect(fraseDeResumen({ inscritosTotal: 1234, atencionesTotal: 5678 }, '2026-10')).toBe('Mostrando 1.234 inscritos y 5.678 atenciones de octubre de 2026');
        expect(fraseDeResumen({ inscritosTotal: 1, atencionesTotal: 1 }, '2026-03')).toBe('Mostrando 1 inscrito y 1 atención de marzo de 2026');
        expect(fraseDeResumen(null, '2026-03')).toBe('Mostrando 0 inscritos y 0 atenciones de marzo de 2026');
      });
    });

    it('el estado vacío distingue "sin datos del mes" de "sin resultado por filtros" como antes', () => {
      const sinNada = reporte({ filas: [], totales: null });
      expect(estadoDelReporte(sinNada, filtrosVacios('2026-10'))).toBe('sinDatosDelMes');
      expect(estadoDelReporte(sinNada, { ...filtrosVacios('2026-10'), modalidad: 'Semillero' })).toBe('vacioPorFiltros');
      expect(estadoDelReporte(sinNada, { ...filtrosVacios('2026-10'), publico: 'MIXTO' })).toBe('vacioPorFiltros');
    });
  });

  describe('estado del reporte', () => {
    const vacio = reporte({ filas: [], totales: { inscritosHombres: 0, inscritosMujeres: 0, inscritosTotal: 0, atencionesHombres: 0, atencionesMujeres: 0,
      atencionesTotal: 0, personasDistintasInscritas: 0, personasDistintasAtendidas: 0 } });
    it('con datos: listo', () => expect(estadoDelReporte(reporte(), filtrosVacios('2026-10'))).toBe('listo'));
    it('vacío sin filtros: no hay datos del mes', () => expect(estadoDelReporte(vacio, filtrosVacios('2026-10'))).toBe('sinDatosDelMes'));
    it('vacío con algún filtro: vacío por filtros', () =>
      expect(estadoDelReporte(vacio, { ...filtrosVacios('2026-10'), genero: 'M' })).toBe('vacioPorFiltros'));
    it('sin totales (respuesta mínima) tampoco falla', () =>
      expect(estadoDelReporte(reporte({ filas: [], totales: null }), filtrosVacios('2026-10'))).toBe('sinDatosDelMes'));
  });

  describe('datos de las gráficas', () => {
    it('barras por curso: hombres y mujeres de la medida elegida', () => {
      expect(datosBarrasPorCurso(reporte(), 'atenciones')[0]).toEqual({ name: 'Voleibol', series: [{ name: 'Hombres', value: 30 }, { name: 'Mujeres', value: 50 }] });
      expect(datosBarrasPorCurso(reporte(), 'inscritos')[1].series).toEqual([{ name: 'Hombres', value: 5 }, { name: 'Mujeres', value: 5 }]);
    });
    it('dona por género y barras por vínculo concilian con los totales', () => {
      const g = datosDonaGenero(reporte(), 'atenciones');
      expect(g.reduce((s, d) => s + d.value, 0)).toBe(110);
      expect(datosDonaGenero(reporte(), 'inscritos')).toEqual([{ name: 'Hombres', value: 13 }, { name: 'Mujeres', value: 17 }]);
      expect(datosBarrasPorVinculo(reporte(), 'atenciones')).toEqual([{ name: 'Estudiante', value: 80 }, { name: 'Docente', value: 30 }]);
      expect(datosDonaGenero(reporte({ totales: null }), 'atenciones')).toEqual([]);
    });
    it('el texto para lectores de pantalla dice lo mismo que la tabla', () => {
      expect(resumenGrafica([{ name: 'Hombres', value: 1234 }, { name: 'Mujeres', value: 5 }])).toBe('Hombres: 1.234; Mujeres: 5');
    });
    it('valorDeFila', () => {
      expect(valorDeFila(reporte().filas[0], 'inscritos')).toEqual({ hombres: 8, mujeres: 12, total: 20 });
    });
  });

  describe('contenido exportable (PDF)', () => {
    const datos = { generado: '19/11/2026, 3:30 p. m.', usuario: 'Ana Ruiz', medida: 'atenciones' as const };

    it('lleva periodo, quién y cuándo, filtros en lenguaje claro, indicadores, filas, totales y calidad', () => {
      const f: FiltrosReporte = { ...filtrosVacios('2026-10'), genero: 'F', facultad: 'Ingeniería' };
      const c = contenidoExportable(reporte(), f, datos);
      expect(c.periodo).toBe('octubre de 2026');
      expect(c.generado).toContain('19/11/2026');
      expect(c.generadoPor).toBe('Ana Ruiz');
      expect(c.filtros).toBe('Género: Mujeres; Facultad: Ingeniería');
      const conNombresNuevos = contenidoExportable(reporte(), { ...f, disciplina: 'Voleibol', modalidad: 'Semillero', publico: 'MIXTO' }, datos);
      expect(conNombresNuevos.filtros).toContain('Deporte: Voleibol');
      expect(conNombresNuevos.filtros).toContain('Categoría: Semillero');
      expect(conNombresNuevos.filtros).toContain('Dirigido a: Abierto a toda la comunidad');
      expect(conNombresNuevos.filtros).not.toMatch(/Disciplina|Modalidad|Público del curso/);
      expect(c.indicadores.map(i => [i.etiqueta, i.valor])).toEqual([
        ['Inscritos del mes', '30'], ['Atenciones', '110'], ['Personas atendidas', '25'], ['Personas inscritas', '28']]);
      expect(c.cabecera.length).toBe(9);
      expect(c.filas[0]).toEqual(['Seleccionado', 'Voleibol', 'Toda la comunidad', '8', '12', '20', '30', '50', '80']);
      expect(c.pie).toEqual(['Total', '', '', '13', '17', '30', '40', '70', '110']);
      expect(c.calidad.conAlertas).toBeTrue();
      expect(c.calidad.texto).toContain('2 clases del mes sin confirmar');
      expect(c.calidad.texto).toContain('1 atención de una persona sin inscripción');
      expect(c.definiciones).toContain('Atención = una asistencia presente');
      expect(c.definiciones).toContain('Administrativos y contratistas no tienen facultad registrada');
    });

    it('sin filtros ni nombre de usuario: lo dice; los porcentajes por género tienen un decimal', () => {
      const c = contenidoExportable(reporte(), filtrosVacios('2026-10'), { ...datos, usuario: ' ' });
      expect(c.filtros).toBe('ninguno (todos los cursos)');
      expect(c.generadoPor).toBe('[Nombre del coordinador]');
      expect(c.genero.map(g => g.porcentaje)).toEqual(['36,4 %', '63,6 %']);
      expect(c.definiciones).not.toContain('facultad');
    });

    it('las gráficas usan la medida elegida', () => {
      const c = contenidoExportable(reporte(), filtrosVacios('2026-10'), { ...datos, medida: 'inscritos' });
      expect(c.medida).toBe('Inscritos');
      expect(c.cursos[0]).toEqual({ nombre: 'Voleibol', hombres: 8, mujeres: 12 });
      expect(c.totalGenero).toBe(30);
      expect(c.vinculos[0]).toEqual({ nombre: 'Estudiante', valor: 20 });
    });

    it('los totales del archivo son los de la pantalla (suma de las filas)', () => {
      const c = contenidoExportable(reporte(), filtrosVacios('2026-10'), datos);
      const suma = c.filas.reduce((s, fila) => s + Number(fila[8].replace(/\./g, '')), 0);
      expect(suma).toBe(Number(c.pie[8]));
    });
  });
});
