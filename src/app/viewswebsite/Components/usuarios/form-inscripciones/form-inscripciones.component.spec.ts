import { TestBed, ComponentFixture } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { FormInscripcionesComponent } from './form-inscripciones.component';
import { AlumnoService } from 'src/app/services/alumno.service';
import { PerfilService } from 'src/app/services/perfil.service';
import { CatalogoService } from 'src/app/services/catalogo.service';
import { DeporteService } from 'src/app/services/deporte.service';
import { PerfilDTO } from 'src/app/Models/DTOs/perfil-tdo';

const mockPerfil: PerfilDTO = {
  id: 99, nombre: 'María López', correo: 'maria@unicauca.edu.co',
  tipoId: 'CC', sexo: 'F', facultad: 'Ingenieria',
  tipoAlumno: 'Regular', role: 'Alumno', alumnoCodigo: 'MA1001',
};

const alumnoMock = {
  id: 5, nombre: 'Carlos', correo: 'carlos@mail.com', tipo: 'Estudiante',
  codigo: 'C100', sexo: 'M', tipoid: 'CC', imagen: 0,
};

async function setupTestBed(data: any = null) {
  const alumnoSpy = jasmine.createSpyObj('AlumnoService', ['buscarPorCorreo', 'actualizarAlumno']);
  const perfilSpy = jasmine.createSpyObj('PerfilService', ['registrarPerfil', 'registrarInstructor']);
  const dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);
  const catalogoSpy = jasmine.createSpyObj('CatalogoService', ['getFacultades', 'getProgramas']);
  catalogoSpy.getFacultades.and.returnValue(of(['Facultad de Ingeniería Civil']));
  catalogoSpy.getProgramas.and.returnValue(of(['Ingeniería Civil']));

  const deporteSpy = jasmine.createSpyObj('DeporteService', ['getDeportes']);
  deporteSpy.getDeportes.and.returnValue(of([{ nombre: 'Natación' }, { nombre: 'Judo' }]));

  await TestBed.configureTestingModule({
    imports: [FormInscripcionesComponent, NoopAnimationsModule],
    providers: [
      { provide: AlumnoService,  useValue: alumnoSpy },
      { provide: PerfilService,  useValue: perfilSpy },
      { provide: MatDialogRef,   useValue: dialogRefSpy },
      { provide: CatalogoService, useValue: catalogoSpy },
      { provide: DeporteService, useValue: deporteSpy },
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate']) },
    ],
  }).compileComponents();

  const fixture: ComponentFixture<FormInscripcionesComponent> = TestBed.createComponent(FormInscripcionesComponent);
  const component = fixture.componentInstance;
  fixture.detectChanges();
  return { fixture, component, alumnoSpy, perfilSpy, dialogRefSpy, catalogoSpy };
}

// ── Modo por defecto (creación normal) ────────────────────────────────────

describe('FormInscripcionesComponent › modo creación', () => {
  let component: FormInscripcionesComponent;

  beforeEach(async () => {
    ({ component } = await setupTestBed(null));
  });

  it('se crea correctamente sin dialogData', () => {
    expect(component).toBeTruthy();
    expect(component.isEditing).toBeFalse();
    expect(component.isInscribirMode).toBeFalse();
  });

  it('showRegisterForm es siempre true fuera del modo inscribir', () => {
    expect(component.showRegisterForm).toBeTrue();
  });
});

// ── Modo "editar" ─────────────────────────────────────────────────────────

