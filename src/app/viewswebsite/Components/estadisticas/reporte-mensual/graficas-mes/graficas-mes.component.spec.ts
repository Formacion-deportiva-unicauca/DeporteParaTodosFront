import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import { ListadoInscritosDTO } from 'src/app/Models/DTOs/listado-inscritos-dto';
import { GraficasMesComponent } from './graficas-mes.component';
import { FilaReporteDTO, ReporteMensualDTO } from 'src/app/Models/DTOs/reporte-mensual-dto';
import { MesTendenciaDTO, TendenciaDTO } from 'src/app/Models/DTOs/tendencia-dto';
import { EstadoTendencia, estadoTendenciaInicial } from 'src/app/shared/graficas-tendencia.util';
import { filtrosVacios } from 'src/app/shared/reporte-mensual.util';

/** Datos ficticios. */
const fila = (curso: string, ah: number, am: number, ih = ah, im = am): FilaReporteDTO => ({
  modalidad: 'Recreativo', curso, disciplina: 'Deporte ficticio', publico: 'MIXTO',
  inscritosHombres: ih, inscritosMujeres: im, inscritosTotal: ih + im, atencionesHombres: ah, atencionesMujeres: am, atencionesTotal: ah + am,
});

const reporte = (filas: FilaReporteDTO[] = [fila('Curso uno', 60, 40, 5, 7), fila('Curso dos', 45, 32, 8, 10)], extra: Partial<ReporteMensualDTO> = {}): ReporteMensualDTO => ({
  anio: 2026, mes: 10, filtros: null, filas,
  totales: {
    inscritosHombres: 13, inscritosMujeres: 17, inscritosTotal: 30, atencionesHombres: 105, atencionesMujeres: 72, atencionesTotal: 177,
    personasDistintasInscritas: 25, personasDistintasAtendidas: 20,
  },
  porVinculo: [{ vinculo: 'Estudiante', inscritos: 20, atenciones: 120 }, { vinculo: 'Docente', inscritos: 10, atenciones: 57 }],
  calidad: null, detallePorDeporte: [], totalGeneral: null, ...extra,
} as ReporteMensualDTO);

/** Listado ficticio con las atenciones de cada persona (los nombres son inventados). */
const listado = (atenciones: number[]): ListadoInscritosDTO => ({
  curso: { categoria: 'Recreativo', curso: 'Curso uno', deporte: 'Deporte ficticio', publico: null }, grupos: [],
  resumen: { inscritos: atenciones.length, atenciones: atenciones.reduce((a, n) => a + n, 0), hombres: 0, mujeres: 0 },
  personas: atenciones.map((a, i) => ({ nombreCompleto: `Estudiante Ficticio ${i + 1}`, vinculo: 'Estudiante', programa: null, grupo: null, atenciones: a })),
});

/** Serie ficticia de n meses que termina en el mes "yyyy-MM" dado (por omisión diciembre de 2026): inscritos (h, m) y atenciones (h, m) los fija la función. */
const serie = (n: number, valores: (i: number) => { ins: [number, number]; ate: [number, number] } = i => ({ ins: [10 + i, 8], ate: [20 + i, 10] }), fin = '2026-12'): TendenciaDTO => ({
  meses: Array.from({ length: n }, (_, i): MesTendenciaDTO => {
    const anioFin = Number(fin.slice(0, 4));
    const k = Number(fin.slice(5)) - (n - 1 - i);
    const v = valores(i);
    return {
      anio: k > 0 ? anioFin : anioFin - 1, mes: k > 0 ? k : k + 12,
      inscritos: { hombres: v.ins[0], mujeres: v.ins[1], sinDato: 0, total: v.ins[0] + v.ins[1] },
      atenciones: { hombres: v.ate[0], mujeres: v.ate[1], sinDato: 0, total: v.ate[0] + v.ate[1] },
      personasDistintasInscritas: 0, personasDistintasAtendidas: 0,
    };
  }),
});

