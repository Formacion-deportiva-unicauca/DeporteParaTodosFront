import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import { ListadoInscritosDTO } from 'src/app/Models/DTOs/listado-inscritos-dto';
import { GraficasMesComponent } from './graficas-mes.component';
import { FilaReporteDTO, ReporteMensualDTO } from 'src/app/Models/DTOs/reporte-mensual-dto';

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

describe('GraficasMesComponent', () => {
  let fixture: ComponentFixture<GraficasMesComponent>;
  let el: HTMLElement;
  let componente: GraficasMesComponent;

  const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const qa = (sel: string): HTMLElement[] => Array.from(el.querySelectorAll(sel)) as HTMLElement[];
  const detectar = (): void => fixture.detectChanges();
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
    servicio = jasmine.createSpyObj('ReporteMensualService', ['getInscritosCurso']);
    servicio.getInscritosCurso.and.returnValue(of(listado([])));
    TestBed.configureTestingModule({ providers: [{ provide: ReporteMensualService, useValue: servicio }] });
    fixture = TestBed.createComponent(GraficasMesComponent);
    componente = fixture.componentInstance;
    el = fixture.nativeElement;
  });

  describe('sección cerrada al entrar', () => {
    it('empieza cerrada, con el botón "Ver gráficos" y aria-expanded en false', () => {
      cambiar(reporte());
      expect(q('#titulo-graficas').textContent).toContain('Gráficas del mes');
      expect(boton().textContent).toContain('Ver gráficos');
      expect(boton().getAttribute('aria-expanded')).toBe('false');
      expect(qa('.tarjeta')).toHaveSize(0);
      expect(q('.segmentado')).toBeNull();
    });

    it('se abre con el botón (que pasa a "Ocultar gráficos") y se vuelve a cerrar', () => {
      cambiar(reporte());
      abrir();
      expect(boton().textContent).toContain('Ocultar gráficos');
      expect(boton().getAttribute('aria-expanded')).toBe('true');
      expect(boton().getAttribute('aria-controls')).toBe(q('.cabecera + div').id);
      expect(qa('.tarjeta')).toHaveSize(3);
      abrir();
      expect(qa('.tarjeta')).toHaveSize(0);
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
    const botonesMedida = (): HTMLButtonElement[] => qa('.segmentado button') as HTMLButtonElement[];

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
      expect(qa('.tarjeta .pregunta').map(t => t.textContent!.trim())).toEqual(['¿Quién participa?', '¿De qué vínculo son?', '¿Qué cursos tienen más atenciones?']);
      qa('.tarjeta').forEach(t => expect(t.querySelector('.apoyo')!.textContent!.trim().length).toBeGreaterThan(10));
    });

    it('la dona de género lleva el total en el centro y la leyenda con cifra y porcentaje que suman 100', () => {
      const dona = qa('.tarjeta')[0];
      expect(dona.querySelector('.centro strong')!.textContent!.trim()).toBe('177');
      const leyenda = Array.from(dona.querySelectorAll('.leyenda li')).map(l => l.textContent!.trim());
      expect(leyenda).toEqual(['Hombres · 105 · 59 %', 'Mujeres · 72 · 41 %']);
    });

    it('la dona de vínculo muestra las categorías en 0 en la leyenda, pero sin porción, y separa las porciones con una línea de 2 px', () => {
      const tarjeta = qa('.tarjeta')[1];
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
      expect(Array.from(qa('.tarjeta')[1].querySelectorAll('.leyenda li')).map(l => l.textContent!.trim()))
        .toEqual(['Estudiante · 120 · 68 %', 'Funcionarios · 57 · 32 %']);
      expect(qa('.tarjeta')[1].querySelector('.apoyo')!.textContent).toContain('funcionarios');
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
      expect(q('.tarjeta-ancha .nota')).toBeNull();
    });

    it('con más de 10 cursos muestra solo 10 y la nota', () => {
      cambiar(reporte(Array.from({ length: 13 }, (_, i) => fila(`Curso ${i + 1}`, i + 3, 1))));
      expect(qa('.fila-barra')).toHaveSize(10);
      expect(q('.tarjeta-ancha .nota').textContent).toContain('Mostrando los 10 con más atenciones de 13 cursos.');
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
      expect(qa('.tarjeta')).toHaveSize(0);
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
      expect(qa('.tarjeta')).toHaveSize(3);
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
      expect(qa('.tarjeta')).toHaveSize(3);
    });

    it('con un solo curso la gráfica de cursos sigue y se suma la tarjeta de frecuencia', () => {
      servicio.getInscritosCurso.and.returnValue(of(listado([0, 0, 1, 2, 3, 4, 7, 1, 5, 2])));
      cambiar(unCurso());
      abrir();
      expect(q('#g-cursos')).not.toBeNull();
      expect(qa('.barras .fila-barra')).toHaveSize(1);
      expect(tarjetaFrecuencia()!.textContent).toContain('¿Con qué frecuencia asisten?');
      expect(qa('.tarjeta')).toHaveSize(4);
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

  describe('estados', () => {
    it('sin datos en la medida elegida lo dice en lugar de dibujar una gráfica en cero', () => {
      const t = { ...reporte().totales!, atencionesHombres: 0, atencionesMujeres: 0, atencionesTotal: 0 };
      cambiar(reporte([], { totales: t }));
      abrir();
      expect(q('.estado').textContent).toContain('No hay atenciones en este mes');
      expect(q('.estado').textContent).toContain('Cambie a Inscritos');
      expect(qa('.tarjeta')).toHaveSize(0);
      expect(qa('.dona[role=img], .barras[role=img]')).toHaveSize(0);
      expect(q('.selector-vista .enlace')).toBeNull();
    });

    it('mientras no hay reporte (cargando) la sección abierta lo dice', () => {
      cambiar(null);
      abrir();
      expect(q('.estado').textContent).toContain('Cargando');
      expect(qa('.tarjeta')).toHaveSize(0);
    });

    it('avisa cuántas personas no tienen dato de género, sin graficarlas', () => {
      const t = { ...reporte().totales!, atencionesTotal: 180 };
      cambiar(reporte(undefined, { totales: t }));
      abrir();
      expect(qa('.tarjeta')[0].textContent).toContain('Sin dato de género: 3');
    });
  });
});