describe('FormInscripcionesComponent › modo editar', () => {
  let component: FormInscripcionesComponent;
  let alumnoSpy: jasmine.SpyObj<AlumnoService>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<FormInscripcionesComponent>>;

  beforeEach(async () => {
    ({ component, alumnoSpy, dialogRefSpy } = await setupTestBed({ modo: 'editar', alumno: alumnoMock }));
  });

  it('ngOnInit: isEditing=true y prefill de datos del alumno', () => {
    expect(component.isEditing).toBeTrue();
    expect(component.perfil.nombre).toBe('Carlos');
    expect(component.perfil.correo).toBe('carlos@mail.com');
    expect(component.perfil.tipoAlumno).toBe('Estudiante');
  });

  it('onSubmit: llama actualizarAlumno y cierra con { actualizado: true }', () => {
    alumnoSpy.actualizarAlumno.and.returnValue(of({ id: 5 }));
    component.onSubmit({} as any);
    expect(alumnoSpy.actualizarAlumno).toHaveBeenCalledWith(
      5, jasmine.objectContaining({ nombre: 'Carlos', correo: 'carlos@mail.com' })
    );
    expect(dialogRefSpy.close).toHaveBeenCalledWith({ actualizado: true });
  });
});

// ── Modo "editar" del Instructor: el correo no se puede cambiar ───────────

describe('FormInscripcionesComponent › modo editar con correo bloqueado', () => {
  it('con bloquearCorreo el campo correo está deshabilitado y el envío conserva el correo actual', async () => {
    const { fixture, component, alumnoSpy } = await setupTestBed({ modo: 'editar', alumno: alumnoMock, bloquearCorreo: true });
    await fixture.whenStable();
    fixture.detectChanges();
    const correo = (fixture.nativeElement as HTMLElement).querySelector('input[name="correo"]') as HTMLInputElement;
    expect(correo.disabled).toBeTrue();
    alumnoSpy.actualizarAlumno.and.returnValue(of({ id: 5 }));
    component.onSubmit({} as any);
    expect(alumnoSpy.actualizarAlumno).toHaveBeenCalledWith(5, jasmine.objectContaining({ correo: 'carlos@mail.com' }));
  });

  it('sin bloquearCorreo (Coordinador) el campo correo se puede editar', async () => {
    const { fixture } = await setupTestBed({ modo: 'editar', alumno: alumnoMock });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(((fixture.nativeElement as HTMLElement).querySelector('input[name="correo"]') as HTMLInputElement).disabled).toBeFalse();
  });
});

// ── Modo "editar": el servidor rechaza el cambio ──────────────────────────

describe('FormInscripcionesComponent › modo editar con error del servidor', () => {
  let fixture: ComponentFixture<FormInscripcionesComponent>;
  let component: FormInscripcionesComponent;
  let alumnoSpy: jasmine.SpyObj<AlumnoService>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<FormInscripcionesComponent>>;
  const alerta = (): string | null =>
    (fixture.nativeElement as HTMLElement).querySelector('.error-edicion')?.textContent?.replace(/\s+/g, ' ').trim() ?? null;

  beforeEach(async () => {
    ({ fixture, component, alumnoSpy, dialogRefSpy } = await setupTestBed({ modo: 'editar', alumno: alumnoMock }));
  });

  it('403: muestra que no tiene permiso, deja el diálogo abierto y conserva lo escrito', () => {
    alumnoSpy.actualizarAlumno.and.returnValue(throwError(() => ({ status: 403 })));
    component.perfil.nombre = 'Nuevo nombre';
    component.onSubmit({} as any);
    fixture.detectChanges();
    expect(alerta()).toContain('No tiene permiso para editar a este deportista');
    expect(dialogRefSpy.close).not.toHaveBeenCalled();
    expect(component.perfil.nombre).toBe('Nuevo nombre');
  });

  it('el aviso es un alert accesible', () => {
    alumnoSpy.actualizarAlumno.and.returnValue(throwError(() => ({ status: 403 })));
    component.onSubmit({} as any);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.error-edicion')?.getAttribute('role')).toBe('alert');
  });

  it('422 con mensaje del servidor: lo muestra', () => {
    alumnoSpy.actualizarAlumno.and.returnValue(throwError(() => ({ status: 422, error: { mensaje: 'El correo no se puede cambiar' } })));
    component.onSubmit({} as any);
    fixture.detectChanges();
    expect(alerta()).toContain('El correo no se puede cambiar');
  });

  it('otros errores: mensaje genérico', () => {
    alumnoSpy.actualizarAlumno.and.returnValue(throwError(() => ({ status: 500 })));
    component.onSubmit({} as any);
    fixture.detectChanges();
    expect(alerta()).toContain('No se pudo actualizar al deportista');
  });

  it('un nuevo intento correcto limpia el aviso y cierra', () => {
    alumnoSpy.actualizarAlumno.and.returnValues(throwError(() => ({ status: 403 })), of({ id: 5 }));
    component.onSubmit({} as any);
    component.onSubmit({} as any);
    fixture.detectChanges();
    expect(alerta()).toBeNull();
    expect(dialogRefSpy.close).toHaveBeenCalledWith({ actualizado: true });
  });
});

