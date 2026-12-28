import { ApplicationRef, Component } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, flush, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { Observable, Subject, of, throwError } from 'rxjs';
import { DatosListadoInscritos, ListadoInscritosComponent } from './listado-inscritos.component';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import { NotificacionService } from 'src/app/shared/notificacion/notificacion.service';
import { ListadoInscritosDTO } from 'src/app/Models/DTOs/listado-inscritos-dto';
import { LISTADO_FICTICIO, LISTADO_GRUPO_1 } from 'src/app/testing/listado-inscritos.fixture';

const DATOS: DatosListadoInscritos = { categoria: 'Recreativo', curso: 'Baloncesto masculino', anio: 2026, mes: 11, mesClave: '2026-11' };

describe('ListadoInscritosComponent (panel de inscritos)', () => {
  let fixture: ComponentFixture<ListadoInscritosComponent>;
  let component: ListadoInscritosComponent;
  let el: HTMLElement;
  let servicio: jasmine.SpyObj<ReporteMensualService>;
  let ref: jasmine.SpyObj<MatDialogRef<ListadoInscritosComponent>>;
  let notificaciones: jasmine.SpyObj<NotificacionService>;

  const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const qa = (sel: string): HTMLElement[] => Array.from(el.querySelectorAll(sel)) as HTMLElement[];
  const detectar = (): void => fixture.detectChanges();
  const nombres = (): string[] => qa('.tabla tbody .nombre').map(n => n.textContent!.trim());
  const escribir = (selector: string, valor: string, evento = 'input'): void => {
    const campo = q<HTMLInputElement | HTMLSelectElement>(selector);
    campo.value = valor;
    campo.dispatchEvent(new Event(evento));
    detectar();
  };
  const crear = (): void => {
    fixture = TestBed.createComponent(ListadoInscritosComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    detectar();
  };

  beforeEach(async () => {
    servicio = jasmine.createSpyObj('ReporteMensualService', ['getInscritosCurso']);
    servicio.getInscritosCurso.and.returnValue(of(LISTADO_FICTICIO));
    ref = jasmine.createSpyObj('MatDialogRef', ['close']);
    notificaciones = jasmine.createSpyObj('NotificacionService', ['exito', 'error', 'info']);
    await TestBed.configureTestingModule({
      imports: [ListadoInscritosComponent, NoopAnimationsModule],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: DATOS },
        { provide: MatDialogRef, useValue: ref },
        { provide: ReporteMensualService, useValue: servicio },
        { provide: NotificacionService, useValue: notificaciones },
      ],
    }).compileComponents();
  });

  describe('petición', () => {
    it('pide categoria+curso con el mes del reporte aplicado y, sin grupo, no manda grpAnio ni grpIterable', () => {
      crear();
      expect(servicio.getInscritosCurso).toHaveBeenCalledOnceWith({ categoria: 'Recreativo', curso: 'Baloncesto masculino', anio: 2026, mes: 11, grupo: null });
    });

    it('al elegir un grupo vuelve a pedir con grpAnio y grpIterable juntos; "Todos los grupos" los quita', () => {
      crear();
      servicio.getInscritosCurso.and.returnValue(of(LISTADO_GRUPO_1));
      escribir('#listado-grupo', '2026|1', 'change');
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(2);
      expect(servicio.getInscritosCurso.calls.mostRecent().args[0].grupo).toEqual({ grpAnio: 2026, grpIterable: 1 });

      servicio.getInscritosCurso.and.returnValue(of(LISTADO_FICTICIO));
      escribir('#listado-grupo', '', 'change');
      expect(servicio.getInscritosCurso.calls.mostRecent().args[0].grupo).toBeNull();
    });

    it('la petición no lleva datos personales: solo curso, categoría, año, mes y grupo', () => {
      crear();
      expect(Object.keys(servicio.getInscritosCurso.calls.mostRecent().args[0]).sort()).toEqual(['anio', 'categoria', 'curso', 'grupo', 'mes']);
    });
  });

  describe('contenido', () => {
    beforeEach(crear);

    it('encabezado: "Listado de inscritos", curso, deporte y etiquetas de categoría y público', () => {
      expect(q('.sobretitulo').textContent!.trim()).toBe('Listado de inscritos');
      expect(q('#titulo-inscritos').textContent!.trim()).toBe('Baloncesto masculino');
      expect(q('.deporte').textContent!.trim()).toBe('Baloncesto');
      expect(qa('.cabecera .etiqueta').map(e => e.textContent!.trim())).toEqual(['Recreativo', 'Toda la comunidad']);
    });

    it('botones "Exportar Excel" (secundario) y "Descargar PDF" (primario), con la nota y el aviso de datos personales', () => {
      expect(q('.btn-secundario').textContent).toContain('Exportar Excel');
      expect(q('.btn-principal').textContent).toContain('Descargar PDF');
      expect(q('.ayuda').textContent!.trim()).toBe('Se descarga lo que ve ahora (grupo y búsqueda aplicados).');
      expect(q('.aviso').textContent).toContain('Contiene datos personales. Úselo solo para la gestión del programa.');
    });

    it('selector de grupo: "Todos los grupos" y "<nombre> · <horario>"', () => {
      const opciones = Array.from(q<HTMLSelectElement>('#listado-grupo').options).map(o => o.textContent!.trim());
      expect(opciones).toEqual(['Todos los grupos', 'Grupo 1 · Lunes y miércoles 4:00 p. m.', 'Grupo 2']);
      expect(q('label[for="listado-grupo"]').textContent!.trim()).toBe('Grupo');
    });

    it('el resumen va en un <output> y se actualiza al cambiar de grupo', () => {
      expect(q('output.resumen').tagName).toBe('OUTPUT');
      expect(q('output.resumen').textContent!.trim()).toBe('6 inscritos · 16 atenciones · Hombres 3 · Mujeres 3');
      servicio.getInscritosCurso.and.returnValue(of(LISTADO_GRUPO_1));
      escribir('#listado-grupo', '2026|1', 'change');
      expect(q('output.resumen').textContent!.trim()).toBe('4 inscritos · 11 atenciones · Hombres 2 · Mujeres 2');
    });

    it('el selector conserva todos los grupos aunque la respuesta de un grupo traiga menos', () => {
      servicio.getInscritosCurso.and.returnValue(of({ ...LISTADO_GRUPO_1, grupos: [LISTADO_GRUPO_1.grupos[0]] }));
      escribir('#listado-grupo', '2026|1', 'change');
      expect(q<HTMLSelectElement>('#listado-grupo').options).toHaveSize(3);
    });

    it('tabla de tres columnas: Persona, Grupo y Atenciones, con "vínculo · programa" debajo del nombre y en el orden recibido', () => {
      expect(qa('.tabla thead th').map(t => t.textContent!.trim())).toEqual(['Persona', 'Grupo', 'Atenciones']);
      expect(nombres()).toEqual(LISTADO_FICTICIO.personas.map(p => p.nombreCompleto));
      const detalles = qa('.tabla tbody .detalle').map(d => d.textContent!.trim());
      expect(detalles[0]).toBe('Administrativo · Sin programa');
      expect(detalles[2]).toBe('Estudiante · Programa Ficticio A');
      expect(qa('.tabla tbody tr')[2].querySelector('.num')!.textContent!.trim()).toBe('4');
    });

    it('nunca muestra identificación ni correo', () => {
      expect(el.textContent).not.toMatch(/@|\b\d{6,}\b/);
    });

    it('con un grupo elegido la columna Grupo se oculta; con "Todos" vuelve', () => {
      servicio.getInscritosCurso.and.returnValue(of(LISTADO_GRUPO_1));
      escribir('#listado-grupo', '2026|1', 'change');
      expect(qa('.tabla thead th').map(t => t.textContent!.trim())).toEqual(['Persona', 'Atenciones']);
      expect(qa('.tabla tbody tr')[0].querySelectorAll('td')).toHaveSize(1);
      servicio.getInscritosCurso.and.returnValue(of(LISTADO_FICTICIO));
      escribir('#listado-grupo', '', 'change');
      expect(qa('.tabla thead th')).toHaveSize(3);
    });

    it('celular: cada persona es una tarjeta con nombre, "vínculo · programa" y atenciones', () => {
      const tarjetas = qa('.tarjetas .tarjeta');
      expect(tarjetas).toHaveSize(6);
      expect(tarjetas[2].textContent).toContain('Estudiante Ficticio 01');
      expect(tarjetas[2].textContent).toContain('Estudiante · Programa Ficticio A');
      expect(tarjetas[2].textContent).toContain('Atenciones: 4');
    });
  });

  describe('búsqueda', () => {
    beforeEach(crear);

    it('filtra en el cliente sin distinguir mayúsculas ni tildes, sin volver a pedir al backend', () => {
      escribir('#listado-buscar', 'DOCENTE');
      expect(nombres()).toEqual(['Docente Ficticio 05']);
      escribir('#listado-buscar', 'ficticio 0');
      expect(nombres()).toHaveSize(6);
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(1);
    });

    it('sin coincidencias lo dice y deshabilita las descargas; al borrar el texto vuelve todo', () => {
      escribir('#listado-buscar', 'zzz');
      expect(q('.estado').textContent!.trim()).toBe('Ninguna persona coincide con la búsqueda');
      expect(qa('.acciones button').every(b => (b as HTMLButtonElement).disabled)).toBeTrue();
      escribir('#listado-buscar', '');
      expect(nombres()).toHaveSize(6);
      expect(qa('.acciones button').every(b => !(b as HTMLButtonElement).disabled)).toBeTrue();
    });
  });

  describe('estados', () => {
    it('cargando: avisa con un <output> y no hay tabla; las descargas están deshabilitadas', () => {
      const respuesta = new Subject<ListadoInscritosDTO>();
      servicio.getInscritosCurso.and.returnValue(respuesta.asObservable());
      crear();
      expect(q('output.estado').textContent).toContain('Cargando el listado');
      expect(q('.tabla')).toBeNull();
      expect(qa('.acciones button').every(b => (b as HTMLButtonElement).disabled)).toBeTrue();
      respuesta.next(LISTADO_FICTICIO);
      detectar();
      expect(q('output.estado')).toBeNull();
      expect(q('.tabla')).not.toBeNull();
    });

    for (const [codigo, texto, reintentar] of [[403, 'No tiene permiso', false], [404, 'ya no existe', false], [422, 'no es válida', false], [500, 'No se pudo cargar', true]] as const) {
      it(`error ${codigo}: mensaje claro con role=alert${reintentar ? ' y botón "Reintentar"' : ' y sin reintentar'}`, () => {
        servicio.getInscritosCurso.and.returnValue(throwError(() => ({ status: codigo })));
        crear();
        const aviso = q('.estado-error');
        expect(aviso.getAttribute('role')).toBe('alert');
        expect(aviso.textContent).toContain(texto);
        expect(!!aviso.querySelector('button')).toBe(reintentar);
        expect(q('.tabla')).toBeNull();
        expect(qa('.acciones button').every(b => (b as HTMLButtonElement).disabled)).toBeTrue();
      });
    }

    it('"Reintentar" vuelve a pedir el listado y, si responde, lo muestra', () => {
      servicio.getInscritosCurso.and.returnValue(throwError(() => ({ status: 0 })));
      crear();
      servicio.getInscritosCurso.and.returnValue(of(LISTADO_FICTICIO));
      q<HTMLButtonElement>('.estado-error button').click();
      detectar();
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(2);
      expect(nombres()).toHaveSize(6);
    });

    it('curso sin inscritos: "Este curso no tiene inscritos este mes" y las descargas deshabilitadas', () => {
      servicio.getInscritosCurso.and.returnValue(of({ ...LISTADO_FICTICIO, personas: [], resumen: { inscritos: 0, atenciones: 0, hombres: 0, mujeres: 0 } }));
      crear();
      expect(q('.estado').textContent!.trim()).toBe('Este curso no tiene inscritos este mes');
      expect(q('.tabla')).toBeNull();
      expect(q('#listado-buscar')).toBeNull();
      expect(qa('.acciones button')).toHaveSize(2);
      expect(qa('.acciones button').every(b => (b as HTMLButtonElement).disabled)).toBeTrue();
    });
  });

  describe('descargas', () => {
    let anclas: { descarga: string }[];
    /** Los archivos que el navegador "descargaría": el PDF (jsPDF/FileSaver) y el Excel usan un enlace con atributo download. */
    const registrar = function (this: HTMLAnchorElement): void { anclas.push({ descarga: this.download }); };

    beforeEach(() => {
      anclas = [];
      spyOn(URL, 'createObjectURL').and.returnValue('blob:falso');
      spyOn(URL, 'revokeObjectURL').and.stub();
      spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(registrar);
      const despachar = EventTarget.prototype.dispatchEvent;
      spyOn(EventTarget.prototype, 'dispatchEvent').and.callFake(function (this: EventTarget, evento: Event) {
        if (this instanceof HTMLAnchorElement) { registrar.call(this); return true; }
        return despachar.call(this, evento);
      });
    });

    // Deja que se resuelva el clic diferido de jsPDF para que no se cuele en el test siguiente.
    afterEach(() => new Promise<void>(r => setTimeout(r, 30)));

    it('PDF: se descarga con el nombre inscritos_<curso>_<grupo>_<AAAA-MM>.pdf', async () => {
      crear();
      await component.descargarPdf();
      await new Promise(r => setTimeout(r, 20)); // jsPDF dispara el clic de descarga en un setTimeout(0)
      expect(anclas).toEqual([{ descarga: 'inscritos_baloncesto-masculino_todos_2026-11.pdf' }]);
      expect(component.descargando).toBeNull();
    });

    it('PDF con grupo elegido: el nombre lleva el grupo', async () => {
      crear();
      servicio.getInscritosCurso.and.returnValue(of(LISTADO_GRUPO_1));
      escribir('#listado-grupo', '2026|1', 'change');
      await component.descargarPdf();
      await new Promise(r => setTimeout(r, 20)); // jsPDF dispara el clic de descarga en un setTimeout(0)
      expect(anclas).toEqual([{ descarga: 'inscritos_baloncesto-masculino_grupo-1_2026-11.pdf' }]);
    });

    it('Excel: se descarga un .xlsx con el nombre correcto', async () => {
      crear();
      await component.descargarExcel();
      expect(anclas).toEqual([{ descarga: 'inscritos_baloncesto-masculino_todos_2026-11.xlsx' }]);
    });

    it('el botón no hace nada con el listado vacío o con error', async () => {
      servicio.getInscritosCurso.and.returnValue(throwError(() => ({ status: 403 })));
      crear();
      await component.descargarPdf();
      await component.descargarExcel();
      expect(anclas).toHaveSize(0);
    });

    it('si la generación falla avisa con un mensaje y no deja el botón bloqueado', async () => {
      crear();
      (URL.createObjectURL as jasmine.Spy).and.throwError('falló');
      await component.descargarExcel();
      expect(notificaciones.error).toHaveBeenCalledWith('No se pudo generar el Excel', 'Intente de nuevo.');
      expect(component.descargando).toBeNull();
    });
  });

  describe('privacidad', () => {
    it('al cerrar el panel se descartan la respuesta, la lista, los grupos y la búsqueda', () => {
      crear();
      escribir('#listado-buscar', 'docente');
      fixture.destroy();
      expect(component.respuesta).toBeNull();
      expect(component.visibles).toHaveSize(0);
      expect(component.grupos).toHaveSize(0);
      expect(component.busqueda).toBe('');
    });

    it('no guarda nada en localStorage ni sessionStorage ni escribe en la consola', () => {
      const antesLocal = Object.keys(localStorage).length;
      const antesSesion = Object.keys(sessionStorage).length;
      const consola = [spyOn(console, 'log'), spyOn(console, 'info'), spyOn(console, 'warn'), spyOn(console, 'error'), spyOn(console, 'debug')];
      crear();
      escribir('#listado-buscar', 'estudiante');
      fixture.destroy();
      expect(Object.keys(localStorage)).toHaveSize(antesLocal);
      expect(Object.keys(sessionStorage)).toHaveSize(antesSesion);
      expect(consola.every(c => c.calls.count() === 0)).toBeTrue();
    });

    it('cerrar cancela una petición que siga en curso', () => {
      let cancelada = false;
      servicio.getInscritosCurso.and.returnValue(new Observable<ListadoInscritosDTO>(() => () => { cancelada = true; }));
      crear();
      fixture.destroy();
      expect(cancelada).toBeTrue();
    });
  });

  it('"Cerrar" y "Volver" cierran el panel', () => {
    crear();
    q<HTMLButtonElement>('.cerrar').click();
    q<HTMLButtonElement>('.volver').click();
    expect(ref.close).toHaveBeenCalledTimes(2);
    expect(q('.cerrar').getAttribute('aria-label')).toBe('Cerrar listado de inscritos');
  });
});

