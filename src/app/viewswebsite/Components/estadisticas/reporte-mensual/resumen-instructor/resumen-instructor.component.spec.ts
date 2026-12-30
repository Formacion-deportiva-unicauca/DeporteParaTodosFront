import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { ResumenInstructorComponent } from './resumen-instructor.component';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import { NotificacionService } from 'src/app/shared/notificacion/notificacion.service';
import { ResumenDeporteInstructorDTO } from 'src/app/Models/DTOs/resumen-deporte-instructor-dto';
import { FiltrosReporte } from 'src/app/Models/DTOs/reporte-mensual-dto';
import { filtrosVacios } from 'src/app/shared/reporte-mensual.util';
import { RESUMEN_FICTICIO, RESUMEN_FORMATO_ANTERIOR, RESUMEN_MUCHOS, RESUMEN_UNICO, RESUMEN_VACIO } from 'src/app/testing/resumen-instructor.fixture';

const FILTROS: FiltrosReporte = { ...filtrosVacios('2026-11'), disciplina: 'Baloncesto' };

describe('ResumenInstructorComponent', () => {
  let fixture: ComponentFixture<ResumenInstructorComponent>;
  let component: ResumenInstructorComponent;
  let el: HTMLElement;
  let servicio: jasmine.SpyObj<ReporteMensualService>;
  let notificaciones: jasmine.SpyObj<NotificacionService>;

  const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const qa = (sel: string): HTMLElement[] => Array.from(el.querySelectorAll(sel)) as HTMLElement[];
  const detectar = (): void => fixture.detectChanges();
  /** Texto visible: cada nodo de texto separado por un espacio y sin el nombre de los íconos. */
  const texto = (e: Element): string => {
    const partes: string[] = [];
    const recorrer = (n: Node): void => {
      if (n.nodeType === Node.TEXT_NODE) partes.push(n.textContent!);
      else if (n.nodeName !== 'MAT-ICON') n.childNodes.forEach(recorrer);
    };
    recorrer(e);
    return partes.join(' ').replace(/\s+/g, ' ').trim();
  };
  const celdas = (fila: Element): string[] => Array.from(fila.querySelectorAll('th, td')).map(texto);
  const crear = (filtros: FiltrosReporte | null = FILTROS): void => {
    fixture = TestBed.createComponent(ResumenInstructorComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    component.filtros = filtros;
    component.ngOnChanges();
    detectar();
  };

  beforeEach(async () => {
    servicio = jasmine.createSpyObj('ReporteMensualService', ['getResumenDeporteInstructor']);
    servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_FICTICIO));
    notificaciones = jasmine.createSpyObj('NotificacionService', ['exito', 'error', 'info']);
    await TestBed.configureTestingModule({
      imports: [ResumenInstructorComponent],
      providers: [{ provide: ReporteMensualService, useValue: servicio }, { provide: NotificacionService, useValue: notificaciones }],
    }).compileComponents();
  });

  describe('petición', () => {
    it('pide el resumen con los filtros aplicados que recibe', () => {
      crear();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledOnceWith(FILTROS);
    });

    it('sin filtros todavía no pide nada', () => {
      crear(null);
      expect(servicio.getResumenDeporteInstructor).not.toHaveBeenCalled();
    });

    it('con filtros nuevos vuelve a pedir y cancela la petición anterior', () => {
      let cancelada = false;
      servicio.getResumenDeporteInstructor.and.returnValue(new Observable<ResumenDeporteInstructorDTO>(() => () => { cancelada = true; }));
      crear();
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_FICTICIO));
      component.filtros = { ...FILTROS, disciplina: 'Atletismo' };
      component.ngOnChanges();
      expect(cancelada).toBeTrue();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(2);
    });
  });

  describe('carga diferida', () => {
    it('inactivo (pestaña cerrada) no pide nada; al activarse pide una sola vez', () => {
      crear(null);
      component.activo = false;
      component.filtros = FILTROS;
      component.ngOnChanges();
      expect(servicio.getResumenDeporteInstructor).not.toHaveBeenCalled();
      component.activo = true;
      component.ngOnChanges();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
    });

    it('no vuelve a pedir con los mismos filtros, aunque llegue un objeto nuevo o se cierre y abra la pestaña', () => {
      crear();
      component.filtros = { ...FILTROS, agruparFuncionarios: true };      // el vínculo y agrupar no cambian el resumen
      component.ngOnChanges();
      component.activo = false; component.ngOnChanges();
      component.activo = true; component.ngOnChanges();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
    });

    it('si los filtros cambiaron con la pestaña cerrada, pide una vez al abrirla', () => {
      crear();
      component.activo = false;
      component.filtros = { ...FILTROS, disciplina: 'Atletismo' };
      component.ngOnChanges();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
      component.activo = true;
      component.ngOnChanges();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(2);
      expect(servicio.getResumenDeporteInstructor.calls.mostRecent().args[0].disciplina).toBe('Atletismo');
    });

    it('si la carga falló, al volver a abrir la pestaña lo intenta de nuevo', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(throwError(() => ({ status: 500 })));
      crear();
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_FICTICIO));
      component.activo = false; component.ngOnChanges();
      component.activo = true; component.ngOnChanges();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(2);
    });
  });

  describe('tabla', () => {
    beforeEach(() => crear());

    it('título, subtítulo y botón "Exportar Excel" arriba a la derecha', () => {
      expect(texto(q('#titulo-resumen'))).toBe('Resumen por deporte e instructor');
      expect(texto(q('.subtitulo'))).toBe('Cada fila es un instructor. Asistentes: personas distintas que asistieron. Atenciones: cada vez que una persona asistió a una clase.');
      expect(texto(q('.cabecera .btn-secundario'))).toContain('Exportar Excel');
    });

    it('columnas: Instructor, Cursos ofertados, y los bloques Inscritos, Asistentes y Atenciones con Total, Hombres y Mujeres', () => {
      expect(qa('.tabla thead tr:first-child th').map(texto)).toEqual(['Instructor', 'Cursos ofertados', 'Inscritos', 'Asistentes', 'Atenciones']);
      expect(qa('.tabla thead tr.fila-subtitulos th').map(texto)).toEqual(['Total', 'Hombres', 'Mujeres', 'Total', 'Hombres', 'Mujeres', 'Total', 'Hombres', 'Mujeres']);
      expect(el.textContent).not.toMatch(/\bH\b|\bM\b/);
    });

    it('una fila por instructor, en el orden del backend, con el nombre en negrita y sus deportes en gris debajo', () => {
      const filas = qa('.tabla tbody tr');
      expect(filas).toHaveSize(3);                                              // contraído: nada de desglose
      expect(filas.map(f => texto(f.querySelector('.nombre-instructor')!))).toEqual(['Instructor Ficticio Uno', 'Instructor Ficticio Dos', 'Sin instructor']);
      expect(filas.map(f => texto(f.querySelector('.deporte-gris')!))).toEqual(['Ajedrez, Baloncesto', 'Atletismo', 'Natación, Tenis']);
      expect(celdas(filas[0]).slice(1)).toEqual(['3', '8', '5', '3', '6', '3', '3', '17', '10', '7']);
    });

    it('los asistentes del instructor son los del backend (6), no la suma de sus deportes (7)', () => {
      const fila = qa('.tabla tbody tr')[0];
      expect(celdas(fila)[5]).toBe('6');
      el.querySelector<HTMLButtonElement>('.boton-instructor')!.click(); detectar();
      const desglose = qa('.tabla tbody .fila-desglose').map(f => celdas(f)[5]);
      expect(desglose).toEqual(['3', '4']);
      expect(celdas(qa('.tabla tbody tr')[0])[5]).toBe('6');
    });

    it('instructor con VARIOS deportes: fila con chevron (aria-expanded) que se despliega en una fila por deporte, con sangría', () => {
      const boton = q<HTMLButtonElement>('.tabla tbody tr .boton-instructor');
      expect(boton.getAttribute('aria-expanded')).toBe('false');
      expect(boton.textContent).toContain('Instructor Ficticio Uno');
      boton.click(); detectar();
      expect(boton.getAttribute('aria-expanded')).toBe('true');
      const filas = qa('.tabla tbody tr');
      expect(filas).toHaveSize(5);
      expect(filas.slice(1, 3).map(f => celdas(f))).toEqual([
        ['Ajedrez', '1', '3', '2', '1', '3', '2', '1', '6', '4', '2'],
        ['Baloncesto', '2', '5', '3', '2', '4', '2', '2', '11', '6', '5']]);
      expect(filas[1].querySelector('th')!.classList).toContain('celda-sangria');
      boton.click(); detectar();
      expect(qa('.tabla tbody tr')).toHaveSize(3);
    });

    it('instructor con UN solo deporte: una sola fila, sin chevron ni botón y sin desglose duplicado', () => {
      const fila = qa('.tabla tbody tr')[1];
      expect(fila.querySelector('button')).toBeNull();
      expect(fila.querySelector('[aria-expanded]')).toBeNull();
      expect(fila.querySelector('mat-icon')).toBeNull();
      qa('.boton-instructor').forEach(b => b.click()); detectar();
      expect(texto(el.querySelector('.tabla tbody:nth-of-type(2)')!)).not.toContain('Atletismo Atletismo');
      expect(qa('.tabla tbody:nth-of-type(2) tr')).toHaveSize(1);
    });

    it('"Sin instructor" es una sola fila que se despliega por deporte, como cualquier instructor con varios', () => {
      const botones = qa('.vista-tabla .boton-instructor') as HTMLButtonElement[];
      expect(botones.map(b => texto(b.querySelector('.nombre-instructor')!))).toEqual(['Instructor Ficticio Uno', 'Sin instructor']);
      botones[1].click(); detectar();
      expect(qa('.tabla tbody:nth-of-type(3) tr').map(f => celdas(f)[0])).toEqual(['Sin instructor Natación, Tenis', 'Natación', 'Tenis']);
    });

    it('fila TOTAL con el total general por instructor (suma de las filas)', () => {
      expect(celdas(q('.tabla tfoot tr'))).toEqual(['TOTAL', '6', '17', '10', '7', '13', '7', '6', '34', '20', '14']);
    });

    it('el Total va primero en cada bloque y en negrita', () => {
      const totales = Array.from(qa('.tabla tbody tr')[0].querySelectorAll('td.total')).map(texto);
      expect(totales).toEqual(['8', '6', '17']);
    });

    it('la región se desplaza en horizontal, se enfoca con el teclado y la primera columna queda fija', () => {
      const region = q('.vista-tabla');
      expect(region.getAttribute('tabindex')).toBe('0');
      expect(region.getAttribute('role')).toBe('region');
      expect(region.getAttribute('aria-label')).toBeTruthy();
      expect(getComputedStyle(region).overflowX).toBe('auto');
      expect(getComputedStyle(q('.tabla tbody .col-instructor')).position).toBe('sticky');
    });

    it('notas bajo la tabla: asistentes distintos y clases de otro instructor', () => {
      const notas = qa('.nota').map(texto);
      expect(notas[0]).toBe('Asistentes cuenta personas distintas. El total de la fila TOTAL suma las filas, por lo que una persona que asistió con dos instructores se cuenta en cada uno.');
      expect(notas[1]).toBe('3 clases las dictó un instructor distinto al del grupo.');
    });
  });

  describe('contraer y expandir', () => {
    it('"Expandir todo" abre solo a los instructores con varios deportes y alterna con "Contraer todo"', () => {
      crear();
      expect(texto(q('.cabecera .enlace'))).toBe('Expandir todo');
      q<HTMLButtonElement>('.cabecera .enlace').click(); detectar();
      expect(qa('.tabla tbody tr')).toHaveSize(3 + 2 + 2);
      expect(texto(q('.cabecera .enlace'))).toBe('Contraer todo');
      q<HTMLButtonElement>('.cabecera .enlace').click(); detectar();
      expect(qa('.tabla tbody tr')).toHaveSize(3);
    });

    it('abrir un instructor a mano y luego "Expandir todo" abre los demás', () => {
      crear();
      q<HTMLButtonElement>('.boton-instructor').click(); detectar();
      expect(texto(q('.cabecera .enlace'))).toBe('Expandir todo');
      q<HTMLButtonElement>('.cabecera .enlace').click(); detectar();
      expect(qa('.boton-instructor').every(b => b.getAttribute('aria-expanded') === 'true')).toBeTrue();
    });

    it('el enlace se oculta si ningún instructor tiene varios deportes', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_UNICO));
      crear();
      expect(q('.cabecera .enlace')).toBeNull();
      expect(qa('.tabla tbody tr')).toHaveSize(1);
      expect(qa('.nota').map(texto)).toHaveSize(2);                              // asistentes y cursos ofertados: 0 clases de otro instructor
    });
  });

  describe('Inscritos por: Género | Vínculo', () => {
    beforeEach(() => crear());
    const botones = (): HTMLButtonElement[] => qa('.segmentado button') as HTMLButtonElement[];

    it('por defecto Género, con aria-pressed', () => {
      expect(botones().map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
      expect(q('.agrupar')).toBeNull();
    });

    it('en Vínculo, el bloque Inscritos muestra Total y una columna por vínculo (también en el desglose); Asistentes y Atenciones no cambian', () => {
      botones()[1].click(); detectar();
      expect(botones().map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
      expect(qa('.tabla thead tr.fila-subtitulos th').map(texto)).toEqual(
        ['Total', 'Estudiantes', 'Docentes', 'Administrativos', 'Contratistas', 'Total', 'Hombres', 'Mujeres', 'Total', 'Hombres', 'Mujeres']);
      expect(celdas(qa('.tabla tbody tr')[0])).toEqual(['Instructor Ficticio Uno Ajedrez, Baloncesto', '3', '8', '5', '2', '1', '0', '6', '3', '3', '17', '10', '7']);
      q<HTMLButtonElement>('.boton-instructor').click(); detectar();
      expect(celdas(qa('.tabla tbody .fila-desglose')[1])).toEqual(['Baloncesto', '2', '5', '3', '1', '1', '0', '4', '2', '2', '11', '6', '5']);
    });

    it('"Agrupar como Funcionarios" deja Estudiantes y Funcionarios (suma en el cliente), sin volver a pedir al backend', () => {
      botones()[1].click(); detectar();
      q<HTMLInputElement>('.agrupar input').click(); detectar();
      expect(qa('.tabla thead tr.fila-subtitulos th').map(texto).slice(0, 3)).toEqual(['Total', 'Estudiantes', 'Funcionarios']);
      expect(celdas(q('.tabla tfoot tr')).slice(0, 5)).toEqual(['TOTAL', '6', '17', '14', '3']);
      expect(celdas(qa('.tabla tbody tr')[0]).slice(1, 5)).toEqual(['3', '8', '5', '3']);
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
    });
  });

  describe('estados', () => {
    it('cargando: <output> con aria-busy, sin tabla y con el Excel deshabilitado', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(new Subject<ResumenDeporteInstructorDTO>().asObservable());
      crear();
      expect(q('output.estado').getAttribute('aria-busy')).toBe('true');
      expect(q('.tabla')).toBeNull();
      expect(q<HTMLButtonElement>('.cabecera .btn-secundario').disabled).toBeTrue();
    });

    it('error: mensaje con role=alert (naranja, nunca rojo) y "Reintentar" que vuelve a pedir', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(throwError(() => ({ status: 500 })));
      crear();
      const aviso = q('.estado-error');
      expect(aviso.getAttribute('role')).toBe('alert');
      expect(aviso.textContent).toContain('No se pudo cargar el resumen');
      expect(getComputedStyle(aviso).borderLeftColor).toBe('rgb(237, 125, 49)');
      expect(q<HTMLButtonElement>('.cabecera .btn-secundario').disabled).toBeTrue();
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_FICTICIO));
      q<HTMLButtonElement>('.estado-error button').click(); detectar();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(2);
      expect(q('.tabla')).not.toBeNull();
    });

    it('si la respuesta no trae porInstructor (formato anterior) se trata como error de carga, sin vuelta atrás', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_FORMATO_ANTERIOR));
      crear();
      expect(q('.estado-error')).not.toBeNull();
      expect(q('.tabla')).toBeNull();
      expect(q<HTMLButtonElement>('.cabecera .btn-secundario').disabled).toBeTrue();
    });

    it('vacío con filtros activos: "No hay resultados con estos filtros", con un botón por filtro y "Limpiar filtros", que se emiten', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_VACIO));
      crear();
      const quitados: string[] = [];
      let limpiados = 0;
      component.quitar.subscribe(c => quitados.push(c));
      component.limpiar.subscribe(() => limpiados++);
      expect(texto(q('app-sin-resultados .mensaje'))).toContain('No hay resultados con estos filtros');
      expect(texto(q('app-sin-resultados .mensaje'))).toContain('Deporte: Baloncesto');
      expect(qa('app-sin-resultados .botones button').map(texto)).toEqual(['Quitar deporte', 'Limpiar filtros']);
      qa('app-sin-resultados .botones button')[0].click();
      qa('app-sin-resultados .botones button')[1].click();
      expect(quitados).toEqual(['disciplina']);
      expect(limpiados).toBe(1);
    });

    it('vacío: "No hay actividad de instructores para los filtros elegidos." y sin tabla', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_VACIO));
      crear(filtrosVacios('2026-11'));
      expect(texto(q('.estado'))).toBe('No hay actividad de instructores para los filtros elegidos.');
      expect(q('.tabla')).toBeNull();
      expect(q<HTMLButtonElement>('.cabecera .btn-secundario').disabled).toBeTrue();
    });
  });

  describe('celular: tarjetas', () => {
    beforeEach(() => crear());

    it('una tarjeta por instructor, con los deportes en gris, Cursos ofertados y tres bloques con Total, Hombres y Mujeres', () => {
      const tarjeta = qa('.vista-tarjetas .tarjeta-instructor')[1];
      expect(texto(tarjeta.querySelector('.nombre-instructor')!)).toBe('Instructor Ficticio Dos');
      expect(texto(tarjeta.querySelector('.deporte-gris')!)).toBe('Atletismo');
      expect(texto(tarjeta.querySelector('.cursos-ofertados')!)).toBe('Cursos ofertados: 1');
      expect(Array.from(tarjeta.querySelectorAll('.bloque')).map(texto)).toEqual(
        ['Inscritos 5 Hombres 4 Mujeres 1', 'Asistentes 4 Hombres 3 Mujeres 1', 'Atenciones 10 Hombres 8 Mujeres 2']);
      expect(tarjeta.querySelector('button')).toBeNull();                       // un solo deporte: sin desplegar
    });

    it('con varios deportes la tarjeta tiene botón con aria-expanded y, al desplegar, el desglose por deporte dentro', () => {
      const tarjeta = qa('.vista-tarjetas .tarjeta-instructor')[0];
      const boton = tarjeta.querySelector('button') as HTMLButtonElement;
      expect(boton.getAttribute('aria-expanded')).toBe('false');
      expect(boton.textContent).toContain('Instructor Ficticio Uno');
      expect(tarjeta.querySelectorAll('.desglose')).toHaveSize(0);
      boton.click(); detectar();
      const abierta = qa('.vista-tarjetas .tarjeta-instructor')[0];
      expect(abierta.querySelector('button')!.getAttribute('aria-expanded')).toBe('true');
      expect(Array.from(abierta.querySelectorAll('.desglose')).map(d => texto(d.querySelector('.deporte-desglose')!))).toEqual(['Ajedrez', 'Baloncesto']);
    });

    it('el total general también aparece', () => {
      expect(texto(q('.vista-tarjetas .total-movil'))).toContain('TOTAL');
    });
  });

  describe('Exportar Excel', () => {
    it('genera el Excel con el resumen y los filtros aplicados que recibió el componente', async () => {
      crear();
      const descargar = jasmine.createSpy('descargar').and.resolveTo();
      component.descargarExcelResumen = descargar;
      q<HTMLButtonElement>('.cabecera .btn-secundario').click();
      await fixture.whenStable();
      expect(descargar).toHaveBeenCalledTimes(1);
      const c = descargar.calls.mostRecent().args[0];
      expect(c.archivo).toBe('informe_deporte_instructor_2026-11.xlsx');
      expect(c.encabezado[4]).toBe('Filtros aplicados: Deporte: Baloncesto');
      expect(c.filas).toHaveSize(3);
      expect(c.filas[0][1]).toBe('Ajedrez, Baloncesto');
    });

    it('si falla, avisa con una notificación', async () => {
      crear();
      component.descargarExcelResumen = () => Promise.reject(new Error('x'));
      await component.exportarExcel();
      expect(notificaciones.error).toHaveBeenCalled();
      expect(component.exportando).toBeFalse();
    });
  });

  describe('notas y lista larga de deportes', () => {
    it('bajo la tabla va la nota de cursos ofertados', () => {
      crear();
      const notas = qa('.nota').map(texto);
      expect(notas).toContain('Cursos ofertados incluye los cursos del mes sin inscritos; «Detalle por curso» muestra solo los que tuvieron actividad.');
    });

    it('con más de 4 deportes la primera columna dice "N deportes" y con 4 muestra la lista', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_MUCHOS));
      crear();
      const grises = qa('.vista-tabla .fila-instructor .deporte-gris').map(texto);
      expect(grises).toEqual(['5 deportes', 'Ajedrez, Atletismo, Baloncesto, Natación']);
    });

    it('al desplegar la fila aparece la lista completa, y el nombre accesible la lleva siempre', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_MUCHOS));
      crear();
      const boton = q<HTMLButtonElement>('.vista-tabla .boton-instructor');
      expect(boton.getAttribute('aria-label')).toBe('Instructor Ficticio Tres, 5 deportes: Ajedrez, Atletismo, Baloncesto, Natación, Tenis');
      boton.click();
      detectar();
      expect(texto(q('.vista-tabla .fila-instructor .deporte-gris'))).toBe('Ajedrez, Atletismo, Baloncesto, Natación, Tenis');
      expect(qa('.vista-tabla .fila-desglose')).toHaveSize(5);
    });

    it('el celular también resume la lista larga', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_MUCHOS));
      crear();
      expect(texto(q('.vista-tarjetas .tarjeta-instructor .deporte-gris'))).toBe('5 deportes');
    });
  });

  describe('gráficas por deporte e instructor', () => {
    const boton = (): HTMLButtonElement => q('app-graficas-instructor .cabecera .btn-secundario');

    it('está debajo de la tabla, cerrada al entrar y sin pedir otra vez los datos', () => {
      crear();
      const grafica = q('app-graficas-instructor');
      expect(grafica).not.toBeNull();
      expect(q('.resumen').compareDocumentPosition(grafica) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(boton().getAttribute('aria-expanded')).toBe('false');
      expect(qa('app-graficas-instructor .tarjeta')).toHaveSize(0);
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
    });

    it('se abre con el botón y usa los datos de la tabla, sin una segunda petición', () => {
      crear();
      boton().click();
      detectar();
      expect(qa('app-graficas-instructor .tarjeta')).toHaveSize(2);
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
    });

    it('con el resumen fallido avisa y su "Reintentar" vuelve a pedir el resumen', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(throwError(() => new Error('falla')));
      crear();
      boton().click();
      detectar();
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_FICTICIO));
      q<HTMLButtonElement>('app-graficas-instructor [role=alert] .btn-secundario').click();
      detectar();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(2);
      expect(qa('app-graficas-instructor .tarjeta')).toHaveSize(2);
    });

    it('sigue abierta al cambiar a Vínculo en la tabla', () => {
      crear();
      boton().click();
      detectar();
      component.elegirVista('vinculo');
      detectar();
      expect(qa('app-graficas-instructor .tarjeta')).toHaveSize(2);
    });
  });
});