describe('GraficasMesComponent', () => {
  let fixture: ComponentFixture<GraficasMesComponent>;
  let el: HTMLElement;
  let componente: GraficasMesComponent;

  const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const qa = (sel: string): HTMLElement[] => Array.from(el.querySelectorAll(sel)) as HTMLElement[];
  const detectar = (): void => fixture.detectChanges();
  const tarjetas = (): HTMLElement[] => qa('article.tarjeta:not([aria-labelledby=g-tendencia])');
  const boton = (): HTMLButtonElement => q('.cabecera .btn-secundario');
  const cambiar = (r: ReporteMensualDTO | null, agrupar = false): void => {
    componente.reporte = r;
    componente.agruparFuncionarios = agrupar;
    componente.ngOnChanges();
    detectar();
  };
  const abrir = (): void => { boton().click(); detectar(); };

  let servicio: jasmine.SpyObj<ReporteMensualService>;

  beforeEach(() => {
    servicio = jasmine.createSpyObj('ReporteMensualService', ['getInscritosCurso', 'getTendencia']);
    servicio.getTendencia.and.callFake((f, meses) => of(serie(meses, undefined, f.mes)));
    servicio.getInscritosCurso.and.returnValue(of(listado([])));
    TestBed.configureTestingModule({ providers: [{ provide: ReporteMensualService, useValue: servicio }] });
    fixture = TestBed.createComponent(GraficasMesComponent);
    componente = fixture.componentInstance;
    el = fixture.nativeElement;
  });

  describe('sección cerrada al entrar', () => {
    it('empieza cerrada, con el botón "Ver gráficos" y aria-expanded en false', () => {
      cambiar(reporte());
      expect(q('#titulo-graficas').textContent).toContain('Gráficas');
      expect(boton().textContent).toContain('Ver gráficos');
      expect(boton().getAttribute('aria-expanded')).toBe('false');
      expect(tarjetas()).toHaveSize(0);
      expect(q('.segmentado')).toBeNull();
    });

    it('se abre con el botón (que pasa a "Ocultar gráficos") y se vuelve a cerrar', () => {
      cambiar(reporte());
      abrir();
      expect(boton().textContent).toContain('Ocultar gráficos');
      expect(boton().getAttribute('aria-expanded')).toBe('true');
      expect(boton().getAttribute('aria-controls')).toBe(q('.cabecera + div').id);
      expect(tarjetas()).toHaveSize(3);
      abrir();
      expect(tarjetas()).toHaveSize(0);
    });

    it('no guarda nada en el navegador', () => {
      const local = spyOn(Storage.prototype, 'setItem');
      cambiar(reporte());
      abrir();
      expect(local).not.toHaveBeenCalled();
    });
  });

  describe('selector Atenciones | Inscritos', () => {
    beforeEach(() => { cambiar(reporte()); abrir(); });
    const botonesMedida = (): HTMLButtonElement[] => qa('.selector-vista .segmentado button') as HTMLButtonElement[];

    it('usa el mismo selector segmentado de Género | Vínculo, con la frase de la opción elegida', () => {
      expect(botonesMedida().map(b => b.textContent!.trim())).toEqual(['Atenciones', 'Inscritos']);
      expect(botonesMedida().map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
      expect(q('.frase').textContent).toContain('Atenciones: cada vez que una persona asistió a una clase en el mes.');
      expect(q('input[type=radio]')).toBeNull();
    });

    it('al elegir Inscritos cambian las tres gráficas a la vez, y avisa a quien usa el componente', () => {
      const emitidas: string[] = [];
      componente.medidaChange.subscribe(m => emitidas.push(m));
      botonesMedida()[1].click();
      detectar();
      expect(emitidas).toEqual(['inscritos']);
      expect(q('.frase').textContent).toContain('Inscritos: personas matriculadas en algún curso este mes.');
      const donas = qa('.dona');
      expect(donas[0].getAttribute('aria-label')).toContain('Hombres: 13');
      expect(donas[1].getAttribute('aria-label')).toContain('Estudiante: 20');
      expect(q('#g-cursos').textContent).toContain('¿Qué cursos tienen más inscritos?');
      expect(qa('.total-barra').map(t => t.textContent!.trim())).toEqual(['18', '12']);
    });

    it('con Atenciones, el título de los cursos habla de atenciones', () => {
      expect(q('#g-cursos').textContent).toContain('¿Qué cursos tienen más atenciones?');
      expect(qa('.total-barra').map(t => t.textContent!.trim())).toEqual(['100', '77']);
    });
  });

  describe('tres tarjetas', () => {
    beforeEach(() => { cambiar(reporte()); abrir(); });

    it('cada una tiene un título en forma de pregunta y una línea de apoyo', () => {
      expect(qa('.tarjeta:not([aria-labelledby=g-tendencia]) .pregunta').map(t => t.textContent!.trim())).toEqual(['¿Quién participa?', '¿De qué vínculo son?', '¿Qué cursos tienen más atenciones?']);
      tarjetas().forEach(t => expect(t.querySelector('.apoyo')!.textContent!.trim().length).toBeGreaterThan(10));
    });

    it('la dona de género lleva el total en el centro y la leyenda con cifra y porcentaje que suman 100', () => {
      const dona = tarjetas()[0];
      expect(dona.querySelector('.centro strong')!.textContent!.trim()).toBe('177');
      const leyenda = Array.from(dona.querySelectorAll('.leyenda li')).map(l => l.textContent!.trim());
      expect(leyenda).toEqual(['Hombres · 105 · 59 %', 'Mujeres · 72 · 41 %']);
    });

    it('la dona de vínculo muestra las categorías en 0 en la leyenda, pero sin porción, y separa las porciones con una línea de 2 px', () => {
      const tarjeta = tarjetas()[1];
      expect(Array.from(tarjeta.querySelectorAll('.leyenda li')).map(l => l.textContent!.trim()))
        .toEqual(['Estudiante · 120 · 68 %', 'Docente · 57 · 32 %', 'Administrativo · 0 · 0 %', 'Contratista · 0 · 0 %']);
      expect(tarjeta.querySelectorAll('circle.rebanada')).toHaveSize(2);
      const separadores = Array.from(tarjeta.querySelectorAll('line.separador'));
      expect(separadores).toHaveSize(2);
      const estilo = getComputedStyle(separadores[0]);
      expect(estilo.strokeWidth).toBe('2px');
      expect(estilo.stroke).toBe('rgb(255, 255, 255)');
    });

    it('con "Agrupar como Funcionarios" la dona de vínculo muestra Estudiante y Funcionarios', () => {
      cambiar(reporte(undefined, { porVinculo: [{ vinculo: 'Estudiante', inscritos: 20, atenciones: 120 }, { vinculo: 'Funcionarios', inscritos: 10, atenciones: 57 }] }), true);
      expect(Array.from(tarjetas()[1].querySelectorAll('.leyenda li')).map(l => l.textContent!.trim()))
        .toEqual(['Estudiante · 120 · 68 %', 'Funcionarios · 57 · 32 %']);
      expect(tarjetas()[1].querySelector('.apoyo')!.textContent).toContain('funcionarios');
    });

    it('las barras: una por curso, de mayor a menor, divididas en Hombres y Mujeres, con el total al final', () => {
      const filas = qa('.fila-barra');
      expect(filas).toHaveSize(2);
      expect(filas[0].querySelector('.nombre-curso')!.textContent!.trim()).toBe('Curso uno');
      expect(filas[0].querySelectorAll('.segmento')).toHaveSize(2);
      expect(filas[0].querySelector('.segmento.hombres')!.textContent!.trim()).toBe('60');
      expect(filas[0].querySelector('.segmento.mujeres')!.textContent!.trim()).toBe('40');
      expect(filas[0].querySelector('.total-barra')!.textContent!.trim()).toBe('100');
      expect(getComputedStyle(filas[0].querySelector('.barra')!).height).toBe('26px');
    });

    it('sin más de 10 cursos no hay nota', () => {
      expect(q('.tarjeta-ancha:not([aria-labelledby=g-tendencia]) .nota')).toBeNull();
    });

    it('con más de 10 cursos muestra solo 10 y la nota', () => {
      cambiar(reporte(Array.from({ length: 13 }, (_, i) => fila(`Curso ${i + 1}`, i + 3, 1))));
      expect(qa('.fila-barra')).toHaveSize(10);
      expect(q('.tarjeta-ancha:not([aria-labelledby=g-tendencia]) .nota').textContent).toContain('Mostrando los 10 con más atenciones de 13 cursos.');
    });

    it('la altura de la gráfica de cursos depende del número de cursos: no se estira', () => {
      const alto = (): number => q('.barras').getBoundingClientRect().height;
      const con2 = alto();
      cambiar(reporte(Array.from({ length: 6 }, (_, i) => fila(`Curso ${i + 1}`, i + 3, 1))));
      expect(alto()).toBeGreaterThan(con2 + 3 * 26);
    });
  });

  describe('colores', () => {
    it('Hombres primario y Mujeres rojo claro del secundario en las barras y en las leyendas; ningún naranja', () => {
      cambiar(reporte());
      abrir();
      const rojo = (e: Element): string => (e as HTMLElement).style.background;
      expect(qa('.segmento.hombres').every(s => rojo(s).includes('--color-primario'))).toBeTrue();
      expect(qa('.segmento.mujeres').every(s => rojo(s).includes('--color-secundario-light'))).toBeTrue();
      expect(qa('.leyenda-genero .muestra').map(m => (m as HTMLElement).style.background))
        .toEqual(['var(--color-primario)', 'var(--color-secundario-light)']);
      const html = el.innerHTML.toLowerCase();
      expect(html).not.toContain('ed7d31');
      expect(html).not.toContain('--color-error');
      expect(html).not.toContain('ec6c1f');
    });
  });

  describe('accesibilidad', () => {
    beforeEach(() => { cambiar(reporte([fila('Curso con un nombre larguísimo que en el celular se corta con puntos suspensivos', 60, 40)])); abrir(); });

    it('cada gráfica es una imagen con aria-label que resume sus cifras; el nombre completo del curso va ahí', () => {
      const imagenes = qa('.dona[role=img], .barras[role=img]');
      expect(imagenes).toHaveSize(3);
      expect(imagenes[0].getAttribute('aria-label')).toContain('Total 177');
      expect(imagenes[1].getAttribute('aria-label')).toContain('Estudiante: 120 (68 %)');
      expect(imagenes[2].getAttribute('aria-label')).toContain('Curso con un nombre larguísimo que en el celular se corta con puntos suspensivos: 100 (hombres 60, mujeres 40)');
    });

    it('el nombre largo se corta con puntos suspensivos en pantalla', () => {
      const e = getComputedStyle(q('.nombre-curso'));
      expect(e.textOverflow).toBe('ellipsis');
      expect(e.whiteSpace).toBe('nowrap');
    });

    it('el texto de las gráficas nunca baja de 12 px', () => {
      const textos = qa('.tarjeta .centro span, .tarjeta .centro strong, .tarjeta .leyenda li, .nombre-curso, .total-barra, .segmento, .apoyo, .pregunta');
      textos.forEach(t => expect(parseFloat(getComputedStyle(t).fontSize)).toBeGreaterThanOrEqual(12));
    });
  });

  describe('Ver como tabla', () => {
    beforeEach(() => { cambiar(reporte()); abrir(); });
    const enlace = (): HTMLButtonElement => q('.selector-vista .enlace');

    it('se llama "Ver como tabla" y cambia las gráficas por tablas con los mismos datos', () => {
      expect(enlace().textContent!.trim()).toBe('Ver como tabla');
      enlace().click();
      detectar();
      expect(tarjetas()).toHaveSize(0);
      expect(enlace().textContent!.trim()).toBe('Ver gráficos');
      expect(enlace().getAttribute('aria-pressed')).toBe('true');
      const tablas = qa('table');
      expect(tablas).toHaveSize(3);
      expect(tablas[0].querySelector('caption')!.textContent).toContain('Atenciones por género');
      expect(tablas[0].textContent).toContain('105');
      expect(tablas[0].textContent).toContain('59 %');
      expect(tablas[1].textContent).toContain('Administrativo');
      expect(tablas[2].textContent).toContain('Curso uno');
      expect(qa('th').every(th => th.hasAttribute('scope'))).toBeTrue();
      enlace().click();
      detectar();
      expect(tarjetas()).toHaveSize(3);
    });
  });

  describe('¿Con qué frecuencia asisten? (solo con un curso)', () => {
    const unCurso = (): ReporteMensualDTO => reporte([fila('Curso uno', 60, 40, 5, 7)]);
    const tarjetaFrecuencia = (): HTMLElement | null => q('article[aria-labelledby=g-frecuencia]');

    it('con dos o más cursos no aparece ni se pide nada; la gráfica de cursos se mantiene', () => {
      cambiar(reporte());
      abrir();
      expect(tarjetaFrecuencia()).toBeNull();
      expect(servicio.getInscritosCurso).not.toHaveBeenCalled();
      expect(tarjetas()).toHaveSize(3);
    });

    it('con un solo curso la gráfica de cursos sigue y se suma la tarjeta de frecuencia', () => {
      servicio.getInscritosCurso.and.returnValue(of(listado([0, 0, 1, 2, 3, 4, 7, 1, 5, 2])));
      cambiar(unCurso());
      abrir();
      expect(q('#g-cursos')).not.toBeNull();
      expect(qa('.barras .fila-barra')).toHaveSize(1);
      expect(tarjetaFrecuencia()!.textContent).toContain('¿Con qué frecuencia asisten?');
      expect(tarjetas()).toHaveSize(4);
    });

    it('no pide nada mientras la sección está cerrada, y lo pide una vez al abrirla, sin grupo', () => {
      cambiar(unCurso());
      expect(servicio.getInscritosCurso).not.toHaveBeenCalled();
      abrir();
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(1);
      expect(servicio.getInscritosCurso).toHaveBeenCalledWith({ categoria: 'Recreativo', curso: 'Curso uno', anio: 2026, mes: 10 });
      abrir();
      abrir();
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(1);
    });

    it('vuelve a pedir si cambia el curso o el mes, no si cambia otra cosa', () => {
      cambiar(unCurso());
      abrir();
      cambiar(unCurso());
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(1);
      cambiar({ ...unCurso(), mes: 11 });
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(2);
      cambiar(reporte([fila('Otro curso', 3, 2)]));
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(3);
      expect(servicio.getInscritosCurso.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ curso: 'Otro curso' }));
    });

    it('agrupa por número de atenciones con cifra y porcentaje que suman 100, y el total de inscritos al centro', () => {
      servicio.getInscritosCurso.and.returnValue(of(listado([0, 0, 0, 1, 1, 2, 3, 4, 9, 6])));
      cambiar(unCurso());
      abrir();
      expect(qa('article[aria-labelledby=g-frecuencia] .leyenda li').map(l => l.textContent!.trim())).toEqual([
        'No asistió · 3 · 30 %', '1 vez · 2 · 20 %', '2 a 3 veces · 2 · 20 %', '4 o más veces · 3 · 30 %',
      ]);
      expect(q('article[aria-labelledby=g-frecuencia] .centro strong').textContent).toContain('10');
      expect(q('article[aria-labelledby=g-frecuencia] .centro').textContent).toContain('inscritos');
      expect(q('article[aria-labelledby=g-frecuencia] .dona').getAttribute('aria-label')).toContain('Total 10');
    });

    it('los porcentajes suman 100 aunque no den exactos', () => {
      servicio.getInscritosCurso.and.returnValue(of(listado([0, 1, 2])));
      cambiar(unCurso());
      abrir();
      const pct = qa('article[aria-labelledby=g-frecuencia] .leyenda li').map(l => Number(/(\d+) %/.exec(l.textContent!)![1]));
      expect(pct.reduce((a, n) => a + n, 0)).toBe(100);
    });

    it('solo muestra cifras: ningún nombre de las personas llega a la pantalla ni se guarda', () => {
      servicio.getInscritosCurso.and.returnValue(of(listado([0, 1, 2, 4])));
      cambiar(unCurso());
      abrir();
      expect(el.textContent).not.toContain('Estudiante Ficticio');
      expect(JSON.stringify(componente.frecuencia)).not.toContain('Ficticio');
    });

    it('usa colores propios: ninguno de género ni naranja', () => {
      servicio.getInscritosCurso.and.returnValue(of(listado([0, 1, 2, 4])));
      cambiar(unCurso());
      abrir();
      const colores = qa('article[aria-labelledby=g-frecuencia] .muestra').map(m => m.style.background);
      expect(colores).toHaveSize(4);
      expect(colores.filter(c => /--color-primario\)|--color-secundario/.test(c))).toHaveSize(0);
      expect(colores.join()).not.toMatch(/error|ed7d31/i);
    });

    it('estado de carga mientras llega la respuesta', () => {
      servicio.getInscritosCurso.and.returnValue(new Subject<ListadoInscritosDTO>());
      cambiar(unCurso());
      abrir();
      expect(tarjetaFrecuencia()!.textContent).toContain('Cargando la frecuencia de asistencia');
      expect(q('article[aria-labelledby=g-frecuencia] .dona')).toBeNull();
    });

    it('estado de error con "Reintentar", que vuelve a pedir', () => {
      servicio.getInscritosCurso.and.returnValue(throwError(() => new Error('falla')));
      cambiar(unCurso());
      abrir();
      expect(q('article[aria-labelledby=g-frecuencia] [role=alert]').textContent).toContain('No se pudo cargar la frecuencia de asistencia');
      servicio.getInscritosCurso.and.returnValue(of(listado([1, 2])));
      (q('article[aria-labelledby=g-frecuencia] .btn-secundario') as HTMLButtonElement).click();
      detectar();
      expect(q('article[aria-labelledby=g-frecuencia] .dona')).not.toBeNull();
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(2);
    });

    it('una respuesta sin la lista de personas cuenta como error', () => {
      servicio.getInscritosCurso.and.returnValue(of({} as ListadoInscritosDTO));
      cambiar(unCurso());
      abrir();
      expect(q('article[aria-labelledby=g-frecuencia] [role=alert]')).not.toBeNull();
    });

    it('estado vacío: curso sin inscritos', () => {
      servicio.getInscritosCurso.and.returnValue(of(listado([])));
      cambiar(unCurso());
      abrir();
      expect(tarjetaFrecuencia()!.textContent).toContain('Este curso no tiene inscritos en el mes.');
      expect(q('article[aria-labelledby=g-frecuencia] .dona')).toBeNull();
    });

    it('un solo grupo con todos en "No asistió" dibuja la dona completa sin separadores', () => {
      servicio.getInscritosCurso.and.returnValue(of(listado([0, 0, 0])));
      cambiar(unCurso());
      abrir();
      expect(qa('article[aria-labelledby=g-frecuencia] .rebanada')).toHaveSize(1);
      expect(qa('article[aria-labelledby=g-frecuencia] .separador')).toHaveSize(0);
      expect(qa('article[aria-labelledby=g-frecuencia] .leyenda li')[0].textContent).toContain('No asistió · 3 · 100 %');
    });

    it('en "Ver como tabla" aparece también la tabla de frecuencia', () => {
      servicio.getInscritosCurso.and.returnValue(of(listado([0, 1, 2, 4])));
      cambiar(unCurso());
      abrir();
      (q('.selector-vista .enlace') as HTMLButtonElement).click();
      detectar();
      const tablas = qa('table.tabla-reporte');
      expect(tablas).toHaveSize(4);
      expect(tablas[3].textContent).toContain('4 o más veces');
    });

    it('cada vez que el reporte deja de tener un solo curso, la tarjeta desaparece', () => {
      servicio.getInscritosCurso.and.returnValue(of(listado([0, 1])));
      cambiar(unCurso());
      abrir();
      expect(tarjetaFrecuencia()).not.toBeNull();
      cambiar(reporte());
      expect(tarjetaFrecuencia()).toBeNull();
    });
  });

  describe('tendencia del semestre: ¿Cómo vamos frente a los meses anteriores?', () => {
    const FILTROS = filtrosVacios('2026-10');
    const tarjeta = (): HTMLElement => q('article[aria-labelledby=g-tendencia]');
    const columnas = (): HTMLElement[] => qa('article[aria-labelledby=g-tendencia] .columna');
    const medidaInscritos = (): void => { (qa('.selector-vista .segmentado button')[1] as HTMLButtonElement).click(); detectar(); };
    const comparacion = (): string => tarjeta().querySelector('.comparacion')!.textContent!.trim();
    const abrirConFiltros = (r = reporte(), f = FILTROS): void => {
      componente.filtros = f;
      cambiar(r);
      abrir();
    };
    /** Reporte de otro mes (el del filtro y el de la respuesta coinciden). */
    const delMes = (anio: number, mes: number): ReporteMensualDTO => reporte(undefined, { anio, mes });
    const filtrosDe = (anio: number, mes: number) => filtrosVacios(`${anio}-${String(mes).padStart(2, '0')}`);

    beforeEach(() => { componente.mesReal = '2026-12'; });

    it('la sección se llama "Gráficas" y la tarjeta de tendencia es la primera y ocupa todo el ancho', () => {
      abrirConFiltros();
      expect(q('#titulo-graficas').textContent!.trim()).toBe('Gráficas');
      expect(qa('.rejilla article')[0]).toBe(tarjeta());
      expect(tarjeta().classList).toContain('tarjeta-ancha');
      expect(tarjeta().querySelector('.pregunta')!.textContent!.trim()).toBe('¿Cómo vamos frente a los meses anteriores?');
    });

    it('no pide nada con la sección cerrada y pide una sola vez al abrirla: el último mes del semestre (diciembre) con 5 meses', () => {
      componente.filtros = FILTROS;
      cambiar(reporte());
      expect(servicio.getTendencia).not.toHaveBeenCalled();
      abrir();
      expect(servicio.getTendencia).toHaveBeenCalledOnceWith({ ...FILTROS, mes: '2026-12' }, 5);
    });

    it('el periodo I (febrero a julio) se pide con julio y 6 meses', () => {
      abrirConFiltros(delMes(2026, 3), filtrosDe(2026, 3));
      expect(servicio.getTendencia).toHaveBeenCalledOnceWith({ ...filtrosDe(2026, 3), mes: '2026-07' }, 6);
    });

    it('sin filtros aplicados no pide nada', () => {
      cambiar(reporte());
      abrir();
      expect(servicio.getTendencia).not.toHaveBeenCalled();
    });

    it('no repite el pedido con la misma combinación: ni al volver a detectar cambios, ni al cerrar y abrir, ni con otro componente que comparta el estado', () => {
      abrirConFiltros();
      cambiar(reporte());
      abrir();
      abrir();
      componente.ngOnChanges();
      expect(servicio.getTendencia).toHaveBeenCalledTimes(1);

      // La sección se vuelve a crear con cada consulta (p. ej. "Agrupar como Funcionarios"): el estado vive en quien la usa.
      const compartido: EstadoTendencia = componente.tendencia;
      const otro = TestBed.createComponent(GraficasMesComponent);
      otro.componentInstance.tendencia = compartido;
      otro.componentInstance.mesReal = '2026-12';
      otro.componentInstance.filtros = { ...FILTROS };
      otro.componentInstance.reporte = reporte();
      otro.componentInstance.abierta = true;
      otro.componentInstance.ngOnChanges();
      otro.detectChanges();
      expect(servicio.getTendencia).toHaveBeenCalledTimes(1);
      expect(otro.nativeElement.querySelectorAll('article[aria-labelledby=g-tendencia] .columna').length).toBe(5);
    });

    it('cambiar el mes del reporte dentro del mismo semestre no vuelve a pedir', () => {
      abrirConFiltros();
      componente.filtros = filtrosDe(2026, 9);
      cambiar(delMes(2026, 9));
      componente.filtros = filtrosDe(2026, 12);
      cambiar(delMes(2026, 12));
      expect(servicio.getTendencia).toHaveBeenCalledTimes(1);
      expect(columnas()).toHaveSize(5);
    });

    it('cambiar de semestre o de cualquier filtro aplicado vuelve a pedir una vez', () => {
      abrirConFiltros();
      componente.filtros = filtrosDe(2026, 7);
      cambiar(delMes(2026, 7));
      expect(servicio.getTendencia).toHaveBeenCalledTimes(2);
      componente.filtros = { ...filtrosDe(2026, 7), genero: 'F' };
      componente.ngOnChanges();
      componente.filtros = { ...filtrosDe(2026, 7), genero: 'F', curso: { categoria: 'Recreativo', curso: 'Curso uno' } };
      componente.ngOnChanges();
      expect(servicio.getTendencia).toHaveBeenCalledTimes(4);
    });

    it('un cambio de vínculo o de agrupar (que la tendencia no usa) no repite el pedido', () => {
      abrirConFiltros();
      componente.filtros = { ...FILTROS, vinculos: ['Docente'], agruparFuncionarios: true };
      componente.ngOnChanges();
      expect(servicio.getTendencia).toHaveBeenCalledTimes(1);
    });

    it('dibuja una barra por mes del semestre, del más antiguo al más reciente, con el total sobre cada una', () => {
      abrirConFiltros();
      expect(columnas()).toHaveSize(5);
      expect(columnas().map(c => c.querySelector('.mes-columna')!.textContent!.trim())).toEqual(['ago', 'sep', 'oct', 'nov', 'dic']);
      expect(columnas().map(c => c.querySelector('.total-columna')!.textContent!.trim())).toEqual(['30', '31', '32', '33', '34']);
    });

    it('el título y el subtítulo nombran el semestre y su rango, y no hay selector de 6 o 12 meses', () => {
      abrirConFiltros();
      expect(tarjeta().querySelector('.subtitulo-tendencia')!.textContent!.trim()).toBe('Atenciones del semestre 2026-2 (ago – dic 2026)');
      expect(tarjeta().querySelector('.selector-meses')).toBeNull();
      expect(tarjeta().querySelector('.pista-desplazar')).toBeNull();
      expect(tarjeta().textContent).not.toMatch(/6 meses|12 meses/);
    });

    it('la barra es una sola por mes, apilada Hombres y Mujeres con los colores de las demás gráficas', () => {
      abrirConFiltros();
      const tramos = Array.from(columnas()[2].querySelectorAll('.tramo')) as HTMLElement[];
      expect(tramos).toHaveSize(2);
      expect(tramos.map(t => t.style.flexGrow)).toEqual(['10', '22']);
      expect(tramos[0].style.background).toContain('var(--color-secundario-light)');
      expect(tramos[1].style.background).toContain('var(--color-primario)');
      expect(qa('article[aria-labelledby=g-tendencia] .leyenda-genero .muestra').map(m => m.style.background))
        .toEqual(['var(--color-primario)', 'var(--color-secundario-light)']);
    });

    it('destaca solo el mes del reporte (octubre): etiqueta en negrita y marca "Mes del reporte" porque no es el mes real', () => {
      abrirConFiltros();
      expect(columnas().filter(c => c.classList.contains('actual'))).toHaveSize(1);
      expect(columnas()[2].classList).toContain('actual');
      expect(columnas()[2].querySelector('.marca-actual')!.textContent).toContain('Mes del reporte');
      expect(tarjeta().textContent).not.toContain('Mes actual');
      expect(getComputedStyle(columnas()[2].querySelector('.mes-columna')!).fontWeight).toBe('700');
      expect(getComputedStyle(columnas()[0].querySelector('.mes-columna')!).fontWeight).not.toBe('700');
    });

    it('la marca dice "Mes actual" solo si el mes del reporte es el mes real de hoy', () => {
      componente.mesReal = '2026-10';
      abrirConFiltros();
      expect(columnas()[2].querySelector('.marca-actual')!.textContent).toContain('Mes actual');
    });

    it('con la medida Atenciones usa atenciones, con Inscritos usa inscritos, y el título y la explicación cambian sin pedir de nuevo', () => {
      abrirConFiltros();
      expect(tarjeta().textContent).toContain('Atenciones del semestre 2026-2');
      expect(columnas()[2].querySelector('.total-columna')!.textContent!.trim()).toBe('32');
      medidaInscritos();
      expect(tarjeta().textContent).toContain('Inscritos del semestre 2026-2');
      expect(tarjeta().textContent).toContain('Inscritos: personas con inscripción vigente durante el mes.');
      expect(columnas()[2].querySelector('.total-columna')!.textContent!.trim()).toBe('20');
      expect(servicio.getTendencia).toHaveBeenCalledTimes(1);
    });

    it('muestra la comparación con el mes anterior del mismo semestre y de la medida elegida', () => {
      abrirConFiltros();
      expect(comparacion()).toBe('Frente al mes anterior: +1 (+3 %)');
      medidaInscritos();
      expect(comparacion()).toBe('Frente al mes anterior: +1 (+5 %)');
    });

    it('baja: muestra la diferencia negativa; igual', () => {
      servicio.getTendencia.and.returnValue(of(serie(5, i => ({ ins: [10, 10], ate: [[10, 10], [8, 4], [3, 1], [3, 1], [3, 1]][i] as [number, number] }))));
      abrirConFiltros();
      expect(comparacion()).toBe('Frente al mes anterior: -8 (-67 %)');
      medidaInscritos();
      expect(comparacion()).toBe('Frente al mes anterior: igual');
    });

    it('con el mes anterior en 0 no calcula porcentaje', () => {
      servicio.getTendencia.and.returnValue(of(serie(5, i => ({ ins: [i === 2 ? 5 : 0, 0], ate: [0, 0] }))));
      abrirConFiltros();
      medidaInscritos();
      expect(comparacion()).toBe('Sin datos del mes anterior');
    });

    it('en el primer mes del semestre (agosto) no se compara con el semestre anterior', () => {
      abrirConFiltros(delMes(2026, 8), filtrosDe(2026, 8));
      expect(columnas()[0].classList).toContain('actual');
      expect(comparacion()).toBe('Primer mes del semestre: no se compara con el semestre anterior');
    });

    it('el reporte de febrero (primer mes del periodo I) muestra seis meses y el mismo aviso', () => {
      abrirConFiltros(delMes(2026, 2), filtrosDe(2026, 2));
      expect(columnas().map(c => c.querySelector('.mes-columna')!.textContent!.trim())).toEqual(['feb', 'mar', 'abr', 'may', 'jun', 'jul']);
      expect(tarjeta().querySelector('.subtitulo-tendencia')!.textContent).toContain('semestre 2026-1 (feb – jul 2026)');
      expect(columnas()[0].classList).toContain('actual');
      expect(comparacion()).toContain('Primer mes del semestre');
    });

    it('el reporte de julio sigue en el periodo I: seis barras, julio resaltado y comparado con junio', () => {
      abrirConFiltros(delMes(2026, 7), filtrosDe(2026, 7));
      expect(columnas()).toHaveSize(6);
      expect(columnas()[5].classList).toContain('actual');
      expect(comparacion()).toBe('Frente al mes anterior: +1 (+3 %)');
    });

    it('el reporte de enero muestra el semestre anterior completo, sin mes resaltado, sin comparación y con la nota de enero', () => {
      abrirConFiltros(delMes(2027, 1), filtrosDe(2027, 1));
      expect(servicio.getTendencia).toHaveBeenCalledOnceWith({ ...filtrosDe(2027, 1), mes: '2026-12' }, 5);
      expect(tarjeta().querySelector('.subtitulo-tendencia')!.textContent).toContain('semestre 2026-2 (ago – dic 2026)');
      expect(columnas()).toHaveSize(5);
      expect(columnas().some(c => c.classList.contains('actual'))).toBeFalse();
      expect(tarjeta().querySelector('.comparacion')).toBeNull();
      expect(tarjeta().textContent).not.toContain('Frente al mes anterior');
      expect(tarjeta().textContent).toContain('Enero no tiene oferta de cursos; se muestra el semestre 2026-2.');
    });

    it('los meses que aún no llegan salen como "por venir", sin cifra ni barra; los pasados sin datos salen en 0', () => {
      componente.mesReal = '2026-10';
      servicio.getTendencia.and.returnValue(of(serie(5, i => ({ ins: [1, 1], ate: i === 1 ? [0, 0] : [4, 4] }))));
      abrirConFiltros();
      const venir = columnas().filter(c => c.classList.contains('por-venir'));
      expect(venir.map(c => c.querySelector('.mes-columna')!.textContent!.trim())).toEqual(['nov', 'dic']);
      venir.forEach(c => {
        expect(c.querySelector('.casilla-por-venir')!.textContent!.trim()).toBe('por venir');
        expect(c.querySelector('.total-columna')).toBeNull();
        expect(c.querySelector('.barra-vertical')).toBeNull();
      });
      expect(columnas()[1].querySelector('.total-columna')!.textContent!.trim()).toBe('0');
      expect(columnas()[1].classList).not.toContain('por-venir');
      expect(columnas()[2].classList).toContain('actual');
    });

    it('mientras carga muestra un aviso y no dibuja barras', () => {
      servicio.getTendencia.and.returnValue(new Subject<TendenciaDTO>());
      abrirConFiltros();
      expect(tarjeta().textContent).toContain('Cargando la tendencia');
      expect(columnas()).toHaveSize(0);
    });

    it('si falla muestra el error con "Reintentar", que vuelve a pedir', () => {
      servicio.getTendencia.and.returnValue(throwError(() => ({ status: 500 })));
      abrirConFiltros();
      expect(q('article[aria-labelledby=g-tendencia] [role=alert]').textContent).toContain('No se pudo cargar la tendencia');
      servicio.getTendencia.and.returnValue(of(serie(5)));
      (q('article[aria-labelledby=g-tendencia] [role=alert] button') as HTMLButtonElement).click();
      detectar();
      expect(servicio.getTendencia).toHaveBeenCalledTimes(2);
      expect(columnas()).toHaveSize(5);
      expect(q('article[aria-labelledby=g-tendencia] [role=alert]')).toBeNull();
    });

    it('con 422 explica que los filtros no son válidos', () => {
      servicio.getTendencia.and.returnValue(throwError(() => ({ status: 422 })));
      abrirConFiltros();
      expect(q('article[aria-labelledby=g-tendencia] [role=alert]').textContent).toContain('Los filtros elegidos no son válidos');
    });

    it('con todos los meses en 0 dice que no hay datos con los filtros aplicados', () => {
      servicio.getTendencia.and.returnValue(of(serie(5, () => ({ ins: [0, 0], ate: [0, 0] }))));
      abrirConFiltros();
      expect(tarjeta().textContent).toContain('Sin datos en estos meses con los filtros aplicados');
      expect(columnas()).toHaveSize(0);
      expect(tarjeta().querySelector('.comparacion')).toBeNull();
    });

    it('la tendencia sigue visible aunque el mes no tenga datos de la medida elegida', () => {
      abrirConFiltros(reporte([]), FILTROS);
      expect(tarjeta()).not.toBeNull();
      expect(columnas()).toHaveSize(5);
    });

    it('avisa que la tendencia no aplica el filtro de vínculo cuando el reporte lo tiene', () => {
      abrirConFiltros(reporte(undefined, { filtros: { vinculos: ['Docente'] } as ReporteMensualDTO['filtros'] }));
      expect(tarjeta().textContent).toContain('no aplica el filtro de vínculo');
      abrirConFiltros(reporte());
    });

    it('explica que cada semestre tiene su propia oferta y que por eso se compara dentro del semestre', () => {
      abrirConFiltros();
      expect(tarjeta().textContent).toContain('Cada semestre tiene su propia oferta de cursos, por eso la comparación se hace dentro del semestre.');
      expect(tarjeta().textContent).not.toContain('Enero no tiene oferta');
    });

    it('"Ver como tabla" incluye la tabla del semestre: mes, total, hombres y mujeres de la medida elegida', () => {
      abrirConFiltros();
      (qa('.selector-vista .enlace')[0] as HTMLButtonElement).click();
      detectar();
      const tabla = qa('.rejilla-tablas table')[0];
      expect(tabla.querySelector('caption')!.textContent).toContain('Atenciones del semestre 2026-2 (ago – dic 2026)');
      expect(Array.from(tabla.querySelectorAll('thead th')).map(t => t.textContent!.trim())).toEqual(['Mes', 'Total', 'Hombres', 'Mujeres']);
      const filas = Array.from(tabla.querySelectorAll('tbody tr')).map(f => Array.from(f.children).map(c => c.textContent!.trim()));
      expect(filas).toHaveSize(5);
      expect(filas[0]).toEqual(['agosto de 2026', '30', '20', '10']);
      expect(filas[2]).toEqual(['octubre de 2026 (mes del reporte)', '32', '22', '10']);
      medidaInscritos();
      expect(Array.from(qa('.rejilla-tablas table')[0].querySelectorAll('tbody tr')[2].children).map(c => c.textContent!.trim()))
        .toEqual(['octubre de 2026 (mes del reporte)', '20', '12', '8']);
    });

    it('la tabla dice "por venir" en los meses que aún no llegan, sin cifras', () => {
      componente.mesReal = '2026-10';
      abrirConFiltros();
      (qa('.selector-vista .enlace')[0] as HTMLButtonElement).click();
      detectar();
      const filas = Array.from(qa('.rejilla-tablas table')[0].querySelectorAll('tbody tr')).map(f => Array.from(f.children).map(c => c.textContent!.trim()));
      expect(filas[2]).toEqual(['octubre de 2026 (mes actual)', '32', '22', '10']);
      expect(filas[3]).toEqual(['noviembre de 2026', 'por venir']);
      expect(filas[4]).toEqual(['diciembre de 2026', 'por venir']);
    });

    it('la tabla agrega la columna "Sin dato de género" solo si algún mes la trae', () => {
      const conSinDato = serie(5);
      conSinDato.meses[4].atenciones = { hombres: 25, mujeres: 10, sinDato: 4, total: 39 };
      servicio.getTendencia.and.returnValue(of(conSinDato));
      abrirConFiltros();
      (qa('.selector-vista .enlace')[0] as HTMLButtonElement).click();
      detectar();
      expect(Array.from(qa('.rejilla-tablas table')[0].querySelectorAll('thead th')).map(t => t.textContent!.trim())).toContain('Sin dato de género');
    });

    it('accesibilidad: la gráfica es una imagen con aria-label que resume la serie, y la región se desplaza con el teclado', () => {
      abrirConFiltros();
      const imagen = q('article[aria-labelledby=g-tendencia] .columnas[role=img]');
      const etiqueta = imagen.getAttribute('aria-label')!;
      expect(etiqueta).toContain('semestre 2026-2');
      expect(etiqueta).toContain('agosto de 2026: 30 atenciones, 20 hombres y 10 mujeres');
      expect(etiqueta).toContain('octubre de 2026 (mes del reporte): 32 atenciones, 22 hombres y 10 mujeres');
      const region = q('article[aria-labelledby=g-tendencia] .region-tendencia');
      expect(region.getAttribute('tabindex')).toBe('0');
      expect(getComputedStyle(region).overflowX).toBe('auto');
    });

    it('el texto de la tarjeta nunca baja de 12 px y no usa colores de error (naranja)', () => {
      componente.mesReal = '2026-10';
      abrirConFiltros();
      const textos = qa('article[aria-labelledby=g-tendencia] .pregunta, .subtitulo-tendencia, .apoyo, .comparacion, .total-columna, .mes-columna, .anio-columna, .marca-actual, .casilla-por-venir, .leyenda li');
      expect(textos.length).toBeGreaterThan(10);
      textos.forEach(t => expect(parseFloat(getComputedStyle(t).fontSize)).toBeGreaterThanOrEqual(12));
      const html = tarjeta().innerHTML;
      expect(html).not.toMatch(/color-error|ed7d31|pdi-1|ff6c08/i);
    });

    it('no guarda nada en el navegador', () => {
      spyOn(Storage.prototype, 'setItem');
      abrirConFiltros();
      expect(Storage.prototype.setItem).not.toHaveBeenCalled();
    });
  });

  describe('estados', () => {
    it('sin datos en la medida elegida lo dice en lugar de dibujar una gráfica en cero', () => {
      const t = { ...reporte().totales!, atencionesHombres: 0, atencionesMujeres: 0, atencionesTotal: 0 };
      cambiar(reporte([], { totales: t }));
      abrir();
      expect(q('.estado').textContent).toContain('No hay atenciones en este mes');
      expect(q('.estado').textContent).toContain('Cambie a Inscritos');
      expect(tarjetas()).toHaveSize(0);
      expect(qa('.dona[role=img], .barras[role=img]')).toHaveSize(0);
      expect(q('.selector-vista .enlace')).toBeNull();
    });

    it('mientras no hay reporte (cargando) la sección abierta lo dice', () => {
      cambiar(null);
      abrir();
      expect(q('.estado').textContent).toContain('Cargando');
      expect(tarjetas()).toHaveSize(0);
    });

    it('avisa cuántas personas no tienen dato de género, sin graficarlas', () => {
      const t = { ...reporte().totales!, atencionesTotal: 180 };
      cambiar(reporte(undefined, { totales: t }));
      abrir();
      expect(tarjetas()[0].textContent).toContain('Sin dato de género: 3');
    });
  });
});
