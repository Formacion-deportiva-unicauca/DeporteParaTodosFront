import { TestBed, ComponentFixture } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { SidenavComponent } from 'src/app/viewswebsite/pages/sidenav/sidenav.component';
import { SidenavStub } from 'src/app/testing/sidenav-stub';
import { ReporteMensualComponent } from './reporte-mensual.component';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import { PerfilService } from 'src/app/services/perfil.service';
import { CatalogoService } from 'src/app/services/catalogo.service';
import { ApplicationRef } from '@angular/core';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { LISTADO_FICTICIO } from 'src/app/testing/listado-inscritos.fixture';
import { RESUMEN_FICTICIO } from 'src/app/testing/resumen-instructor.fixture';
import { AuthService } from 'src/app/services/auth.service';
import { NotificacionService } from 'src/app/shared/notificacion/notificacion.service';
import { ConteoGeneroDTO, DetalleDeporteDTO, InscritosVinculoDTO, OpcionesReporteDTO, ReporteMensualDTO, TotalGeneralDTO } from 'src/app/Models/DTOs/reporte-mensual-dto';
import { AVISO_FACULTAD, formatoNumero, mesActual, mesInicial } from 'src/app/shared/reporte-mensual.util';

const OPCIONES: OpcionesReporteDTO = {
  primerMes: '2020-01', ultimoMes: '2020-03', disciplinas: ['Futbol', 'Voleibol'], modalidades: ['Recreativo', 'Seleccionado', 'Semillero'],
  publicos: ['ESTUDIANTE', 'FUNCIONARIO', 'MIXTO'], vinculos: ['Estudiante', 'Docente', 'Administrativo', 'Contratista'], facultades: ['Ingeniería', 'Salud'],
  cursos: [
    { categoria: 'Recreativo', curso: 'Ajedrez funcionarios', deporte: 'Ajedrez', publico: 'FUNCIONARIO' },
    { categoria: 'Semillero', curso: 'Atletismo semillero', deporte: 'Atletismo', publico: 'ESTUDIANTE' },
    { categoria: 'Recreativo', curso: 'Atletismo semillero', deporte: 'Atletismo', publico: 'MIXTO' },
  ],
};

const conteo = (hombres: number, mujeres: number, sinDato = 0): ConteoGeneroDTO => ({ hombres, mujeres, sinDato, total: hombres + mujeres + sinDato });

/** Datos ficticios del diseño: 4 deportes, un curso cada uno; total general 24 inscritos y 27 atenciones. */
const DETALLE: DetalleDeporteDTO[] = [
  { deporte: 'Ajedrez', cursos: [{ categoria: 'Recreativo', curso: 'Ajedrez funcionarios', publico: 'FUNCIONARIO', inscritos: conteo(2, 1), atenciones: conteo(4, 2) }],
    subtotal: { inscritos: conteo(2, 1), atenciones: conteo(4, 2), personasDistintasInscritas: 3, personasDistintasAtendidas: 3 } },
  { deporte: 'Atletismo', cursos: [{ categoria: 'Semillero', curso: 'Atletismo semillero', publico: 'ESTUDIANTE', inscritos: conteo(7, 3), atenciones: conteo(0, 1) }],
    subtotal: { inscritos: conteo(7, 3), atenciones: conteo(0, 1), personasDistintasInscritas: 10, personasDistintasAtendidas: 1 } },
  { deporte: 'Baloncesto', cursos: [{ categoria: 'Recreativo', curso: 'Baloncesto masculino', publico: 'MIXTO', inscritos: conteo(3, 3), atenciones: conteo(8, 8) }],
    subtotal: { inscritos: conteo(3, 3), atenciones: conteo(8, 8), personasDistintasInscritas: 6, personasDistintasAtendidas: 6 } },
  { deporte: 'Pesas', cursos: [{ categoria: 'Recreativo', curso: 'Acondicionamiento físico nivel básico', publico: 'MIXTO', inscritos: conteo(2, 3), atenciones: conteo(2, 2) }],
    subtotal: { inscritos: conteo(2, 3), atenciones: conteo(2, 2), personasDistintasInscritas: 5, personasDistintasAtendidas: 4 } },
];
const TOTAL_GENERAL: TotalGeneralDTO = { inscritos: conteo(14, 10), atenciones: conteo(14, 13), personasDistintasInscritas: 24, personasDistintasAtendidas: 14 };

const reporte = (extra: Partial<ReporteMensualDTO> = {}): ReporteMensualDTO => ({
  anio: 2026, mes: 10, filtros: null,
  filas: [
    { modalidad: 'Seleccionado', curso: 'Voleibol', disciplina: 'Voleibol', publico: 'MIXTO', inscritosHombres: 8, inscritosMujeres: 12, inscritosTotal: 20,
      atencionesHombres: 30, atencionesMujeres: 50, atencionesTotal: 80 },
    { modalidad: 'Recreativo', curso: 'Natación', disciplina: 'Natacion', publico: 'ESTUDIANTE', inscritosHombres: 5, inscritosMujeres: 5, inscritosTotal: 10,
      atencionesHombres: 10, atencionesMujeres: 20, atencionesTotal: 30 },
  ],
  totales: { inscritosHombres: 13, inscritosMujeres: 17, inscritosTotal: 30, atencionesHombres: 400, atencionesMujeres: 700, atencionesTotal: 1100,
    personasDistintasInscritas: 28, personasDistintasAtendidas: 25 },
  porVinculo: [{ vinculo: 'Estudiante', inscritos: 20, atenciones: 80 }, { vinculo: 'Docente', inscritos: 10, atenciones: 30 }],
  calidad: { clasesSinConfirmar: 2, atencionesSinInscripcion: 1 },
  detallePorDeporte: DETALLE, totalGeneral: TOTAL_GENERAL,
  ...extra,
});

const VACIO: Partial<ReporteMensualDTO> = {
  filas: [], porVinculo: [],
  totales: { inscritosHombres: 0, inscritosMujeres: 0, inscritosTotal: 0, atencionesHombres: 0, atencionesMujeres: 0, atencionesTotal: 0,
    personasDistintasInscritas: 0, personasDistintasAtendidas: 0 },
  calidad: { clasesSinConfirmar: 0, atencionesSinInscripcion: 0 },
  detallePorDeporte: [], totalGeneral: null,
};