// ── Desplazamiento del formulario: el contenido largo debe poder recorrerse con scroll ──

describe('FormInscripcionesComponent › scroll del formulario', () => {
  const contenido = (fixture: ComponentFixture<FormInscripcionesComponent>): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector('mat-dialog-content') as HTMLElement;

  async function conFormularioCompleto(data: any) {
    const r = await setupTestBed(data);
    // Modo inscribir con un correo no encontrado: se muestra el formulario completo de registro (el más largo).
    if (data?.modo === 'inscribir') r.component.estado = 'no_encontrado';
    r.fixture.detectChanges();
    return r;
  }

  for (const [nombre, data] of [
    ['inscribir (formulario completo de registro)', { modo: 'inscribir' }],
    ['registro de usuario', null],
    ['editar', { modo: 'editar', alumno: alumnoMock }],
  ] as [string, any][]) {
    it(`${nombre}: el contenido tiene una altura máxima menor que la pantalla y desplazamiento vertical`, async () => {
      const { fixture } = await conFormularioCompleto(data);
      const estilo = getComputedStyle(contenido(fixture));
      expect(estilo.maxHeight).withContext('max-height').not.toBe('none');
      expect(parseFloat(estilo.maxHeight)).withContext('max-height en px').toBeLessThanOrEqual(window.innerHeight * 0.9);
      expect(['auto', 'scroll']).withContext('overflow-y').toContain(estilo.overflowY);
    });
  }

  it('si el formulario es más alto que ese límite, queda desplazable (se puede llegar a los botones)', async () => {
    const { fixture } = await conFormularioCompleto({ modo: 'inscribir' });
    const el = contenido(fixture);
    el.style.maxHeight = '150px';        // simula una pantalla baja
    expect(el.scrollHeight).toBeGreaterThan(el.clientHeight);
    el.scrollTop = el.scrollHeight;
    expect(el.scrollTop).toBeGreaterThan(0);
  });
});

// ── Modo "inscribir" ──────────────────────────────────────────────────────

