import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { ResumenInstructorComponent } from './resumen-instructor.component';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import { NotificacionService } from 'src/app/shared/notificacion/notificacion.service';
import { ResumenDeporteInstructorDTO } from 'src/app/Models/DTOs/resumen-deporte-instructor-dto';
import { FiltrosReporte } from 'src/app/Models/DTOs/reporte-mensual-dto';
import { filtrosVacios } from 'src/app/shared/reporte-mensual.util';
import { RESUMEN_FICTICIO, RESUMEN_UNICO, RESUMEN_VACIO } from 'src/app/testing/resumen-instructor.fixture';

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

    it('agrupa por deporte: el de varios instructores lleva fila de deporte con SUBTOTAL y sus instructores debajo', () => {
      const filas = qa('.tabla tbody tr');
      expect(filas).toHaveSize(4);                                              // Atletismo (1) + Baloncesto (deporte + 2)
      expect(celdas(filas[1])).toEqual(['Baloncesto 2 instructores', '3', '8', '4', '4', '6', '3', '3', '16', '8', '8']);
      expect(celdas(filas[2])[0]).toBe('Instructor Ficticio 01');                // nombre normalizado
      expect(celdas(filas[3])[0]).toBe('Instructor Ficticio 02');
      expect(celdas(filas[2]).slice(1)).toEqual(['2', '5', '3', '2', '4', '2', '2', '11', '6', '5']);
    });

    it('un deporte con UN solo instructor ocupa UNA fila: instructor en negrita, deporte en gris, sin flecha y números una vez', () => {
      const fila = qa('.tabla tbody tr')[0];
      expect(fila.classList).toContain('fila-unica');
      expect(texto(fila.querySelector('.nombre-instructor')!)).toBe('Instructor Ficticio 03');
      expect(texto(fila.querySelector('.deporte-gris')!)).toBe('Atletismo');
      expect(fila.querySelector('button')).toBeNull();
      expect(fila.querySelector('[aria-expanded]')).toBeNull();
      expect(celdas(fila)[0]).toBe('Instructor Ficticio 03 Atletismo');
      expect(qa('.tabla tbody tr').filter(f => texto(f).includes('Instructor Ficticio 03'))).toHaveSize(1);
    });

    it('fila final "Total general" con los totales del backend', () => {
      const total = q('.tabla tfoot tr');
      expect(celdas(total)).toEqual(['Total general', '4', '13', '8', '5', '10', '6', '4', '26', '16', '10']);
    });

    it('el Total va primero en cada bloque y en negrita', () => {
      const fila = qa('.tabla tbody tr')[2];
      const totales = Array.from(fila.querySelectorAll('td.total')).map(texto);
      expect(totales).toEqual(['5', '4', '11']);
    });

    it('la región se desplaza en horizontal, se enfoca con el teclado y la primera columna queda fija', () => {
      const region = q('.vista-tabla');
      expect(region.getAttribute('tabindex')).toBe('0');
      expect(region.getAttribute('role')).toBe('region');
      expect(region.getAttribute('aria-label')).toBeTruthy();
      expect(getComputedStyle(region).overflowX).toBe('auto');
      expect(getComputedStyle(q('.tabla tbody .col-instructor')).position).toBe('sticky');
    });

    it('en la nota de calidad: "3 clases las dictó un instructor distinto al del grupo."', () => {
      expect(texto(q('.nota'))).toBe('3 clases las dictó un instructor distinto al del grupo.');
    });
  });

  describe('contraer y expandir', () => {
    it('"Contraer todo" solo actúa sobre los deportes con varios instructores y alterna con "Expandir todo"', () => {
      crear();
      const enlace = q('.cabecera .enlace');
      expect(texto(enlace)).toBe('Contraer todo');
      enlace.click(); detectar();
      expect(qa('.tabla tbody tr')).toHaveSize(2);                               // Atletismo (siempre) + fila de Baloncesto
      expect(q('.fila-deporte .boton-deporte').getAttribute('aria-expanded')).toBe('false');
      expect(texto(q('.cabecera .enlace'))).toBe('Expandir todo');
      q<HTMLButtonElement>('.cabecera .enlace').click(); detectar();
      expect(qa('.tabla tbody tr')).toHaveSize(4);
    });

    it('cada deporte con varios instructores se contrae por su cuenta', () => {
      crear();
      q<HTMLButtonElement>('.fila-deporte .boton-deporte').click(); detectar();
      expect(qa('.tabla tbody tr')).toHaveSize(2);
      q<HTMLButtonElement>('.fila-deporte .boton-deporte').click(); detectar();
      expect(qa('.tabla tbody tr')).toHaveSize(4);
    });

    it('el enlace se oculta si ningún deporte tiene varios instructores', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_UNICO));
      crear();
      expect(q('.cabecera .enlace')).toBeNull();
      expect(qa('.tabla tbody tr')).toHaveSize(1);
      expect(el.querySelector('.nota')).toBeNull();                              // 0 clases de otro instructor: sin nota
    });
  });

  describe('Inscritos por: Género | Vínculo', () => {
    beforeEach(() => crear());
    const botones = (): HTMLButtonElement[] => qa('.segmentado button') as HTMLButtonElement[];

    it('por defecto Género, con aria-pressed', () => {
      expect(botones().map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
      expect(q('.agrupar')).toBeNull();
    });

    it('en Vínculo, el bloque Inscritos muestra Total y una columna por vínculo; Asistentes y Atenciones no cambian', () => {
      botones()[1].click(); detectar();
      expect(botones().map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
      expect(qa('.tabla thead tr.fila-subtitulos th').map(texto)).toEqual(
        ['Total', 'Estudiantes', 'Docentes', 'Administrativos', 'Contratistas', 'Total', 'Hombres', 'Mujeres', 'Total', 'Hombres', 'Mujeres']);
      expect(celdas(qa('.tabla tbody tr')[2])).toEqual(['Instructor Ficticio 01', '2', '5', '3', '1', '1', '0', '4', '2', '2', '11', '6', '5']);
    });

    it('"Agrupar como Funcionarios" deja Estudiantes y Funcionarios, sin volver a pedir al backend', () => {
      botones()[1].click(); detectar();
      const casilla = q<HTMLInputElement>('.agrupar input');
      casilla.click(); detectar();
      expect(qa('.tabla thead tr.fila-subtitulos th').map(texto).slice(0, 3)).toEqual(['Total', 'Estudiantes', 'Funcionarios']);
      expect(celdas(q('.tabla tfoot tr')).slice(0, 5)).toEqual(['Total general', '4', '13', '10', '3']);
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

    it('vacío: "No hay actividad de instructores para los filtros elegidos." y sin tabla', () => {
      servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_VACIO));
      crear();
      expect(texto(q('.estado'))).toBe('No hay actividad de instructores para los filtros elegidos.');
      expect(q('.tabla')).toBeNull();
      expect(q<HTMLButtonElement>('.cabecera .btn-secundario').disabled).toBeTrue();
    });
  });

  describe('celular: tarjetas', () => {
    beforeEach(() => crear());

    it('una tarjeta por instructor, con el deporte en gris, Cursos ofertados y tres bloques con Total, Hombres y Mujeres', () => {
      const unica = q('.vista-tarjetas .deporte-unico');
      expect(texto(unica.querySelector('.nombre-instructor')!)).toBe('Instructor Ficticio 03');
      expect(texto(unica.querySelector('.deporte-gris')!)).toBe('Atletismo');
      expect(texto(unica.querySelector('.cursos-ofertados')!)).toBe('Cursos ofertados: 1');
      expect(Array.from(unica.querySelectorAll('.titulo-bloque')).map(texto)).toEqual(['Inscritos', 'Asistentes', 'Atenciones']);
      expect(Array.from(unica.querySelectorAll('.bloque')).map(texto)).toEqual(
        ['Inscritos 5 Hombres 4 Mujeres 1', 'Asistentes 4 Hombres 3 Mujeres 1', 'Atenciones 10 Hombres 8 Mujeres 2']);
    });

    it('los deportes con varios instructores son encabezados contraíbles con su subtotal', () => {
      const deporte = qa('.vista-tarjetas .deporte-movil')[1];
      expect(deporte.querySelector('.boton-deporte')!.getAttribute('aria-expanded')).toBe('true');
      expect(texto(deporte.querySelector('.subtotal')!)).toContain('Cursos ofertados: 3');
      expect(deporte.querySelectorAll('.tarjeta-instructor')).toHaveSize(2);
      (deporte.querySelector('.boton-deporte') as HTMLButtonElement).click(); detectar();
      expect(qa('.vista-tarjetas .deporte-movil')[1].querySelectorAll('.tarjeta-instructor')).toHaveSize(0);
    });

    it('el total general también aparece', () => {
      expect(texto(q('.vista-tarjetas .total-movil'))).toContain('Total general');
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
    });

    it('si falla, avisa con una notificación', async () => {
      crear();
      component.descargarExcelResumen = () => Promise.reject(new Error('x'));
      await component.exportarExcel();
      expect(notificaciones.error).toHaveBeenCalled();
      expect(component.exportando).toBeFalse();
    });
  });
});