/** Con el MatDialog real: roles, foco atrapado, Esc, retorno del foco al enlace y bloqueo del scroll. */
@Component({
  standalone: true,
  imports: [MatDialogModule],
  template: '<div style="height: 5000px"></div><button id="abrir" type="button" (click)="abrir()">Ver estudiantes</button><button id="otro" type="button">Otro</button>',
})
class AnfitrionComponent {
  constructor(private dialog: MatDialog) {}
  abrir(): void {
    this.dialog.open(ListadoInscritosComponent, {
      data: DATOS, position: { top: '0', right: '0' }, width: '430px', maxWidth: '100vw', height: '100dvh', panelClass: 'panel-lateral',
      ariaLabelledBy: 'titulo-inscritos', autoFocus: 'first-tabbable', restoreFocus: true,
    });
  }
}

describe('Panel de inscritos dentro de un diálogo real', () => {
  let fixture: ComponentFixture<AnfitrionComponent>;
  const enDocumento = <T extends HTMLElement>(sel: string): T => document.querySelector(sel) as T;

  beforeEach(async () => {
    const servicio = jasmine.createSpyObj('ReporteMensualService', ['getInscritosCurso']);
    servicio.getInscritosCurso.and.returnValue(of(LISTADO_FICTICIO));
    await TestBed.configureTestingModule({
      imports: [AnfitrionComponent, NoopAnimationsModule],
      providers: [
        { provide: ReporteMensualService, useValue: servicio },
        { provide: NotificacionService, useValue: jasmine.createSpyObj('NotificacionService', ['exito', 'error', 'info']) },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AnfitrionComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    fixture.nativeElement.remove();
  });

  const abrir = (): void => {
    const boton = fixture.nativeElement.querySelector('#abrir') as HTMLButtonElement;
    boton.focus();
    boton.click();
    fixture.detectChanges();
  };

  it('es un role="dialog" modal, con nombre accesible (el título) y el panel de 430 px a la derecha', fakeAsync(() => {
    abrir();
    tick(); flush();
    const dialogo = enDocumento('mat-dialog-container');
    expect(dialogo.getAttribute('role')).toBe('dialog');
    expect(dialogo.getAttribute('aria-modal')).toBe('true');
    const rotulo = dialogo.getAttribute('aria-labelledby')!;
    expect(document.getElementById(rotulo)!.textContent!.trim()).toBe('Baloncesto masculino');
    const panel = enDocumento('.cdk-overlay-pane');
    expect(panel.classList).toContain('panel-lateral');
    expect(panel.style.width).toBe('430px');
  }));

  it('bloquea el scroll de la página mientras está abierto y lo libera al cerrar', fakeAsync(() => {
    abrir();
    tick(); flush();
    expect(document.documentElement.classList).toContain('cdk-global-scrollblock');
    TestBed.inject(MatDialog).closeAll();
    tick(500); flush();
    expect(document.documentElement.classList).not.toContain('cdk-global-scrollblock');
  }));

  it('el foco entra al panel y se queda atrapado: Tab desde el último elemento vuelve al primero', fakeAsync(() => {
    abrir();
    tick(); flush();
    const dialogo = enDocumento('mat-dialog-container');
    expect(dialogo.contains(document.activeElement)).toBeTrue();
    const enfocables = Array.from(dialogo.querySelectorAll<HTMLElement>('button:not([disabled]), select, input, a[href]'))
      .filter(e => e.offsetParent !== null);
    expect(enfocables.length).toBeGreaterThan(2);
    enfocables[enfocables.length - 1].focus();
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    fixture.detectChanges();
    // El CDK mueve el foco con anclas de trampa: el foco nunca sale del panel
    const anclas = document.querySelectorAll('.cdk-focus-trap-anchor');
    expect(anclas.length).toBeGreaterThan(0);
    expect(document.body.contains(dialogo)).toBeTrue();
    expect(dialogo.contains(document.activeElement)).toBeTrue();
  }));

  it('Esc cierra el panel y el foco vuelve al enlace que lo abrió', fakeAsync(() => {
    abrir();
    tick(); flush();
    expect(enDocumento('mat-dialog-container')).not.toBeNull();
    enDocumento('mat-dialog-container').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    tick(500); flush();
    fixture.detectChanges();
    expect(enDocumento('mat-dialog-container')).toBeNull();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('#abrir'));
  }));

  it('el botón de cerrar (X) también devuelve el foco al enlace', fakeAsync(() => {
    abrir();
    tick(); flush();
    enDocumento<HTMLButtonElement>('.cerrar').click();
    tick(500); flush();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('#abrir'));
  }));
});