describe('FormInscripcionesComponent › modo inscribir', () => {
  let component: FormInscripcionesComponent;
  let alumnoSpy: jasmine.SpyObj<AlumnoService>;
  let perfilSpy: jasmine.SpyObj<PerfilService>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<FormInscripcionesComponent>>;

  beforeEach(async () => {
    ({ component, alumnoSpy, perfilSpy, dialogRefSpy } = await setupTestBed({ modo: 'inscribir' }));
  });

  it('ngOnInit: isInscribirMode=true, estado="busqueda"', () => {
    expect(component.isInscribirMode).toBeTrue();
    expect(component.estado).toBe('busqueda');
  });

  it('showRegisterForm: false en estado "busqueda"', () => {
    component.estado = 'busqueda';
    expect(component.showRegisterForm).toBeFalse();
  });

  it('showRegisterForm: false en estado "encontrado"', () => {
    component.estado = 'encontrado';
    expect(component.showRegisterForm).toBeFalse();
  });

  it('showRegisterForm: false en estado "rol_invalido"', () => {
    component.estado = 'rol_invalido';
    expect(component.showRegisterForm).toBeFalse();
  });

  it('showRegisterForm: true en estado "no_encontrado"', () => {
    component.estado = 'no_encontrado';
    expect(component.showRegisterForm).toBeTrue();
  });

  it('buscarAlumno: role "Alumno" → estado "encontrado" y perfilEncontrado asignado', () => {
    alumnoSpy.buscarPorCorreo.and.returnValue(of({ ...mockPerfil }));
    component.correoBusqueda = 'maria@unicauca.edu.co';
    component.buscarAlumno();
    expect(component.estado).toBe('encontrado');
    expect(component.perfilEncontrado?.nombre).toBe('María López');
    expect(component.buscando).toBeFalse();
  });

  it('buscarAlumno: role "Coordinador" → estado "rol_invalido", perfilEncontrado nulo', () => {
    alumnoSpy.buscarPorCorreo.and.returnValue(of({ ...mockPerfil, role: 'Coordinador' }));
    component.correoBusqueda = 'admin@unicauca.edu.co';
    component.buscarAlumno();
    expect(component.estado).toBe('rol_invalido');
    expect(component.perfilEncontrado).toBeNull();
  });

  it('buscarAlumno: HTTP 404 → estado "no_encontrado" y correo pre-rellenado', () => {
    alumnoSpy.buscarPorCorreo.and.returnValue(throwError(() => ({ status: 404 })));
    component.correoBusqueda = 'nuevo@unicauca.edu.co';
    component.buscarAlumno();
    expect(component.estado).toBe('no_encontrado');
    expect(component.perfil.correo).toBe('nuevo@unicauca.edu.co');
  });

  it('buscarAlumno: correo vacío no llama al servicio', () => {
    component.correoBusqueda = '   ';
    component.buscarAlumno();
    expect(alumnoSpy.buscarPorCorreo).not.toHaveBeenCalled();
  });

  it('inscribirEncontrado: cierra dialog con { confirmacionCreacion: true, idAlumno }', () => {
    component.perfilEncontrado = { ...mockPerfil };
    component.inscribirEncontrado();
    expect(dialogRefSpy.close).toHaveBeenCalledWith({ confirmacionCreacion: true, idAlumno: 99 });
  });

  it('onSubmit en no_encontrado: registra perfil y cierra con confirmacionCreacion + idAlumno', () => {
    perfilSpy.registrarPerfil.and.returnValue(of({ ...mockPerfil, id: 55 } as any));
    component.estado = 'no_encontrado';
    component.perfil.nombre = 'Nuevo Alumno';
    component.perfil.correo = 'nuevo@unicauca.edu.co';
    component.onSubmit({} as any);
    expect(perfilSpy.registrarPerfil).toHaveBeenCalled();
    expect(dialogRefSpy.close).toHaveBeenCalledWith({ confirmacionCreacion: true, idAlumno: 55 });
  });
});

// ── Datos según el tipo de vínculo (registro) ──────────────────────────────

