import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DetallePorDeporteComponent } from './detalle-por-deporte.component';
import { ConteoGeneroDTO, DetalleDeporteDTO, TotalGeneralDTO } from 'src/app/Models/DTOs/reporte-mensual-dto';

const conteo = (hombres: number, mujeres: number, sinDato = 0): ConteoGeneroDTO => ({ hombres, mujeres, sinDato, total: hombres + mujeres + sinDato });

/** Datos ficticios del diseño. */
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
const TOTAL: TotalGeneralDTO = { inscritos: conteo(14, 10), atenciones: conteo(14, 13), personasDistintasInscritas: 24, personasDistintasAtendidas: 14 };

describe('DetallePorDeporteComponent', () => {
  let fixture: ComponentFixture<DetallePorDeporteComponent>;
  let el: HTMLElement;

  const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const qa = (sel: string): HTMLElement[] => Array.from(el.querySelectorAll(sel)) as HTMLElement[];
  const detectar = (): void => fixture.detectChanges();
  const celdas = (fila: HTMLElement): string[] => Array.from(fila.querySelectorAll('td')).map(c => (c.textContent ?? '').trim());
  const filaDe = (nombre: string): HTMLElement =>
    qa('.vista-tabla tbody tr').find(f => f.querySelector('th')?.textContent?.includes(nombre)) as HTMLElement;

  const crear = (detalle: DetalleDeporteDTO[] = DETALLE, total: TotalGeneralDTO | null = TOTAL): void => {
    fixture = TestBed.createComponent(DetallePorDeporteComponent);
    fixture.componentInstance.detalle = detalle;
    fixture.componentInstance.total = total;
    fixture.componentInstance.ngOnChanges();
    el = fixture.nativeElement;
    detectar();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DetallePorDeporteComponent] }).compileComponents();
  });

  it('título, subtítulo y columnas: Curso | Inscritos (Total, Hombres, Mujeres) | Atenciones (Total, Hombres, Mujeres)', () => {
    crear();
    expect(q('.titulo').textContent!.trim()).toBe('Detalle por curso');
    expect(q('.subtitulo').textContent!.trim()).toBe('Inscritos: personas matriculadas este mes. Atenciones: cada vez que una persona asistió a una clase.');
    const subtitulos = qa('.vista-tabla thead .fila-subtitulos th').map(th => th.textContent!.trim());
    expect(subtitulos).toEqual(['Total', 'Hombres', 'Mujeres', 'Total', 'Hombres', 'Mujeres']);
    expect(qa('.vista-tabla thead tr:first-child th').map(th => th.textContent!.replace('?', '').trim())).toEqual(['Curso', 'Inscritos', 'Atenciones']);
  });

  it('nunca usa las abreviaturas "H" ni "M" como encabezado', () => {
    crear();
    const encabezados = qa('.vista-tabla thead th').map(th => th.textContent!.trim());
    expect(encabezados).not.toContain('H');
    expect(encabezados).not.toContain('M');
    expect(el.textContent).not.toMatch(/\b(Inscritos|Atenciones) [HM]\b/);
  });

  it('muestra exactamente los valores de ejemplo: cada curso (total, hombres, mujeres) en inscritos y atenciones', () => {
    crear();
    expect(celdas(filaDe('Ajedrez funcionarios'))).toEqual(['3', '2', '1', '6', '4', '2']);
    expect(celdas(filaDe('Atletismo semillero'))).toEqual(['10', '7', '3', '1', '0', '1']);
    expect(celdas(filaDe('Baloncesto masculino'))).toEqual(['6', '3', '3', '16', '8', '8']);
    expect(celdas(filaDe('Acondicionamiento físico nivel básico'))).toEqual(['5', '2', '3', '4', '2', '2']);
    expect(celdas(q('.vista-tabla tfoot tr'))).toEqual(['24', '14', '10', '27', '14', '13']);
    expect(q('.vista-tabla tfoot th').textContent!.trim()).toBe('Total general');
  });

  it('agrupa por deporte: fila de deporte con "N curso(s)" y sus subtotales, y los cursos debajo, en el orden recibido', () => {
    crear();
    const deportes = qa('.vista-tabla .fila-deporte');
    expect(deportes.map(f => f.querySelector('.nombre-deporte')!.textContent!.trim())).toEqual(['Ajedrez', 'Atletismo', 'Baloncesto', 'Pesas']);
    expect(deportes[0].querySelector('.n-cursos')!.textContent!.trim()).toBe('1 curso');
    expect(celdas(deportes[1])).toEqual(['10', '7', '3', '1', '0', '1']);
    const orden = qa('.vista-tabla tbody tr').map(f => f.className.includes('fila-deporte') ? 'D' : 'C').join('');
    expect(orden).toBe('DCDCDCDC');
  });

  it('el curso lleva su categoría y su público con las etiquetas pedidas (Estudiantes, Funcionarios, Toda la comunidad)', () => {
    crear();
    const etiquetas = (nombre: string): string[] => Array.from(filaDe(nombre).querySelectorAll('.etiqueta')).map(e => e.textContent!.trim());
    expect(etiquetas('Ajedrez funcionarios')).toEqual(['Recreativo', 'Funcionarios']);
    expect(etiquetas('Atletismo semillero')).toEqual(['Semillero', 'Estudiantes']);
    expect(etiquetas('Baloncesto masculino')).toEqual(['Recreativo', 'Toda la comunidad']);
    expect(filaDe('Ajedrez funcionarios').querySelector('.nombre-curso')!.textContent!.trim()).toBe('Ajedrez funcionarios');
  });

  it('encabezados con alcance y el nombre del curso como encabezado de fila', () => {
    crear();
    expect(qa('.vista-tabla thead th').every(th => th.hasAttribute('scope'))).toBeTrue();
    expect(qa('.vista-tabla tbody th').every(th => th.getAttribute('scope') === 'row')).toBeTrue();
  });

  describe('"Ver estudiantes"', () => {
    it('cada curso de la tabla lleva un botón con ícono y texto "Ver estudiantes" y nombre accesible con el curso', () => {
      crear();
      const botones = qa('.vista-tabla .ver-estudiantes') as HTMLButtonElement[];
      expect(botones).toHaveSize(4);
      expect(botones[2].textContent!.trim()).toContain('Ver estudiantes');
      expect(botones[2].getAttribute('aria-label')).toBe('Ver estudiantes de Baloncesto masculino');
      expect(botones[2].querySelector('mat-icon')!.getAttribute('aria-hidden')).toBe('true');
      expect(botones[2].type).toBe('button');
    });

    it('las filas de deporte no lo llevan, y cada tarjeta de celular sí', () => {
      crear();
      expect(qa('.vista-tabla .fila-deporte .ver-estudiantes')).toHaveSize(0);
      const tarjetas = qa('.vista-tarjetas .tarjeta-curso .ver-estudiantes');
      expect(tarjetas).toHaveSize(4);
      expect(tarjetas[0].getAttribute('aria-label')).toBe('Ver estudiantes de Ajedrez funcionarios');
    });

    it('al pulsarlo emite el par categoría + curso (nunca solo el nombre), en escritorio y en celular', () => {
      crear();
      const emitidos: { categoria: string; curso: string }[] = [];
      fixture.componentInstance.verEstudiantes.subscribe(c => emitidos.push(c));
      (qa('.vista-tabla .ver-estudiantes')[1] as HTMLButtonElement).click();
      (qa('.vista-tarjetas .ver-estudiantes')[2] as HTMLButtonElement).click();
      expect(emitidos).toEqual([
        { categoria: 'Semillero', curso: 'Atletismo semillero' },
        { categoria: 'Recreativo', curso: 'Baloncesto masculino' },
      ]);
    });
  });

  describe('contraer y expandir', () => {
    it('por defecto todo está expandido y el enlace dice "Contraer todo"', () => {
      crear();
      expect(qa('.vista-tabla .fila-curso').length).toBe(4);
      expect(q('.enlace').textContent!.trim()).toBe('Contraer todo');
      expect(qa('.vista-tabla .boton-deporte').every(b => b.getAttribute('aria-expanded') === 'true')).toBeTrue();
    });

    it('la flecha de un deporte contrae solo sus cursos, con aria-expanded al día; los subtotales siguen visibles', () => {
      crear();
      const boton = qa('.vista-tabla .boton-deporte')[1] as HTMLButtonElement;
      boton.click();
      detectar();
      expect(boton.getAttribute('aria-expanded')).toBe('false');
      expect(qa('.vista-tabla .fila-curso').length).toBe(3);
      expect(filaDe('Atletismo semillero')).toBeUndefined();
      expect(celdas(qa('.vista-tabla .fila-deporte')[1])).toEqual(['10', '7', '3', '1', '0', '1']);
      boton.click();
      detectar();
      expect(boton.getAttribute('aria-expanded')).toBe('true');
      expect(qa('.vista-tabla .fila-curso').length).toBe(4);
    });

    it('"Contraer todo" contrae todos los deportes y pasa a "Expandir todo", que los vuelve a abrir', () => {
      crear();
      q<HTMLButtonElement>('.enlace').click();
      detectar();
      expect(qa('.vista-tabla .fila-curso').length).toBe(0);
      expect(q('.enlace').textContent!.trim()).toBe('Expandir todo');
      expect(qa('.vista-tabla .boton-deporte').every(b => b.getAttribute('aria-expanded') === 'false')).toBeTrue();
      expect(q('.vista-tabla tfoot')).not.toBeNull();                       // el total general no se contrae

      q<HTMLButtonElement>('.enlace').click();
      detectar();
      expect(qa('.vista-tabla .fila-curso').length).toBe(4);
      expect(q('.enlace').textContent!.trim()).toBe('Contraer todo');
    });

    it('con un solo deporte contraído, el enlace ofrece "Expandir todo" (hay algo que abrir)', () => {
      crear();
      (qa('.vista-tabla .boton-deporte')[0] as HTMLButtonElement).click();
      detectar();
      expect(q('.enlace').textContent!.trim()).toBe('Expandir todo');
    });

    it('al llegar un reporte nuevo todo vuelve a estar expandido', () => {
      crear();
      q<HTMLButtonElement>('.enlace').click();
      detectar();
      fixture.componentInstance.detalle = [...DETALLE];
      fixture.componentInstance.ngOnChanges();
      detectar();
      expect(qa('.vista-tabla .fila-curso').length).toBe(4);
    });
  });

  describe('notas', () => {
    it('sin diferencias entre personas distintas e inscritos, no hay notas', () => {
      crear();
      const notas = qa('.nota').map(n => n.textContent!.trim());
      expect(notas).toEqual([]);                                           // 24 = 24 y cada subtotal coincide
    });

    it('si difieren, aparece la nota con el número', () => {
      crear(DETALLE, { ...TOTAL, personasDistintasInscritas: 20 });
      expect(qa('.nota').map(n => n.textContent!.trim())).toEqual(
        ['Una persona inscrita en más de un curso se cuenta en cada uno. Personas distintas inscritas: 20.']);
    });

    it('sinDato mayor que 0: nota de las personas sin dato de sexo', () => {
      crear(DETALLE, { ...TOTAL, inscritos: conteo(14, 10, 2) });
      expect(qa('.nota').map(n => n.textContent!.trim())).toContain('2 personas sin dato de sexo no están en Hombres ni Mujeres.');
    });
  });

  describe('estado vacío', () => {
    it('sin filas dice que no hay cursos con actividad y no dibuja tabla ni "Contraer todo"', () => {
      crear([], null);
      expect(q('.vacio').textContent!.trim()).toBe('No hay cursos con actividad para los filtros elegidos.');
      expect(q('table')).toBeNull();
      expect(q('.enlace')).toBeNull();
    });
  });

  describe('ayuda "?"', () => {
    const botones = (): HTMLButtonElement[] => qa('.ayuda-grupo') as HTMLButtonElement[];

    it('hay un "?" en Inscritos y otro en Atenciones, con nombre accesible y aria-expanded', () => {
      crear();
      expect(botones().map(b => b.getAttribute('aria-label'))).toEqual(['¿Qué significa Inscritos?', '¿Qué significa Atenciones?']);
      expect(botones().every(b => b.getAttribute('aria-expanded') === 'false')).toBeTrue();
      expect(q('.tooltip-ayuda')).toBeNull();
    });

    it('al pulsarlo se abre el cuadro; pulsarlo otra vez lo cierra', () => {
      crear();
      botones()[1].click();
      detectar();
      expect(q('.tooltip-ayuda').textContent).toContain('Cada vez que una persona asistió a una clase');
      expect(botones()[1].getAttribute('aria-expanded')).toBe('true');
      botones()[1].click();
      detectar();
      expect(q('.tooltip-ayuda')).toBeNull();
    });

    it('se cierra con Esc, y el foco vuelve a su botón', () => {
      crear();
      document.body.appendChild(el);
      const enfocar = spyOn(botones()[0], 'focus');
      botones()[0].click();
      detectar();
      expect(q('.tooltip-ayuda').textContent).toContain('sin lista de espera');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      detectar();
      expect(q('.tooltip-ayuda')).toBeNull();
      expect(enfocar).toHaveBeenCalled();
      el.remove();
    });

    it('se cierra al pulsar fuera, pero no al pulsar dentro del cuadro', () => {
      crear();
      document.body.appendChild(el);
      botones()[0].click();
      detectar();
      q('.tooltip-ayuda').click();
      detectar();
      expect(q('.tooltip-ayuda')).not.toBeNull();
      document.body.click();
      detectar();
      expect(q('.tooltip-ayuda')).toBeNull();
      el.remove();
    });
  });

  describe('celular (tarjetas)', () => {
    it('cada curso es una tarjeta con nombre, etiquetas y dos bloques, Inscritos y Atenciones, con Total, Hombres y Mujeres', () => {
      crear();
      const tarjeta = qa('.vista-tarjetas .tarjeta-curso')[2];
      expect(tarjeta.querySelector('.nombre-curso')!.textContent!.trim()).toBe('Baloncesto masculino');
      expect(Array.from(tarjeta.querySelectorAll('.etiqueta')).map(e => e.textContent!.trim())).toEqual(['Recreativo', 'Toda la comunidad']);
      const bloques = Array.from(tarjeta.querySelectorAll('.bloque')).map(b => Array.from(b.querySelectorAll('span')).map(s => s.textContent!.trim()));
      expect(bloques).toEqual([['Inscritos', '6', 'Hombres 3', 'Mujeres 3'], ['Atenciones', '16', 'Hombres 8', 'Mujeres 8']]);
      expect(tarjeta.querySelector('.bloque.col-atenciones')).not.toBeNull();   // lleva el divisor vertical
    });

    it('los deportes son encabezados contraíbles con sus subtotales, y también hay total general', () => {
      crear();
      const deporte = qa('.vista-tarjetas .deporte-movil')[0];
      const boton = deporte.querySelector('.boton-deporte') as HTMLButtonElement;
      expect(deporte.querySelector('.subtotal')!.textContent).toContain('3');
      boton.click();
      detectar();
      expect(boton.getAttribute('aria-expanded')).toBe('false');
      expect(deporte.querySelectorAll('.tarjeta-curso').length).toBe(0);
      expect(deporte.querySelector('.subtotal')).not.toBeNull();
      expect(q('.total-movil').textContent).toContain('24');
      expect(q('.total-movil').textContent).toContain('27');
    });
  });
});