/** Reporte mensual (solo Coordinador): estados, filtros combinables, gráficas con tabla equivalente y permisos. */
describe('ReporteMensualComponent', () => {
  let fixture: ComponentFixture<ReporteMensualComponent>;
  let component: ReporteMensualComponent;
  let el: HTMLElement;
  let servicio: jasmine.SpyObj<ReporteMensualService>;
  let catalogo: jasmine.SpyObj<CatalogoService>;
  let perfil$: BehaviorSubject<string>;

  const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const qa = (sel: string): HTMLElement[] => Array.from(el.querySelectorAll(sel)) as HTMLElement[];
  const detectar = (): void => fixture.detectChanges();
  const texto = (): string => el.textContent ?? '';
  const poner = (id: string, valor: string): void => {
    const campo = q<HTMLSelectElement>('#' + id);
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    detectar();
  };
  /** Texto de una etiqueta de filtro sin el ícono del botón de quitar. */
  const textoEtiqueta = (e: HTMLElement): string => {
    const copia = e.cloneNode(true) as HTMLElement;
    copia.querySelectorAll('button').forEach(b => b.remove());
    return (copia.textContent ?? '').replace(/\s+/g, ' ').trim();
  };
  const aplicar = (): void => { q<HTMLButtonElement>('form.filtros button[type=submit]').click(); detectar(); };

  const crear = (rol = 'Coordinador'): void => {
    perfil$.next(rol);
    fixture = TestBed.createComponent(ReporteMensualComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    detectar();
  };

  beforeEach(async () => {
    catalogo = jasmine.createSpyObj('CatalogoService', ['getProgramas']);
    catalogo.getProgramas.and.returnValue(of(['Programa ficticio A', 'Programa ficticio B']));
    servicio = jasmine.createSpyObj('ReporteMensualService', ['getMensual', 'getOpciones', 'getInscritosCurso', 'getResumenDeporteInstructor', 'getTendencia']);
    servicio.getTendencia.and.returnValue(of({ meses: [2, 1].map(k => ({
      anio: 2026, mes: 11 - k, inscritos: { hombres: 3, mujeres: 2, sinDato: 0, total: 5 }, atenciones: { hombres: 8, mujeres: 6, sinDato: 0, total: 14 },
      personasDistintasInscritas: 5, personasDistintasAtendidas: 4,
    })) }));
    servicio.getResumenDeporteInstructor.and.returnValue(of(RESUMEN_FICTICIO));
    servicio.getInscritosCurso.and.returnValue(of(LISTADO_FICTICIO));
    servicio.getOpciones.and.returnValue(of(OPCIONES));
    servicio.getMensual.and.returnValue(of(reporte()));
    perfil$ = new BehaviorSubject<string>('');
    await TestBed.configureTestingModule({
      imports: [ReporteMensualComponent, RouterTestingModule.withRoutes([{ path: 'reportes/mensual', component: ReporteMensualComponent, children: [{ path: 'instructores', children: [] }] }]), NoopAnimationsModule, HttpClientTestingModule, MatDialogModule],
      providers: [
        { provide: ReporteMensualService, useValue: servicio },
        { provide: PerfilService, useValue: { perfil$: perfil$.asObservable() } },
        { provide: CatalogoService, useValue: catalogo },
        { provide: AuthService, useValue: { getProfile: () => ({ name: 'Ana Ruiz' }) } },
        { provide: NotificacionService, useValue: jasmine.createSpyObj('NotificacionService', ['exito', 'error', 'info']) },
      ],
    })
      .overrideComponent(ReporteMensualComponent, { remove: { imports: [SidenavComponent] }, add: { imports: [SidenavStub] } })
      .compileComponents();
  });

  // ── Carga inicial y mes ───────────────────────────────────────────────────

  it('Coordinador: pide las opciones y el reporte del mes inicial una sola vez; el selector empieza en el primer mes con datos', () => {
    crear();

    // 1.ª llamada: opciones generales (mes por defecto del backend); 2.ª: la lista de cursos del mes inicial elegido
    expect(servicio.getOpciones).toHaveBeenCalledTimes(2);
    expect(servicio.getMensual).toHaveBeenCalledTimes(1);
    const mes = q<HTMLSelectElement>('#f-mes');
    const opciones = Array.from(mes.options).map(o => o.value);
    expect(opciones[opciones.length - 1]).toBe('2020-01');            // el más antiguo = primer mes con datos
    expect(opciones[0]).toBe(mesActual());
    expect(mes.value).toBe(mesInicial('2020-01'));                      // abre en el mes anterior
    expect(mes.options[0].textContent!.trim()).toMatch(/^[A-Z][a-z]{2}\. \d{4}$/);  // "Nov. 2026": el año completo, sin cortarse
    expect(servicio.getMensual.calls.mostRecent().args[0].mes).toBe(mesInicial('2020-01'));
  });

  it('espera a conocer el perfil: sin perfil no pide nada; al ser Coordinador carga una sola vez aunque el perfil se repita', () => {
    perfil$.next('');
    fixture = TestBed.createComponent(ReporteMensualComponent);
    el = fixture.nativeElement;
    detectar();
    expect(servicio.getOpciones).not.toHaveBeenCalled();

    perfil$.next('Coordinador');
    perfil$.next('Coordinador');
    detectar();
    expect(servicio.getMensual).toHaveBeenCalledTimes(1);
    expect(servicio.getOpciones.calls.argsFor(0)).toEqual([]);              // una sola carga inicial aunque el perfil se repita
  });

  // ── Datos ─────────────────────────────────────────────────────────────────

  it('con datos: tarjetas en formato es-CO, tabla de detalle con totales y franja de calidad', () => {
    crear();

    const cifras = qa('.cifra').map(c => c.textContent ?? '');
    expect(cifras[0]).toContain('Inscritos del mes');
    expect(cifras[0]).toContain('30');
    expect(cifras[0]).toContain('13 hombres · 17 mujeres');
    expect(cifras[1]).toContain('1.100');                               // separador de miles es-CO
    expect(cifras[2]).toContain('25');
    expect(cifras[3]).toContain('28');

    expect(q('app-detalle-por-deporte tfoot').textContent).toContain('Total general');
    expect(qa('app-detalle-por-deporte .fila-curso').length).toBe(4);

    const calidad = q('.calidad');
    expect(calidad.getAttribute('role')).toBe('status');
    expect(calidad.classList).toContain('con-alertas');
    expect(calidad.textContent).toContain('2 clases sin confirmar');
    expect(calidad.textContent).toContain('1 atención');
    expect(calidad.textContent).toContain('sin inscripción');
  });

  it('sin alertas de calidad: la franja lo dice, con texto', () => {
    servicio.getMensual.and.returnValue(of(reporte({ calidad: { clasesSinConfirmar: 0, atencionesSinInscripcion: 0 } })));
    crear();
    expect(q('.calidad').classList).not.toContain('con-alertas');
    expect(q('.calidad').textContent).toContain('Sin alertas');
  });

  it('no muestra el sello de datos ilustrativos', () => {
    crear();
    expect(texto().toUpperCase()).not.toContain('ILUSTRATIVO');
  });

  // ── Filtros combinables ───────────────────────────────────────────────────

  it('los filtros se aplican al pulsar "Aplicar": se pide el reporte con todos y se ven como etiquetas', () => {
    crear();
    servicio.getMensual.calls.reset();

    poner('f-deporte', 'Voleibol');
    poner('f-categoria', 'Semillero');
    poner('f-dirigido', 'MIXTO');
    poner('f-genero', 'F');
    poner('f-facultad', 'Ingeniería');
    expect(servicio.getMensual).not.toHaveBeenCalled();                  // aún no se aplican

    aplicar();

    expect(servicio.getMensual).toHaveBeenCalledTimes(1);
    const f = servicio.getMensual.calls.mostRecent().args[0];
    expect(f.disciplina).toBe('Voleibol');
    expect(f.modalidad).toBe('Semillero');
    expect(f.publico).toBe('MIXTO');
    expect(f.genero).toBe('F');
    expect(f.facultad).toBe('Ingeniería');
    const etiquetas = qa('.etiqueta-filtro').map(textoEtiqueta);
    expect(etiquetas.some(e => e.includes('Deporte: Voleibol'))).toBeTrue();
    expect(etiquetas.some(e => e.includes('Género: Mujeres'))).toBeTrue();
    expect(etiquetas.some(e => e.includes('Dirigido a: Abierto a toda la comunidad'))).toBeTrue();
  });

  // ── Filtros más claros ────────────────────────────────────────────────────

  describe('filtros más claros', () => {
    const rotulos = (bloque: string): string[] => qa(`fieldset[aria-labelledby=${bloque}] label`).map(l => (l.textContent ?? '').trim());
    const principales = (): string[] => rotulos('rotulo-actividad');

    it('el bloque Actividad tiene Mes, Categoría, Deporte, Curso (opcional) y Dirigido a (en ese orden), cada campo con su etiqueta asociada', () => {
      crear();
      expect(principales()).toEqual(['Mes', 'Categoría', 'Deporte', 'Curso (opcional)', 'Dirigido a']);
      for (const id of ['f-mes', 'f-categoria', 'f-deporte', 'f-dirigido']) {
        expect(q('label[for="' + id + '"]')).withContext(id).not.toBeNull();
        expect(q('#' + id)).withContext(id).not.toBeNull();
      }
      expect(texto()).not.toContain('Disciplina');
      expect(texto()).not.toContain('Modalidad');
      expect(texto()).not.toContain('Público del curso');
    });

    it('Categoría arranca en "Todas" y Dirigido a en "Cualquier público" (sin filtro)', () => {
      crear();
      const categoria = q<HTMLSelectElement>('#f-categoria');
      const dirigido = q<HTMLSelectElement>('#f-dirigido');
      expect(categoria.selectedOptions[0].textContent!.trim()).toBe('Todas');
      expect(dirigido.selectedOptions[0].textContent!.trim()).toBe('Cualquier público');
      expect(servicio.getMensual.calls.mostRecent().args[0].modalidad).toBe('');
      expect(servicio.getMensual.calls.mostRecent().args[0].publico).toBe('');
    });

    it('Dirigido a ofrece las tres opciones con sus textos y el texto de ayuda asociado al campo', () => {
      crear();
      const dirigido = q<HTMLSelectElement>('#f-dirigido');
      expect(Array.from(dirigido.options).map(o => [o.value, (o.textContent ?? '').trim()])).toEqual([
        ['', 'Cualquier público'], ['ESTUDIANTE', 'Solo para estudiantes'], ['FUNCIONARIO', 'Solo para funcionarios'],
        ['MIXTO', 'Abierto a toda la comunidad']]);
      expect(dirigido.getAttribute('aria-describedby')).toBe('ayuda-dirigido');
      expect(q('#ayuda-dirigido').textContent).toContain('Se refiere a para quién se creó el curso, no a quién asistió.');
    });

    it('con los valores por defecto no hay etiquetas ni botón "Limpiar filtros"', () => {
      crear();
      expect(qa('.etiqueta-filtro').length).toBe(0);
      expect(q('.aplicados')).toBeNull();
    });

    it('con filtros aplicados: etiquetas con lo aplicado y "Limpiar filtros" debajo del formulario', () => {
      crear();
      poner('f-deporte', 'Voleibol');
      poner('f-categoria', 'Recreativo');
      aplicar();
      const etiquetas = qa('.etiqueta-filtro').map(textoEtiqueta);
      expect(etiquetas).toContain('Deporte: Voleibol');
      expect(etiquetas).toContain('Categoría: Recreativo');
      expect(etiquetas.some(e => e.includes('Todas') || e.includes('Cualquier público'))).toBeFalse();
      expect(q('.aplicados .btn-limpiar').textContent!.trim()).toBe('Limpiar filtros');
    });

    it('elegir y volver al valor por defecto deja de contar como filtro', () => {
      crear();
      poner('f-categoria', 'Semillero');
      aplicar();
      expect(qa('.etiqueta-filtro').length).toBeGreaterThan(0);
      poner('f-categoria', '');
      aplicar();
      expect(qa('.etiqueta-filtro').length).toBe(0);
      expect(q('.aplicados')).toBeNull();
    });

    describe('dos bloques con rótulo: Actividad y Personas', () => {
      it('hay dos bloques rotulados y ya no existe "Más filtros"', () => {
        crear();
        expect(qa('fieldset.bloque legend').map(l => (l.textContent ?? '').trim())).toEqual(['Actividad', 'Personas']);
        expect(q('#boton-mas-filtros')).toBeNull();
        expect(q('#mas-filtros')).toBeNull();
        expect(texto()).not.toContain('Más filtros');
      });

      it('Personas muestra a la vista Facultad, Programa (opcional) y Género, en ese orden, y no hay filtro Vínculo', () => {
        crear();
        expect(rotulos('rotulo-personas')).toEqual(['Facultad', 'Programa (opcional)', 'Género']);
        expect(qa('fieldset.bloque input[type=checkbox]')).toHaveSize(0);
        expect(q('fieldset[aria-labelledby=rotulo-personas]').closest('[hidden]')).toBeNull();
      });

      it('Programa está deshabilitado sin facultad, con "Elija primero una facultad", y se habilita al elegirla', () => {
        crear();
        expect(q<HTMLSelectElement>('#f-programa').disabled).toBeTrue();
        expect(q('#ayuda-programa').textContent).toContain('Elija primero una facultad');
        poner('f-facultad', 'Salud');
        expect(q<HTMLSelectElement>('#f-programa').disabled).toBeFalse();
        expect(q('#ayuda-programa').textContent).not.toContain('Elija primero');
      });

      it('la nota bajo Facultad se ve siempre, con letra de 14 px o más', () => {
        crear();
        const nota = q('#ayuda-facultad');
        expect(nota.textContent).toContain(AVISO_FACULTAD);
        expect(q<HTMLSelectElement>('#f-facultad').getAttribute('aria-describedby')).toBe('ayuda-facultad');
        expect(parseFloat(getComputedStyle(nota).fontSize)).toBeGreaterThanOrEqual(14);
      });

      it('aviso de combinación imposible junto a Dirigido a: Facultad o Programa con "Solo para funcionarios"', () => {
        crear();
        expect(q('#aviso-combinacion')).toBeNull();
        poner('f-dirigido', 'FUNCIONARIO');
        expect(q('#aviso-combinacion')).toBeNull();
        poner('f-facultad', 'Salud');
        expect(q('#aviso-combinacion').tagName).toBe('OUTPUT');
        expect(q('#aviso-combinacion').textContent).toContain('administrativos y contratistas');
        poner('f-dirigido', 'ESTUDIANTE');
        expect(q('#aviso-combinacion')).toBeNull();
        poner('f-dirigido', 'FUNCIONARIO');
        poner('f-facultad', '');
        expect(q('#aviso-combinacion')).toBeNull();
      });
    });

    describe('ayudas de la tabla', () => {
      it('una línea corta bajo el título explica Inscritos y Atenciones', () => {
        crear();
        expect(q('app-detalle-por-deporte .subtitulo').textContent!.trim()).toBe(
          'Inscritos: personas matriculadas este mes. Atenciones: cada vez que una persona asistió a una clase.');
      });

      it('el texto largo está en un bloque plegable "¿Cómo se calcula?", cerrado por defecto', () => {
        crear();
        const bloque = q<HTMLDetailsElement>('details.como-se-calcula');
        expect(bloque.querySelector('summary')!.textContent!.trim()).toBe('¿Cómo se calcula?');
        expect(bloque.open).toBeFalse();
        expect(bloque.textContent).toContain('Atención = una asistencia presente');
        expect(texto()).toContain('Atenciones');                         // se conserva el término institucional
      });
    });

    describe('curso y programa', () => {
      const abrirSelector = (): void => { q<HTMLButtonElement>('app-selector-curso .disparador').click(); detectar(); };
      const elegirCurso = (indice: number): void => { abrirSelector(); qa('app-selector-curso [role="option"]')[indice].click(); detectar(); };

      it('al cargar y al cambiar mes, deporte o categoría se vuelve a pedir la lista de cursos con esos parámetros', () => {
        crear();
        servicio.getOpciones.calls.reset();

        poner('f-deporte', 'Voleibol');
        expect(servicio.getOpciones.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ disciplina: 'Voleibol' }));
        poner('f-categoria', 'Semillero');
        expect(servicio.getOpciones.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ disciplina: 'Voleibol', categoria: 'Semillero' }));
        poner('f-mes', '2020-02');
        expect(servicio.getOpciones.calls.mostRecent().args[0]).toEqual({ anio: 2020, mes: 2, disciplina: 'Voleibol', categoria: 'Semillero' });
        expect(servicio.getOpciones).toHaveBeenCalledTimes(3);
        poner('f-dirigido', 'MIXTO');                                    // otros filtros no vuelven a pedirla
        expect(servicio.getOpciones).toHaveBeenCalledTimes(3);
      });

      it('el curso se envía como el par categoria + curso, nunca solo el nombre', () => {
        crear();
        elegirCurso(3);                                                   // 0 = "Todos"; 3 = el de categoría Recreativo con el nombre repetido
        aplicar();
        const f = servicio.getMensual.calls.mostRecent().args[0];
        expect(f.curso).toEqual({ categoria: 'Recreativo', curso: 'Atletismo semillero' });
        expect(qa('.etiqueta-filtro').some(e => e.textContent!.includes('Curso: Atletismo semillero (Recreativo)'))).toBeTrue();
      });

      it('si el curso elegido ya no está en la lista nueva, vuelve a "Todos los cursos"', () => {
        crear();
        elegirCurso(1);
        expect(component.formulario.value.curso).toEqual({ categoria: 'Recreativo', curso: 'Ajedrez funcionarios' });
        servicio.getOpciones.and.returnValue(of({ ...OPCIONES, cursos: [OPCIONES.cursos[1]] }));
        poner('f-deporte', 'Voleibol');
        expect(component.formulario.value.curso).toBeNull();
        expect(q('app-selector-curso .valor').textContent).toContain('Todos los cursos');
      });

      it('si el curso elegido sigue en la lista nueva, se conserva', () => {
        crear();
        elegirCurso(2);
        poner('f-categoria', 'Semillero');
        expect(component.formulario.value.curso).toEqual({ categoria: 'Semillero', curso: 'Atletismo semillero' });
      });

      it('con un deporte elegido el campo dice "Cursos de <deporte>"', () => {
        crear();
        expect(q('app-selector-curso .etiqueta-campo').textContent!.trim()).toBe('Curso (opcional)');
        poner('f-deporte', 'Voleibol');
        expect(q('app-selector-curso .etiqueta-campo').textContent!.trim()).toBe('Cursos de Voleibol');
      });

      it('Programa está desactivado y dice "Elija primero una facultad"; al elegir facultad se activa con sus programas', () => {
        crear();
        const programa = q<HTMLSelectElement>('#f-programa');
        expect(programa.disabled).toBeTrue();
        expect(q('#ayuda-programa').textContent).toContain('Elija primero una facultad');
        expect(catalogo.getProgramas).not.toHaveBeenCalled();

        poner('f-facultad', 'Salud');
        expect(catalogo.getProgramas).toHaveBeenCalledOnceWith('Salud');
        expect(programa.disabled).toBeFalse();
        expect(Array.from(programa.options).map(o => o.value)).toEqual(['', 'Programa ficticio A', 'Programa ficticio B']);
        expect(q('#ayuda-programa').textContent).not.toContain('Elija primero');
      });

      it('el programa elegido se envía como "programa" y se reinicia al cambiar o quitar la facultad', () => {
        crear();
        poner('f-facultad', 'Salud');
        poner('f-programa', 'Programa ficticio B');
        aplicar();
        expect(servicio.getMensual.calls.mostRecent().args[0].programa).toBe('Programa ficticio B');
        expect(qa('.etiqueta-filtro').some(e => e.textContent!.includes('Programa: Programa ficticio B'))).toBeTrue();

        poner('f-facultad', 'Ingeniería');
        expect(q<HTMLSelectElement>('#f-programa').value).toBe('');
        poner('f-programa', 'Programa ficticio A');
        poner('f-facultad', '');
        expect(q<HTMLSelectElement>('#f-programa').value).toBe('');
        expect(q<HTMLSelectElement>('#f-programa').disabled).toBeTrue();
        aplicar();
        expect(servicio.getMensual.calls.mostRecent().args[0].programa).toBe('');
      });

      it('si no se pueden cargar los programas lo dice y la pantalla sigue usable', () => {
        catalogo.getProgramas.and.returnValue(throwError(() => new Error('falló')));
        crear();
        poner('f-facultad', 'Salud');
        expect(q('#ayuda-programa').textContent).toContain('No se pudieron cargar los programas');
        expect(q<HTMLSelectElement>('#f-programa').options.length).toBe(1);
      });

      it('"Limpiar filtros" también quita curso y programa', () => {
        crear();
        elegirCurso(1);
        poner('f-facultad', 'Salud');
        poner('f-programa', 'Programa ficticio A');
        aplicar();
        q<HTMLButtonElement>('.aplicados .btn-limpiar').click();
        detectar();
        const f = servicio.getMensual.calls.mostRecent().args[0];
        expect(f.curso).toBeNull();
        expect(f.programa).toBe('');
        expect(qa('.etiqueta-filtro').length).toBe(0);
      });
    });

    describe('panel "Ver estudiantes"', () => {
    afterEach(() => TestBed.inject(MatDialog).closeAll());

    it('al pulsar "Ver estudiantes" se abre el panel de ese curso con categoria+curso', () => {
      crear();
      (qa('app-detalle-por-deporte .vista-tabla .ver-estudiantes')[2] as HTMLButtonElement).click();
      detectar();
      TestBed.inject(ApplicationRef).tick();      // el panel vive fuera del componente: se dibuja con el ciclo de la aplicación
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(1);
      const consulta = servicio.getInscritosCurso.calls.mostRecent().args[0];
      expect(consulta.categoria).toBe('Recreativo');
      expect(consulta.curso).toBe('Baloncesto masculino');
      expect(document.querySelector('mat-dialog-container [role="dialog"], mat-dialog-container')!.getAttribute('role')).toBe('dialog');
    });

    it('usa el mes del reporte YA aplicado, no el del formulario sin aplicar', () => {
      crear();
      const aplicado = component.aplicados.mes;
      const otro = Array.from(q<HTMLSelectElement>('#f-mes').options).map(o => o.value).find(v => v !== aplicado)!;
      poner('f-mes', otro);                                              // sin pulsar "Aplicar"
      (qa('app-detalle-por-deporte .vista-tabla .ver-estudiantes')[0] as HTMLButtonElement).click();
      detectar();
      TestBed.inject(ApplicationRef).tick();      // el panel vive fuera del componente: se dibuja con el ciclo de la aplicación
      const [anio, mes] = aplicado.split('-').map(Number);
      expect(servicio.getInscritosCurso.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ anio, mes }));
    });

    it('también se abre desde la tarjeta de celular', () => {
      crear();
      (qa('app-detalle-por-deporte .vista-tarjetas .ver-estudiantes')[1] as HTMLButtonElement).click();
      detectar();
      TestBed.inject(ApplicationRef).tick();      // el panel vive fuera del componente: se dibuja con el ciclo de la aplicación
      expect(servicio.getInscritosCurso.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ categoria: 'Semillero', curso: 'Atletismo semillero' }));
    });
  });

  describe('errores 422', () => {
      it('un 422 al pedir el reporte avisa con un mensaje claro, ofrece limpiar y no deja la pantalla rota', () => {
        crear();
        servicio.getMensual.and.returnValue(throwError(() => ({ status: 422 })));
        aplicar();
        expect(component.estado).toBe('filtrosInvalidos');
        const aviso = q('.banner-error');
        expect(aviso.getAttribute('role')).toBe('alert');
        expect(aviso.textContent).toContain('Los filtros elegidos no son válidos');
        expect(aviso.textContent).toContain('categoría y curso van siempre juntos');
        expect(q('form.filtros')).not.toBeNull();                       // el formulario sigue ahí

        servicio.getMensual.and.returnValue(of(reporte()));
        aviso.querySelector<HTMLButtonElement>('button')!.click();
        detectar();
        expect(component.estado).toBe('listo');
        expect(qa('.banner-error').length).toBe(0);
      });
    });
  });

  describe('Inscritos por vínculo', () => {
    const lista = (e: number, d: number, ad: number, c: number): InscritosVinculoDTO[] => [
      { vinculo: 'Estudiante', inscritos: e }, { vinculo: 'Docente', inscritos: d }, { vinculo: 'Administrativo', inscritos: ad }, { vinculo: 'Contratista', inscritos: c }];
    const conVinculo = (listaDe: (total: number) => InscritosVinculoDTO[]): Partial<ReporteMensualDTO> => ({
      detallePorDeporte: DETALLE.map(d => ({ ...d,
        cursos: d.cursos.map(c => ({ ...c, inscritosPorVinculo: listaDe(c.inscritos.total) })),
        subtotal: { ...d.subtotal, inscritosPorVinculo: listaDe(d.subtotal.inscritos.total) } })),
      totalGeneral: { ...TOTAL_GENERAL, inscritosPorVinculo: listaDe(24) },
    });
    const completo = conVinculo(t => lista(t, 0, 0, 0));
    const agrupado = conVinculo(t => [{ vinculo: 'Estudiante', inscritos: t - 1 }, { vinculo: 'Funcionarios', inscritos: 1 }]);
    const botonVista = (i: number): HTMLButtonElement => qa('.segmentado button')[i] as HTMLButtonElement;
    const encabezados = (): string[] => qa('app-detalle-por-deporte thead .fila-subtitulos th').map(th => th.textContent!.trim());

    it('el formulario ya no tiene el filtro Vínculo y la petición no envía vinculo ni agruparFuncionarios', () => {
      crear();
      expect(qa('.grupo-vinculo')).toHaveSize(0);
      expect(texto()).not.toContain('Vínculo:');
      const f = servicio.getMensual.calls.mostRecent().args[0];
      expect(f.vinculos).toHaveSize(0);
      expect(f.agruparFuncionarios).toBeFalse();
    });

    it('al elegir Vínculo aparece la casilla; marcarla pide el reporte con los filtros YA aplicados más agruparFuncionarios, sin los cambios sin aplicar', () => {
      servicio.getMensual.and.returnValue(of(reporte(completo)));
      crear();
      poner('f-deporte', 'Futbol');     // sin aplicar
      expect(servicio.getMensual).toHaveBeenCalledTimes(1);
      botonVista(1).click(); detectar();
      expect(botonVista(1).getAttribute('aria-pressed')).toBe('true');
      expect(encabezados().slice(0, 5)).toEqual(['Total', 'Estudiantes', 'Docentes', 'Administrativos', 'Contratistas']);

      servicio.getMensual.and.returnValue(of(reporte(agrupado)));
      const casilla = q<HTMLInputElement>('app-detalle-por-deporte .agrupar input');
      casilla.click(); detectar();

      expect(servicio.getMensual).toHaveBeenCalledTimes(2);
      const f = servicio.getMensual.calls.mostRecent().args[0];
      expect(f.agruparFuncionarios).toBeTrue();
      expect(f.disciplina).toBe('');      // el deporte escrito en el formulario no se aplicó
      expect(f.vinculos).toHaveSize(0);
      // La vista Vínculo sigue elegida tras recargar, ahora con dos columnas.
      expect(botonVista(1).getAttribute('aria-pressed')).toBe('true');
      expect(encabezados().slice(0, 3)).toEqual(['Total', 'Estudiantes', 'Funcionarios']);
      expect(q<HTMLInputElement>('app-detalle-por-deporte .agrupar input').checked).toBeTrue();
    });

    it('con agrupar, la etiqueta de filtros aplicados lo dice, "Aplicar" lo conserva y "Limpiar filtros" lo apaga', () => {
      servicio.getMensual.and.returnValue(of(reporte(completo)));
      crear();
      botonVista(1).click(); detectar();
      q<HTMLInputElement>('app-detalle-por-deporte .agrupar input').click(); detectar();
      expect(qa('.etiqueta-filtro').map(textoEtiqueta)).toContain('Agrupado: Funcionarios (docentes, administrativos y contratistas)');
      aplicar();
      expect(servicio.getMensual.calls.mostRecent().args[0].agruparFuncionarios).toBeTrue();
      q<HTMLButtonElement>('.btn-limpiar').click(); detectar();
      expect(servicio.getMensual.calls.mostRecent().args[0].agruparFuncionarios).toBeFalse();
    });

    it('con un backend anterior (sin inscritosPorVinculo) la opción Vínculo queda deshabilitada', () => {
      crear();
      expect(botonVista(1).disabled).toBeTrue();
      expect(botonVista(0).getAttribute('aria-pressed')).toBe('true');
    });

    it('agrupar cambia también la gráfica y la tabla "por vínculo" (porVinculo del backend); el resto de los KPIs no', () => {
      servicio.getMensual.and.returnValue(of(reporte(completo)));
      crear();
      botonVista(1).click(); detectar();
      (q('app-graficas-mes .cabecera .btn-secundario') as HTMLButtonElement).click(); detectar();   // la sección abierta sigue abierta tras la nueva consulta
      servicio.getMensual.and.returnValue(of(reporte({ ...agrupado, porVinculo: [{ vinculo: 'Estudiante', inscritos: 20, atenciones: 80 }, { vinculo: 'Funcionarios', inscritos: 10, atenciones: 30 }] })));
      q<HTMLInputElement>('app-detalle-por-deporte .agrupar input').click(); detectar();
      expect(q('app-graficas-mes article[aria-labelledby=g-vinculo]').textContent).toContain('Funcionarios');
    });

    it('la tendencia se pide una sola vez al abrir las gráficas, con los filtros aplicados y sin vínculo ni agrupar, y no se repite al agrupar funcionarios', () => {
      servicio.getMensual.and.returnValue(of(reporte(completo)));
      crear();
      expect(servicio.getTendencia).not.toHaveBeenCalled();
      (q('app-graficas-mes .cabecera .btn-secundario') as HTMLButtonElement).click();
      detectar();
      expect(servicio.getTendencia).toHaveBeenCalledTimes(1);
      const [filtros, meses] = servicio.getTendencia.calls.mostRecent().args;
            expect(filtros.vinculos).toEqual([]);
      expect(filtros.agruparFuncionarios).toBeFalse();
      expect(filtros.mes).toBe('2026-12'); // último mes del semestre 2026-2, al que pertenece el reporte de octubre
      expect(meses).toBe(5);
      expect(qa('app-graficas-mes article[aria-labelledby=g-tendencia] .columna')).toHaveSize(5);

      // La sección se vuelve a dibujar con la nueva consulta, pero la tendencia ya está pedida con esos mismos filtros.
      (qa('app-detalle-por-deporte .segmentado button')[1] as HTMLButtonElement).click();
      detectar();
      q<HTMLInputElement>('app-detalle-por-deporte .agrupar input').click();
      detectar();
      expect(servicio.getMensual).toHaveBeenCalledTimes(2);
      expect(servicio.getTendencia).toHaveBeenCalledTimes(1);
      expect(qa('app-graficas-mes article[aria-labelledby=g-tendencia] .columna')).toHaveSize(5);
    });
  });

  it('facultad: la nota está siempre bajo el campo y, al aplicarla, aparece también el aviso sobre los resultados', () => {
    crear();
    expect(qa('.banner-info')).toHaveSize(0);

    poner('f-facultad', 'Salud');
    expect(q('#ayuda-facultad').textContent).toContain(AVISO_FACULTAD);
    expect(q<HTMLSelectElement>('#f-facultad').getAttribute('aria-describedby')).toBe('ayuda-facultad');

    aplicar();
    expect(qa('.banner-info').some(b => (b.textContent ?? '').includes(AVISO_FACULTAD))).toBeTrue();

    poner('f-facultad', '');
    aplicar();
    expect(qa('.banner-info').length).toBe(0);
  });

  it('"Limpiar filtros" deja solo el mes y vuelve a pedir el reporte', () => {
    crear();
    poner('f-genero', 'M');
    aplicar();
    servicio.getMensual.calls.reset();

    q<HTMLButtonElement>('.aplicados .btn-limpiar').click();
    detectar();

    const f = servicio.getMensual.calls.mostRecent().args[0];
    expect(f.genero).toBe('');
    expect(f.vinculos).toEqual([]);
    expect(f.mes).toBe(mesInicial('2020-01'));
    expect(qa('.etiqueta-filtro').length).toBe(0);
  });

  // ── Estados ───────────────────────────────────────────────────────────────

  it('cargando: muestra el esqueleto con aviso para lectores de pantalla y no la tabla', () => {
    servicio.getMensual.and.returnValue(new Subject<ReporteMensualDTO>());
    crear();
    expect(component.estado).toBe('cargando');
    expect(q('.estado-carga').getAttribute('aria-busy')).toBe('true');
    expect(q('app-esqueleto')).not.toBeNull();
    expect(q('.tabla-detalle')).toBeNull();
    expect(q<HTMLButtonElement>('form.filtros button[type=submit]').disabled).toBeTrue();
  });

  it('sin datos del mes: lo dice y no confunde con los filtros', () => {
    servicio.getMensual.and.returnValue(of(reporte(VACIO)));
    crear();
    expect(component.estado).toBe('sinDatosDelMes');
    expect(q('.vacio').getAttribute('role')).toBe('status');
    expect(q('.vacio').textContent).toContain('No hay datos de este mes');
    expect(q('.tabla-detalle')).toBeNull();
  });

  it('vacío por filtros: dice "No hay resultados con estos filtros", nombra los filtros y ofrece quitarlos o limpiarlos', () => {
    crear();
    servicio.getMensual.and.returnValue(of(reporte(VACIO)));
    poner('f-genero', 'M');
    aplicar();

    expect(component.estado).toBe('vacioPorFiltros');
    expect(q('app-sin-resultados .mensaje').tagName).toBe('OUTPUT');
    expect(q('app-sin-resultados').querySelector('[role=status]')).toBeNull();
    expect(q('app-sin-resultados .mensaje').textContent).toContain('No hay resultados con estos filtros');
    expect(q('app-sin-resultados .filtros-activos').textContent).toContain('Género: Hombres');
    expect(qa('app-sin-resultados .botones button').map(b => (b.textContent ?? '').trim())).toEqual(['Quitar género', 'Limpiar filtros']);
    servicio.getMensual.calls.reset();
    servicio.getMensual.and.returnValue(of(reporte()));
    qa('app-sin-resultados .botones button')[1].click();
    detectar();
    expect(servicio.getMensual).toHaveBeenCalledTimes(1);
  });

  it('error: aviso con role=alert y "Reintentar" que vuelve a pedir el reporte', () => {
    servicio.getMensual.and.returnValue(throwError(() => ({ status: 500 })));
    crear();
    expect(component.estado).toBe('error');
    expect(q('.banner-error').getAttribute('role')).toBe('alert');

    servicio.getMensual.and.returnValue(of(reporte()));
    q<HTMLButtonElement>('.banner-error button').click();
    detectar();
    expect(component.estado).toBe('listo');
  });

  it('error al cargar las opciones: reintentar vuelve a pedirlas', () => {
    servicio.getOpciones.and.returnValue(throwError(() => ({ status: 0 })));
    crear();
    expect(component.estado).toBe('error');
    expect(servicio.getMensual).not.toHaveBeenCalled();

    servicio.getOpciones.and.returnValue(of(OPCIONES));
    q<HTMLButtonElement>('.banner-error button').click();
    detectar();
    expect(servicio.getMensual).toHaveBeenCalledTimes(1);
  });

  it('403 del backend (en el reporte o en las opciones): "sin permiso", no un error genérico', () => {
    servicio.getMensual.and.returnValue(throwError(() => ({ status: 403 })));
    crear();
    expect(component.estado).toBe('sinPermiso');
    expect(q('.aviso-acceso').getAttribute('role')).toBe('alert');
    expect(q('.aviso-acceso').textContent).toContain('No tiene permiso para ver los reportes');
    expect(q('.banner-error')).toBeNull();
  });

  it('403 en las opciones: también "sin permiso"', () => {
    servicio.getOpciones.and.returnValue(throwError(() => ({ status: 403 })));
    crear();
    expect(component.estado).toBe('sinPermiso');
    expect(servicio.getMensual).not.toHaveBeenCalled();
  });

  for (const rol of ['Alumno', 'Instructor', 'Administrador']) {
    it(`rol ${rol}: no pide nada y muestra "sin permiso" (el backend también respondería 403)`, () => {
      crear(rol);
      expect(servicio.getOpciones).not.toHaveBeenCalled();
      expect(servicio.getMensual).not.toHaveBeenCalled();
      expect(q('.aviso-acceso').textContent).toContain('Solo el Coordinador');
      expect(q('form.filtros')).toBeNull();
    });
  }

  // ── Gráficas, tabla equivalente y accesibilidad ───────────────────────────

  it('las gráficas van en la misma pantalla, debajo del detalle por curso, en una sección cerrada que se abre con "Ver gráficos"', () => {
    crear();
    const seccion = q('app-graficas-mes');
    expect(seccion).not.toBeNull();
    expect(q('app-detalle-por-deporte').compareDocumentPosition(seccion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(q('#titulo-graficas').textContent).toContain('Gráficas');
    expect(qa('app-graficas-mes .tarjeta').length).toBe(0);
    const boton = q('app-graficas-mes .cabecera .btn-secundario') as HTMLButtonElement;
    expect(boton.textContent).toContain('Ver gráficos');
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    boton.click();
    detectar();
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(boton.textContent).toContain('Ocultar gráficos');
    expect(qa('app-graficas-mes .tarjeta').length).toBe(4);
    expect(qa('app-graficas-mes .tarjeta')[0].getAttribute('aria-labelledby')).toBe('g-tendencia');
    expect(qa('app-graficas-mes .dona')[0].getAttribute('aria-label')).toContain('Hombres: 400');
  });

  it('la medida elegida en las gráficas se conserva en el reporte (también la usa el PDF)', () => {
    crear();
    (q('app-graficas-mes .cabecera .btn-secundario') as HTMLButtonElement).click();
    detectar();
    (qa('app-graficas-mes .segmentado button')[1] as HTMLButtonElement).click();
    detectar();
    expect(component.medida).toBe('inscritos');
    expect(q('app-graficas-mes .dona').getAttribute('aria-label')).toContain('Hombres: 13');
  });

  it('el estado de las gráficas no se guarda en el navegador', () => {
    const guardar = spyOn(Storage.prototype, 'setItem');
    crear();
    (q('app-graficas-mes .cabecera .btn-secundario') as HTMLButtonElement).click();
    detectar();
    expect(guardar).not.toHaveBeenCalled();
  });

  it('la tabla de detalle tiene encabezados con alcance y el color no es lo único que distingue a hombres y mujeres', () => {
    crear();
    expect(qa('app-detalle-por-deporte thead th').every(th => th.hasAttribute('scope'))).toBeTrue();
    expect(qa('app-detalle-por-deporte tbody th[scope=row]').length).toBe(4);   // 4 deportes con un solo curso: una fila cada uno
    expect(texto()).toContain('Hombres');
    expect(texto()).toContain('Mujeres');
  });

  it('pestañas: "Reporte mensual" activa y enlace a "Clases y horas"', () => {
    crear();
    const pestanas = qa('.pestana');
    expect(pestanas.length).toBe(3);
    expect(pestanas[0].classList).toContain('activa');
    expect(pestanas[0].getAttribute('aria-current')).toBe('page');
    expect(pestanas[1].getAttribute('href')).toBe('/reportes/clases');
  });

  // ── Calidad visual ────────────────────────────────────────────────────────

  it('cada indicador explica en una frase qué mide', () => {
    crear();
    const ayudas = qa('.cifra .que-mide').map(a => (a.textContent ?? '').trim());
    expect(ayudas.length).toBe(4);
    expect(ayudas[1]).toContain('Asistencias presentes');
    ayudas.forEach(a => expect(a.length).toBeGreaterThan(20));
  });

  // ── Resumen por deporte e instructor ──────────────────────────────────────

  describe('pestaña "Por deporte e instructor"', () => {
    const abrirPestana = async (): Promise<void> => {
      await TestBed.inject(Router).navigateByUrl('/reportes/mensual/instructores');
      detectar();
    };
    const volverAGeneral = async (): Promise<void> => {
      await TestBed.inject(Router).navigateByUrl('/reportes/mensual');
      detectar();
    };
    const pestanas = (): HTMLAnchorElement[] => qa('nav.pestanas a.pestana') as HTMLAnchorElement[];

    it('la barra tiene Reporte mensual, Clases y horas y Por deporte e instructor (en ese orden), con la activa marcada', async () => {
      crear();
      expect(pestanas().map(a => a.textContent!.trim())).toEqual(['Reporte mensual', 'Clases y horas', 'Por deporte e instructor']);
      expect(pestanas().map(a => a.getAttribute('aria-current'))).toEqual(['page', null, null]);
      expect(q('nav.pestanas').getAttribute('aria-label')).toBe('Tipo de reporte');
      await abrirPestana();
      expect(pestanas().map(a => a.getAttribute('aria-current'))).toEqual([null, null, 'page']);
      expect(pestanas()[2].getAttribute('href')).toBe('/reportes/mensual/instructores');
    });

    it('las pestañas son enlaces con teclado nativo y sin tabindex negativo', () => {
      crear();
      pestanas().forEach(a => { expect(a.tabIndex).toBeGreaterThanOrEqual(0); expect(a.getAttribute('href')).toBeTruthy(); });
    });

    it('el resumen NO se pide ni se dibuja mientras no se abre la pestaña', () => {
      crear();
      expect(servicio.getResumenDeporteInstructor).not.toHaveBeenCalled();
      expect(q('app-resumen-instructor')).toBeNull();
    });

    it('al abrir la pestaña se pide una sola vez, con los filtros aplicados, y se ve el resumen sin el reporte general', async () => {
      crear();
      await abrirPestana();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
      expect(servicio.getResumenDeporteInstructor.calls.mostRecent().args[0].mes).toBe(component.aplicados.mes);
      expect(q('.panel-instructores').hidden).toBeFalse();
      expect(q('app-detalle-por-deporte')).toBeNull();
      expect(q('form.filtros')).not.toBeNull();                              // los filtros siguen siendo comunes
    });

    it('al volver a la pestaña con los mismos filtros no se vuelve a pedir', async () => {
      crear();
      await abrirPestana();
      await volverAGeneral();
      expect(q('.panel-instructores').hidden).toBeTrue();
      expect(q('app-detalle-por-deporte')).not.toBeNull();
      await abrirPestana();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
    });

    it('"Aplicar" con los mismos filtros, estando en la pestaña, tampoco repite el pedido', async () => {
      crear();
      await abrirPestana();
      aplicar();
      expect(servicio.getMensual).toHaveBeenCalledTimes(2);
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
    });

    it('si los filtros cambian en la pestaña, se pide de nuevo con los nuevos', async () => {
      crear();
      await abrirPestana();
      poner('f-deporte', 'Voleibol');
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);   // sin pulsar "Aplicar" no cambia nada
      aplicar();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(2);
      expect(servicio.getResumenDeporteInstructor.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ disciplina: 'Voleibol', vinculos: [], agruparFuncionarios: false }));
    });

    it('si los filtros cambian con la pestaña cerrada, no se pide hasta abrirla (y entonces, una vez)', async () => {
      crear();
      await abrirPestana();
      await volverAGeneral();
      poner('f-deporte', 'Voleibol');
      aplicar();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
      await abrirPestana();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(2);
      expect(servicio.getResumenDeporteInstructor.calls.mostRecent().args[0].disciplina).toBe('Voleibol');
    });

    it('agrupar funcionarios en "Detalle por curso" no vuelve a pedir el resumen', async () => {
      crear();
      await abrirPestana();
      await volverAGeneral();
      component.cambiarAgrupacion(true);
      detectar();
      await abrirPestana();
      expect(servicio.getMensual).toHaveBeenCalledTimes(2);
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
    });
  });

  // ── Exportación ───────────────────────────────────────────────────────────

  it('exportar PDF solo está disponible con el reporte listo; Excel queda como pendiente explícito', () => {
    crear();
    const pdf = qa('.filtros-acciones .btn-secundario')[0] as HTMLButtonElement;
    expect(pdf.textContent).toContain('Exportar PDF');
    expect(pdf.disabled).toBeFalse();
    expect(texto()).toContain('La exportación a Excel está pendiente');

    servicio.getMensual.and.returnValue(of(reporte(VACIO)));
    aplicar();
    expect((qa('.filtros-acciones .btn-secundario')[0] as HTMLButtonElement).disabled).toBeTrue();
  });

  // ── Quitar filtros desde las etiquetas y frase de resumen ────────────────

  describe('filtros aplicados que se pueden quitar', () => {
    const chip = (nombre: string): HTMLButtonElement | null =>
      qa('.etiqueta-filtro button.quitar').find(b => (b.getAttribute('aria-label') ?? '').startsWith('Quitar filtro ' + nombre)) as HTMLButtonElement ?? null;
    const abrirGraficas = (): void => { (q('app-graficas-mes .cabecera .btn-secundario') as HTMLButtonElement).click(); detectar(); };

    it('el rótulo "Filtros aplicados:" y una etiqueta por filtro, cada una con su botón × y nombre accesible; el mes no se puede quitar', () => {
      crear();
      poner('f-genero', 'M');
      poner('f-facultad', 'Salud');
      aplicar();
      expect(q('#rotulo-aplicados').textContent).toContain('Filtros aplicados:');
      expect(q('.etiquetas').getAttribute('aria-labelledby')).toBe('rotulo-aplicados');
      expect(chip('Género')!.getAttribute('aria-label')).toBe('Quitar filtro Género: Hombres');
      expect(chip('Facultad')!.getAttribute('aria-label')).toBe('Quitar filtro Facultad: Salud');
      expect(qa('.etiqueta-filtro').find(e => textoEtiqueta(e).startsWith('Mes:'))!.querySelector('button')).toBeNull();
      expect(qa('.etiqueta-filtro')).toHaveSize(3);        // Mes, Género y Facultad: sin etiquetas duplicadas
    });

    it('quitar una etiqueta aplica al instante los filtros que ya estaban aplicados menos ese, con un solo pedido del reporte', () => {
      crear();
      poner('f-genero', 'M');
      poner('f-categoria', 'Recreativo');
      aplicar();
      servicio.getMensual.calls.reset();
      chip('Género')!.click();
      detectar();
      expect(servicio.getMensual).toHaveBeenCalledTimes(1);
      const f = servicio.getMensual.calls.mostRecent().args[0];
      expect(f.genero).toBe('');
      expect(f.modalidad).toBe('Recreativo');
      expect(q<HTMLSelectElement>('#f-genero').value).toBe('');
      expect(chip('Género')).toBeNull();
      expect(chip('Categoría')).not.toBeNull();
    });

    it('un cambio sin aplicar en el formulario no se cuela al quitar una etiqueta', () => {
      crear();
      poner('f-genero', 'M');
      aplicar();
      poner('f-deporte', 'Voleibol');                      // escrito pero sin aplicar
      chip('Género')!.click();
      detectar();
      expect(servicio.getMensual.calls.mostRecent().args[0].disciplina).toBe('');
    });

    it('quitar la facultad limpia también el programa (y quitar solo el programa conserva la facultad)', () => {
      crear();
      poner('f-facultad', 'Salud');
      poner('f-programa', 'Programa ficticio A');
      aplicar();
      expect(servicio.getMensual.calls.mostRecent().args[0].programa).toBe('Programa ficticio A');
      chip('Programa')!.click();
      detectar();
      expect(servicio.getMensual.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ facultad: 'Salud', programa: '' }));
      poner('f-programa', 'Programa ficticio A');
      aplicar();
      servicio.getMensual.calls.reset();
      chip('Facultad')!.click();
      detectar();
      expect(servicio.getMensual).toHaveBeenCalledTimes(1);
      expect(servicio.getMensual.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ facultad: '', programa: '' }));
      expect(q<HTMLSelectElement>('#f-facultad').value).toBe('');
      expect(q<HTMLSelectElement>('#f-programa').value).toBe('');
      expect(q<HTMLSelectElement>('#f-programa').disabled).toBeTrue();
    });

    it('quitar el filtro de curso lo vuelve a "Todos" en el formulario y en lo pedido', () => {
      crear();
      component.formulario.patchValue({ curso: { categoria: 'Recreativo', curso: 'Curso ficticio' } });
      aplicar();
      expect(servicio.getMensual.calls.mostRecent().args[0].curso).not.toBeNull();
      chip('Curso')!.click();
      detectar();
      expect(servicio.getMensual.calls.mostRecent().args[0].curso).toBeNull();
      expect(component.formulario.value.curso).toBeNull();
    });

    it('con gráficas abiertas, quitar una etiqueta vuelve a pedir la tendencia una sola vez con los filtros nuevos; el reporte también una sola vez', () => {
      crear();
      poner('f-genero', 'F');
      aplicar();
      abrirGraficas();
      expect(servicio.getTendencia).toHaveBeenCalledTimes(1);
      expect(servicio.getTendencia.calls.mostRecent().args[0].genero).toBe('F');
      servicio.getMensual.calls.reset();
      chip('Género')!.click();
      detectar();
      expect(servicio.getMensual).toHaveBeenCalledTimes(1);
      expect(servicio.getTendencia).toHaveBeenCalledTimes(2);
      expect(servicio.getTendencia.calls.mostRecent().args[0].genero).toBe('');
      expect(servicio.getTendencia.calls.mostRecent().args[1]).toBe(5);
      detectar();
      expect(servicio.getTendencia).toHaveBeenCalledTimes(2);
    });

    it('una etiqueta que no cambia lo que usa la tendencia (agrupar funcionarios) no la vuelve a pedir', () => {
      servicio.getMensual.and.returnValue(of(reporte()));
      crear();
      abrirGraficas();
      expect(servicio.getTendencia).toHaveBeenCalledTimes(1);
      q<HTMLInputElement>('app-detalle-por-deporte .agrupar input')?.click();
      detectar();
      expect(servicio.getTendencia.calls.count()).toBe(1);
    });

    it('con la frecuencia de asistencia de un solo curso, quitar un filtro que no la afecta no repite su pedido', () => {
      const unico = reporte({ filas: [reporte().filas[0]], detallePorDeporte: [] });
      servicio.getMensual.and.returnValue(of(unico));
      crear();
      poner('f-genero', 'F');
      aplicar();
      abrirGraficas();
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(1);
      chip('Género')!.click();
      detectar();
      expect(servicio.getInscritosCurso).toHaveBeenCalledTimes(1);
    });

    it('en la pestaña "Por deporte e instructor", quitar una etiqueta vuelve a pedir el resumen una sola vez con los filtros nuevos', async () => {
      crear();
      poner('f-genero', 'F');
      aplicar();
      await TestBed.inject(Router).navigateByUrl('/reportes/mensual/instructores');
      detectar();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(1);
      chip('Género')!.click();
      detectar();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(2);
      expect(servicio.getResumenDeporteInstructor.calls.mostRecent().args[0].genero).toBe('');
      detectar();
      expect(servicio.getResumenDeporteInstructor).toHaveBeenCalledTimes(2);
    });

    it('mientras se vuelve a pedir, las × están desactivadas (no se repite el pedido)', () => {
      crear();
      poner('f-genero', 'F');
      aplicar();
      servicio.getMensual.and.returnValue(new Subject<ReporteMensualDTO>());
      chip('Género')!.click();
      detectar();
      expect(component.estado).toBe('cargando');
      component.quitarFiltro('genero');
      expect(servicio.getMensual.calls.count()).toBe(3);   // carga inicial, aplicar y el quitar: nunca uno más
    });

    it('desde el mensaje de "No hay resultados", "Quitar <filtro>" hace lo mismo que la ×', () => {
      crear();
      poner('f-genero', 'M');
      poner('f-facultad', 'Salud');
      servicio.getMensual.and.returnValue(of(reporte(VACIO)));
      aplicar();
      expect(qa('app-sin-resultados .botones button').map(b => (b.textContent ?? '').trim())).toEqual(['Quitar facultad', 'Quitar género', 'Limpiar filtros']);
      servicio.getMensual.calls.reset();
      servicio.getMensual.and.returnValue(of(reporte()));
      qa('app-sin-resultados .botones button')[0].click();
      detectar();
      expect(servicio.getMensual).toHaveBeenCalledTimes(1);
      expect(servicio.getMensual.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ facultad: '', genero: 'M' }));
      expect(component.estado).toBe('listo');
    });

    it('el mensaje de vacío con la combinación imposible repite el aviso de administrativos y contratistas', () => {
      crear();
      poner('f-dirigido', 'FUNCIONARIO');
      poner('f-facultad', 'Salud');
      servicio.getMensual.and.returnValue(of(reporte(VACIO)));
      aplicar();
      expect(q('app-sin-resultados .aviso-combinacion').textContent).toContain('administrativos y contratistas');
      expect(q('app-sin-resultados .filtros-activos').textContent).toContain('Dirigido a: Solo para funcionarios');
    });

    it('la frase de resumen usa los totales del reporte (no los de la tendencia) y nombra los filtros', () => {
      crear();
      const t = reporte().totales!;
      expect(q('.frase-resumen').tagName).toBe('OUTPUT');
      expect(q('.frase-resumen').textContent).toContain(`Mostrando ${formatoNumero(t.inscritosTotal)} inscritos y ${formatoNumero(t.atencionesTotal)} atenciones de `);
      poner('f-genero', 'F');
      aplicar();
      expect(q('.frase-resumen').textContent).toContain('Filtros: Género: Mujeres');
      abrirGraficas();
      expect(servicio.getTendencia).toHaveBeenCalled();
      expect(q('.frase-resumen').textContent).toContain(formatoNumero(t.atencionesTotal));
    });
  });
});