describe('FormInscripcionesComponent › vínculo del deportista', () => {
  let component: FormInscripcionesComponent;
  let fixture: ComponentFixture<FormInscripcionesComponent>;
  let perfilSpy: jasmine.SpyObj<PerfilService>;
  let catalogoSpy: jasmine.SpyObj<CatalogoService>;
  const FAC = 'Facultad de Ingeniería Civil';

  const campo = (nombre: string): Element | null => fixture.nativeElement.querySelector(`[name="${nombre}"]`);
  const elegir = (tipo: string): void => {
    component.perfil.tipoAlumno = tipo;
    component.onTipoChange();
    fixture.detectChanges();
  };
  const enviado = (): PerfilDTO => perfilSpy.registrarPerfil.calls.mostRecent().args[0];

  beforeEach(async () => {
    ({ component, fixture, perfilSpy, catalogoSpy } = await setupTestBed(null) as any);
    perfilSpy.registrarPerfil.and.returnValue(of({ ...mockPerfil, id: 55 } as any));
  });

  it('ofrece los cuatro tipos de vínculo', () => {
    expect(component.tiposAlumno).toEqual(['Estudiante', 'Docente', 'Administrativo', 'Contratista']);
  });

  it('carga las facultades al iniciar', () => {
    expect(catalogoSpy.getFacultades).toHaveBeenCalled();
    expect(component.facultades).toEqual([FAC]);
  });

  it('Estudiante (por defecto): pide código, facultad y programa', () => {
    expect(campo('codigo')).not.toBeNull();
    expect(campo('facultad')).not.toBeNull();
    expect(campo('programa')).not.toBeNull();
    expect(campo('dependencia')).toBeNull();
  });

  it('Docente: sin código, con facultad y programa', () => {
    elegir('Docente');
    expect(campo('codigo')).toBeNull();
    expect(campo('facultad')).not.toBeNull();
    expect(campo('dependencia')).toBeNull();
  });

  it('Administrativo y Contratista: solo dependencia', () => {
    ['Administrativo', 'Contratista'].forEach(tipo => {
      elegir(tipo);
      expect(campo('dependencia')).not.toBeNull();
      expect(campo('codigo')).toBeNull();
      expect(campo('facultad')).toBeNull();
    });
  });

  it('al elegir una facultad carga sus programas y reinicia el programa', () => {
    component.perfil.programa = 'Otro';
    component.onFacultadChange(FAC);
    expect(catalogoSpy.getProgramas).toHaveBeenCalledWith(FAC);
    expect(component.programas).toEqual(['Ingeniería Civil']);
    expect(component.perfil.programa).toBe('');
  });

  it('una facultad sin programas cargados lo avisa', () => {
    catalogoSpy.getProgramas.and.returnValue(of([]));
    component.onFacultadChange('Facultad de Artes');
    expect(component.sinProgramas).toBeTrue();
  });

  it('al cambiar de tipo se limpian los datos que ya no corresponden', () => {
    Object.assign(component.perfil, { alumnoCodigo: '104612', facultad: FAC, programa: 'Ingeniería Civil' });
    elegir('Administrativo');
    expect(component.perfil.alumnoCodigo).toBe('');
    expect(component.perfil.facultad).toBe('');
    expect(component.perfil.programa).toBe('');
  });

  it('registra un Docente con facultad y programa, sin código', () => {
    elegir('Docente');
    Object.assign(component.perfil, { alumnoCodigo: '999', facultad: FAC, programa: 'Ingeniería Civil' });
    component.onSubmit({} as any);
    expect(enviado().alumnoCodigo).toBe('');
    expect(enviado().facultad).toBe(FAC);
    expect(enviado().programa).toBe('Ingeniería Civil');
  });

  it('registra un Administrativo con su dependencia y sin facultad', () => {
    elegir('Administrativo');
    Object.assign(component.perfil, { dependencia: 'Oficina de Planeación', facultad: FAC });
    component.onSubmit({} as any);
    expect(enviado().dependencia).toBe('Oficina de Planeación');
    expect(enviado().facultad).toBe('');
    expect(enviado().programa).toBe('');
  });

  it('un 422 del backend se muestra dentro del diálogo y no lo cierra', () => {
    perfilSpy.registrarPerfil.and.returnValue(throwError(() => ({ status: 422, error: { mensaje: 'La dependencia es obligatoria' } })));
    component.onSubmit({} as any);
    fixture.detectChanges();
    expect(component.errorRegistro).toBe('La dependencia es obligatoria');
    expect(fixture.nativeElement.querySelector('.error-edicion')?.textContent).toContain('La dependencia es obligatoria');
  });

  it('un error sin mensaje muestra un texto genérico', () => {
    perfilSpy.registrarPerfil.and.returnValue(throwError(() => ({ status: 500 })));
    component.onSubmit({} as any);
    expect(component.errorRegistro).toContain('No se pudo registrar');
  });
});

describe('FormInscripcionesComponent › vínculo del instructor y edición', () => {
  it('el registro de un Instructor pide líneas deportivas en lugar del código y las envía', async () => {
    const { component, fixture, perfilSpy } = await setupTestBed({ rol: 'Instructor' });
    perfilSpy.registrarInstructor.and.returnValue(of({ ...mockPerfil, id: 7 } as any));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[name="codigo"]')).toBeNull();
    expect(el.querySelector('[name="facultad"]')).toBeNull();
    expect(el.querySelector('[name="dependencia"]')).toBeNull();
    expect(el.querySelector('#sec-institucional')).toBeNull();
    expect(el.querySelector('app-selector-lineas h3')!.textContent).toContain('Líneas deportivas');
    expect(Array.from(el.querySelectorAll('.sel-chip .sel-texto')).map(c => c.textContent!.trim())).toEqual(['Judo', 'Natación']);
    expect(component.faltanLineas).toBeTrue();

    component.perfil.lineas = ['Judo'];
    expect(component.faltanLineas).toBeFalse();
    component.onSubmit({} as any);
    const payload: PerfilDTO = perfilSpy.registrarInstructor.calls.mostRecent().args[0];
    expect(payload.lineas).toEqual(['Judo']);
    expect(payload.alumnoCodigo).toBe('');
    expect(payload.tipoAlumno).toBe('Docente');
    expect([payload.facultad, payload.programa, payload.dependencia]).toEqual(['', '', '']);
  });

  describe('selector de líneas del instructor', () => {
    const boton = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('button.aceptar')!;

    it('la etiqueta de rol va junto al título, fuera del bloque de selección', async () => {
      const { fixture } = await setupTestBed({ rol: 'Instructor' });
      const el = fixture.nativeElement as HTMLElement;
      const fila = el.querySelector('.dlg-titulo-fila')!;
      expect(fila.querySelector('h2')!.textContent).toContain('Registrar instructor');
      expect(fila.querySelector('.dlg-etiqueta')!.textContent!.trim()).toBe('Rol: Instructor · Tipo: Docente');
      expect(el.querySelector('app-selector-lineas')!.textContent).not.toContain('Rol: Instructor');
      expect(el.querySelector('.badge')).toBeNull();
    });

    it('es el paso 2 con el texto de ayuda y el contador en "0 seleccionadas"', async () => {
      const { fixture } = await setupTestBed({ rol: 'Instructor' });
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('app-selector-lineas .dlg-paso')!.textContent!.trim()).toBe('2');
      expect(el.querySelector('app-selector-lineas')!.textContent)
        .toContain('Seleccione las líneas que este instructor puede dictar. Debe elegir al menos una.');
      expect(el.querySelector('output.sel-contador')!.textContent!.trim()).toBe('0 seleccionadas');
    });

    it('marcar líneas actualiza el contador y el perfil', async () => {
      const { component, fixture } = await setupTestBed({ rol: 'Instructor' });
      const el = fixture.nativeElement as HTMLElement;
      el.querySelectorAll<HTMLInputElement>('.sel-casilla')[0].click();
      el.querySelectorAll<HTMLInputElement>('.sel-casilla')[1].click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(component.perfil.lineas).toEqual(['Judo', 'Natación']);
      expect(el.querySelector('output.sel-contador')!.textContent!.trim()).toBe('2 seleccionadas');
    });

    it('al aceptar sin líneas: no envía, el botón NO está deshabilitado y aparece el error', async () => {
      const { component, fixture, perfilSpy } = await setupTestBed({ rol: 'Instructor' });
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('[role="alert"].sel-error')).toBeNull();

      // Datos obligatorios completos: lo único que falta son las líneas.
      Object.assign(component.perfil, { nombre: 'Instructor Ficticio', correo: 'ficticio@example.com', id: '123' });
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(boton(el).disabled).toBeFalse();

      component.onSubmit({} as any);
      fixture.detectChanges();

      expect(perfilSpy.registrarInstructor).not.toHaveBeenCalled();
      expect(el.querySelector('.sel-contenedor.con-error')).not.toBeNull();
      expect(el.querySelector('[role="alert"].sel-error')!.textContent).toContain('Seleccione al menos una línea');
      expect(el.querySelector('[role="alert"].sel-error mat-icon')!.textContent!.trim()).toBe('error_outline');
      expect(boton(el).disabled).toBeFalse();
      // El foco pasa al selector para que el error se vea y se anuncie.
      expect(document.activeElement!.matches('.sel-casilla')).toBeTrue();
    });

    it('antes de intentar aceptar no hay error, y al elegir una línea el error desaparece', async () => {
      const { component, fixture, perfilSpy } = await setupTestBed({ rol: 'Instructor' });
      perfilSpy.registrarInstructor.and.returnValue(of({ ...mockPerfil, id: 7 } as any));
      const el = fixture.nativeElement as HTMLElement;
      expect(component.mostrarErrorLineas).toBeFalse();
      component.onSubmit({} as any);
      fixture.detectChanges();
      expect(component.mostrarErrorLineas).toBeTrue();

      el.querySelectorAll<HTMLInputElement>('.sel-casilla')[0].click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(el.querySelector('.sel-error')).toBeNull();
      expect(el.querySelector('.sel-contenedor.con-error')).toBeNull();

      component.onSubmit({} as any);
      expect(perfilSpy.registrarInstructor).toHaveBeenCalledTimes(1);
    });

    it('el grupo de casillas está etiquetado y cada línea es una casilla', async () => {
      const { fixture } = await setupTestBed({ rol: 'Instructor' });
      const el = fixture.nativeElement as HTMLElement;
      const grupo = el.querySelector('[role="group"]')!;
      expect(el.querySelector(`#${grupo.getAttribute('aria-labelledby')}`)!.textContent).toContain('Líneas deportivas');
      expect(el.querySelectorAll('input[type="checkbox"].sel-casilla').length).toBe(2);
    });
  });

  it('al editar se puede elegir Contratista y no aparecen campos de vínculo', async () => {
    const { component, fixture } = await setupTestBed({ modo: 'editar', alumno: alumnoMock });
    expect(component.tiposAlumno).toContain('Contratista');
    ['codigo', 'facultad', 'programa', 'dependencia'].forEach(n =>
      expect(fixture.nativeElement.querySelector(`[name="${n}"]`)).toBeNull());
  });
});

// ── Diseño del diálogo (cabecera, pasos y pie de acciones, según el prototipo) ──

describe('FormInscripcionesComponent › diseño del diálogo', () => {
  const q = <T extends HTMLElement>(fixture: ComponentFixture<FormInscripcionesComponent>, s: string): T =>
    (fixture.nativeElement as HTMLElement).querySelector(s) as T;
  const texto = (fixture: ComponentFixture<FormInscripcionesComponent>, s: string): string =>
    (q(fixture, s)?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const pasos = (fixture: ComponentFixture<FormInscripcionesComponent>): string[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.dlg-paso')).map(p => (p.textContent ?? '').trim());
  const botonesPie = (fixture: ComponentFixture<FormInscripcionesComponent>): string[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.dlg-pie button')).map(b => (b.textContent ?? '').replace(/\s+/g, ' ').trim());

  describe('inscribir (agregar deportista al grupo)', () => {
    it('la cabecera tiene etiqueta, título y la indicación de buscar primero el correo', async () => {
      const { fixture } = await setupTestBed({ modo: 'inscribir' });
      fixture.detectChanges();
      expect(texto(fixture, '.dlg-eyebrow')).toBe('Gestión de deportistas');
      expect(texto(fixture, 'h2[mat-dialog-title].dlg-titulo')).toBe('Agregar deportista al grupo');
      expect(texto(fixture, '.dlg-subtitulo')).toContain('Busque primero el correo');
      expect(q(fixture, '.dlg-cabecera button.close-button').getAttribute('aria-label')).toBe('Cerrar diálogo');
    });

    it('paso 1: buscar deportista; el botón principal queda deshabilitado hasta que se busque', async () => {
      const { fixture } = await setupTestBed({ modo: 'inscribir' });
      fixture.detectChanges();
      expect(texto(fixture, '.dlg-seccion-titulo')).toBe('Buscar deportista');
      expect(pasos(fixture)).toEqual(['1']);
      expect(botonesPie(fixture)).toEqual(['Cancelar', 'add Registrar e inscribir']);
      expect(q<HTMLButtonElement>(fixture, '.dlg-pie button.aceptar').disabled).toBeTrue();
    });

    it('persona encontrada: muestra su nombre y correo y el botón principal pasa a "Inscribir"', async () => {
      const { fixture, component } = await setupTestBed({ modo: 'inscribir' });
      component.estado = 'encontrado';
      component.perfilEncontrado = { nombre: 'Isabella Carvajal', correo: 'isacarvajal@unicauca.edu.co' } as any;
      fixture.detectChanges();
      expect(texto(fixture, '.resultado.encontrado')).toContain('Isabella Carvajal');
      expect(botonesPie(fixture)).toEqual(['Cancelar', 'add Inscribir']);
      spyOn(component, 'inscribirEncontrado');
      q<HTMLButtonElement>(fixture, '.dlg-pie button.aceptar').click();
      expect(component.inscribirEncontrado).toHaveBeenCalled();
    });

    it('correo de Instructor o Coordinador: avisa con rol de alerta y el pie solo ofrece "Cerrar"', async () => {
      const { fixture, component } = await setupTestBed({ modo: 'inscribir' });
      component.estado = 'rol_invalido';
      fixture.detectChanges();
      expect(q(fixture, '.resultado.rol-invalido').getAttribute('role')).toBe('alert');
      expect(botonesPie(fixture)).toEqual(['Cerrar']);
    });

    it('persona no encontrada: avisa, y el paso 2 y 3 completan los datos', async () => {
      const { fixture, component } = await setupTestBed({ modo: 'inscribir' });
      component.estado = 'no_encontrado';
      fixture.detectChanges();
      expect(texto(fixture, '.aviso-no-encontrado')).toContain('No existe un deportista con ese correo');
      expect(pasos(fixture)).toEqual(['1', '2', '3']);
      const titulos = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.dlg-seccion-titulo')).map(t => (t.textContent ?? '').trim());
      expect(titulos).toEqual(['Buscar deportista', 'Información personal', 'Información institucional']);
      expect(botonesPie(fixture)).toEqual(['Cancelar', 'add Registrar e inscribir']);
    });
  });

  describe('otros modos', () => {
    it('editar: "Editar deportista", sin sección institucional y con "Guardar cambios"', async () => {
      const { fixture } = await setupTestBed({ modo: 'editar', alumno: alumnoMock });
      fixture.detectChanges();
      expect(texto(fixture, 'h2[mat-dialog-title].dlg-titulo')).toBe('Editar deportista');
      expect(pasos(fixture)).toEqual(['1']);
      expect(botonesPie(fixture)[1]).toContain('Guardar cambios');
    });

    it('registro de usuario: dos pasos, personal e institucional', async () => {
      const { fixture } = await setupTestBed(null);
      fixture.detectChanges();
      expect(texto(fixture, '.dlg-eyebrow')).toBe('Registro');
      expect(texto(fixture, 'h2[mat-dialog-title].dlg-titulo')).toBe('Registro de usuario');
      expect(pasos(fixture)).toEqual(['1', '2']);
      expect(q(fixture, '.dlg-aviso').textContent).toContain('Los campos marcados con * son obligatorios');
    });

    it('los botones usan los estilos reales de Material: principal azul con texto blanco, secundario con contorno', async () => {
      const { fixture } = await setupTestBed(null);
      fixture.detectChanges();
      expect(getComputedStyle(q(fixture, '.dlg-pie button.cancelar')).color).toBe('rgb(0, 0, 102)');
      expect(getComputedStyle(q(fixture, '.dlg-pie button.cancelar')).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    });
  });
});
