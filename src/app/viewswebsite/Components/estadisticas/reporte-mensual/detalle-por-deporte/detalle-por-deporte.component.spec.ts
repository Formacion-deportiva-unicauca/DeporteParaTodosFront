import { ComponentFixture, TestBed } from '@angular/core/testing';
import { filtrosVacios } from 'src/app/shared/reporte-mensual.util';
import { DetallePorDeporteComponent } from './detalle-por-deporte.component';
import { ConteoGeneroDTO, DetalleDeporteDTO, InscritosVinculoDTO, TotalGeneralDTO } from 'src/app/Models/DTOs/reporte-mensual-dto';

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

/** Atletismo con UN curso y Baloncesto con DOS: 10 + (6 + 4) inscritos y 1 + (16 + 6) atenciones. */
const DETALLE_MIXTO: DetalleDeporteDTO[] = [
  DETALLE[1],
  { deporte: 'Baloncesto', cursos: [
      { categoria: 'Recreativo', curso: 'Baloncesto masculino', publico: 'MIXTO', inscritos: conteo(3, 3), atenciones: conteo(8, 8) },
      { categoria: 'Recreativo', curso: 'Baloncesto recreativo femenino', publico: 'ESTUDIANTE', inscritos: conteo(0, 4), atenciones: conteo(0, 6) }],
    subtotal: { inscritos: conteo(3, 7), atenciones: conteo(8, 14), personasDistintasInscritas: 10, personasDistintasAtendidas: 10 } },
];
const TOTAL_MIXTO: TotalGeneralDTO = { inscritos: conteo(10, 10), atenciones: conteo(8, 15), personasDistintasInscritas: 20, personasDistintasAtendidas: 11 };

const lista = (e: number, d: number, a: number, c: number): InscritosVinculoDTO[] => [
  { vinculo: 'Estudiante', inscritos: e }, { vinculo: 'Docente', inscritos: d }, { vinculo: 'Administrativo', inscritos: a }, { vinculo: 'Contratista', inscritos: c }];

/** Un curso con 6 inscritos (Estudiante 3, Docente 1, Administrativo 1, Contratista 1) y otro con 5 (todos estudiantes menos un contratista). */
const DETALLE_V: DetalleDeporteDTO[] = [
  { deporte: 'Baloncesto', cursos: [{ categoria: 'Recreativo', curso: 'Baloncesto masculino', publico: 'MIXTO', inscritos: conteo(3, 3), atenciones: conteo(8, 8), inscritosPorVinculo: lista(3, 1, 1, 1) }],
    subtotal: { inscritos: conteo(3, 3), atenciones: conteo(8, 8), personasDistintasInscritas: 6, personasDistintasAtendidas: 6, inscritosPorVinculo: lista(3, 1, 1, 1) } },
  { deporte: 'Pesas', cursos: [{ categoria: 'Recreativo', curso: 'Acondicionamiento físico nivel básico', publico: 'MIXTO', inscritos: conteo(2, 3), atenciones: conteo(2, 2), inscritosPorVinculo: lista(4, 0, 0, 1) }],
    subtotal: { inscritos: conteo(2, 3), atenciones: conteo(2, 2), personasDistintasInscritas: 5, personasDistintasAtendidas: 4, inscritosPorVinculo: lista(4, 0, 0, 1) } },
];
const TOTAL_V: TotalGeneralDTO = { inscritos: conteo(5, 6), atenciones: conteo(10, 10), personasDistintasInscritas: 11, personasDistintasAtendidas: 10, inscritosPorVinculo: lista(7, 1, 1, 2) };

describe('DetallePorDeporteComponent', () => {
  let fixture: ComponentFixture<DetallePorDeporteComponent>;
  let el: HTMLElement;

  const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const qa = (sel: string): HTMLElement[] => Array.from(el.querySelectorAll(sel)) as HTMLElement[];
  const detectar = (): void => fixture.detectChanges();
  const celdas = (fila: HTMLElement): string[] => Array.from(fila.querySelectorAll('td:not(.col-estudiantes)')).map(c => (c.textContent ?? '').trim());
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
    expect(qa('.vista-tabla thead tr:first-child th').map(th => th.textContent!.replace('?', '').trim())).toEqual(['Curso', 'Inscritos', 'Atenciones', 'Estudiantes']);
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

  it('un deporte con UN curso es una sola fila: sin fila de deporte, sin flecha, con el deporte en gris bajo el nombre y los números una vez', () => {
    crear();
    expect(qa('.vista-tabla .fila-deporte')).toHaveSize(0);
    expect(qa('.vista-tabla .boton-deporte')).toHaveSize(0);
    expect(qa('.vista-tabla tbody tr')).toHaveSize(4);
    expect(qa('.vista-tabla tbody tr').map(f => f.className)).toEqual(Array(4).fill('fila-curso fila-unica'));
    const fila = filaDe('Atletismo semillero');
    expect(fila.querySelector('.nombre-curso')!.textContent!.trim()).toBe('Atletismo semillero');
    expect(fila.querySelector('.deporte-gris')!.textContent!.trim()).toBe('Atletismo');
    expect(fila.querySelector('.celda-curso')).toBeNull();                       // sin sangría
    expect(fila.querySelector('[aria-expanded]')).toBeNull();
    expect(Array.from(fila.querySelectorAll('td:not(.col-estudiantes)'))).toHaveSize(6);                // Total, Hombres, Mujeres + Atenciones, una sola vez
    // El número del curso (10 inscritos) aparece UNA vez en toda la columna de Inscritos del tbody de Atletismo.
    expect(Array.from(el.querySelectorAll('.vista-tabla tbody')[1].querySelectorAll('td')).filter(t => t.textContent!.trim() === '10')).toHaveSize(1);
  });

  it('un deporte con DOS o más cursos conserva su fila de deporte (flecha y subtotales) y sus cursos debajo, con sangría', () => {
    crear(DETALLE_MIXTO, TOTAL_MIXTO);
    const orden = qa('.vista-tabla tbody tr').map(f => f.classList.contains('fila-deporte') ? 'D' : f.classList.contains('fila-unica') ? 'U' : 'C').join('');
    expect(orden).toBe('UDCC');   // en el orden recibido
    const deporte = qa('.vista-tabla .fila-deporte');
    expect(deporte).toHaveSize(1);
    expect(deporte[0].querySelector('.nombre-deporte')!.textContent!.trim()).toBe('Baloncesto');
    expect(deporte[0].querySelector('.n-cursos')!.textContent!.trim()).toBe('2 cursos');
    expect(celdas(deporte[0])).toEqual(['10', '3', '7', '22', '8', '14']);
    expect(celdas(filaDe('Baloncesto masculino'))).toEqual(['6', '3', '3', '16', '8', '8']);
    expect(celdas(filaDe('Baloncesto recreativo femenino'))).toEqual(['4', '0', '4', '6', '0', '6']);
    expect(filaDe('Baloncesto masculino').querySelector('.celda-curso')).not.toBeNull();
    expect(filaDe('Baloncesto masculino').querySelector('.deporte-gris')).toBeNull();
    expect(celdas(q('.vista-tabla tfoot tr'))).toEqual(['20', '10', '10', '23', '8', '15']);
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

    it('con un deporte de varios cursos, cada curso lleva el suyo y "Ver estudiantes" emite el curso correcto', () => {
      crear(DETALLE_MIXTO, TOTAL_MIXTO);
      expect(qa('.vista-tabla .ver-estudiantes')).toHaveSize(3);
      const emitidos: { categoria: string; curso: string }[] = [];
      fixture.componentInstance.verEstudiantes.subscribe(c => emitidos.push(c));
      (qa('.vista-tabla .ver-estudiantes')[2] as HTMLButtonElement).click();
      (qa('.vista-tarjetas .ver-estudiantes')[1] as HTMLButtonElement).click();
      expect(emitidos).toEqual([
        { categoria: 'Recreativo', curso: 'Baloncesto recreativo femenino' },
        { categoria: 'Recreativo', curso: 'Baloncesto masculino' },
      ]);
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
    const mixto = (): void => crear(DETALLE_MIXTO, TOTAL_MIXTO);

    it('por defecto todo está expandido y el enlace dice "Contraer todo"', () => {
      mixto();
      expect(qa('.vista-tabla .fila-curso')).toHaveSize(3);
      expect(q('.enlace').textContent!.trim()).toBe('Contraer todo');
      expect(qa('.vista-tabla .boton-deporte').every(b => b.getAttribute('aria-expanded') === 'true')).toBeTrue();
    });

    it('la flecha de un deporte con varios cursos contrae solo sus cursos, con aria-expanded al día; el subtotal sigue visible', () => {
      mixto();
      const boton = q<HTMLButtonElement>('.vista-tabla .boton-deporte');
      boton.click();
      detectar();
      expect(boton.getAttribute('aria-expanded')).toBe('false');
      expect(qa('.vista-tabla .fila-curso')).toHaveSize(1);                      // solo queda la fila única de Atletismo
      expect(filaDe('Baloncesto masculino')).toBeUndefined();
      expect(celdas(q('.vista-tabla .fila-deporte'))).toEqual(['10', '3', '7', '22', '8', '14']);
      boton.click();
      detectar();
      expect(boton.getAttribute('aria-expanded')).toBe('true');
      expect(qa('.vista-tabla .fila-curso')).toHaveSize(3);
    });

    it('"Contraer todo" solo actúa sobre los deportes con varios cursos; la fila única no desaparece', () => {
      mixto();
      q<HTMLButtonElement>('.enlace').click();
      detectar();
      expect(qa('.vista-tabla .fila-curso')).toHaveSize(1);
      expect(filaDe('Atletismo semillero')).toBeDefined();
      expect(q('.enlace').textContent!.trim()).toBe('Expandir todo');
      expect(qa('.vista-tabla .boton-deporte').every(b => b.getAttribute('aria-expanded') === 'false')).toBeTrue();
      expect(q('.vista-tabla tfoot')).not.toBeNull();
      q<HTMLButtonElement>('.enlace').click();
      detectar();
      expect(qa('.vista-tabla .fila-curso')).toHaveSize(3);
      expect(q('.enlace').textContent!.trim()).toBe('Contraer todo');
    });

    it('si ningún deporte tiene varios cursos, el enlace no se muestra', () => {
      crear();
      expect(q('.enlace')).toBeNull();
    });

    it('al llegar un reporte nuevo todo vuelve a estar expandido', () => {
      mixto();
      q<HTMLButtonElement>('.enlace').click();
      detectar();
      fixture.componentInstance.detalle = [...DETALLE_MIXTO];
      fixture.componentInstance.ngOnChanges();
      detectar();
      expect(qa('.vista-tabla .fila-curso')).toHaveSize(3);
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

    it('con filtros activos dice «No hay resultados con estos filtros» y ofrece quitarlos o limpiarlos', () => {
      fixture = TestBed.createComponent(DetallePorDeporteComponent);
      const c = fixture.componentInstance;
      c.detalle = [];
      c.total = null;
      c.filtros = { ...filtrosVacios('2026-10'), facultad: 'Salud', genero: 'F' };
      const quitados: string[] = [];
      let limpiados = 0;
      c.quitar.subscribe(x => quitados.push(x));
      c.limpiar.subscribe(() => limpiados++);
      c.ngOnChanges();
      el = fixture.nativeElement;
      detectar();
      expect(q('app-sin-resultados .mensaje').textContent).toContain('No hay resultados con estos filtros');
      const botones = qa('app-sin-resultados .botones button');
      expect(botones.map(b => b.textContent!.trim())).toEqual(['Quitar facultad', 'Quitar género', 'Limpiar filtros']);
      botones[1].click();
      botones[2].click();
      expect(quitados).toEqual(['genero']);
      expect(limpiados).toBe(1);
    });
  });

  describe('estilo del resumen por instructor', () => {
    it('no hay iconos "?" en los títulos: la explicación va en una línea bajo el título de la tarjeta', () => {
      crear();
      expect(qa('.ayuda-grupo')).toHaveSize(0);
      expect(qa('.tooltip-ayuda')).toHaveSize(0);
      expect(q('.subtitulo').textContent!.trim()).toBe('Inscritos: personas matriculadas este mes. Atenciones: cada vez que una persona asistió a una clase.');
    });

    it('el encabezado tiene la fila de grupos Inscritos y Atenciones, subcolumnas Total, Hombres y Mujeres, y la columna final Estudiantes', () => {
      crear();
      const grupos = qa('.vista-tabla thead tr:first-child th').map(th => th.textContent!.trim());
      expect(grupos).toEqual(['Curso', 'Inscritos', 'Atenciones', 'Estudiantes']);
      expect(qa('.vista-tabla thead tr.fila-subtitulos th').map(th => th.textContent!.trim()))
        .toEqual(['Total', 'Hombres', 'Mujeres', 'Total', 'Hombres', 'Mujeres']);
      expect(qa('.vista-tabla thead th.inicio-bloque').length).toBeGreaterThanOrEqual(4);   // separadores verticales entre grupos
    });

    it('las columnas de Atenciones ya no llevan fondo gris propio', () => {
      crear();
      expect(qa('.col-atenciones')).toHaveSize(0);
    });

    it('la celda del curso: nombre en negrita y, en una sola línea, el deporte en gris con las etiquetas; el enlace va en la columna Estudiantes', () => {
      crear();
      const fila = filaDe('Atletismo semillero');
      const th = fila.querySelector('th')!;
      expect(th.querySelector('.nombre-curso')!.textContent!.trim()).toBe('Atletismo semillero');
      const linea = th.querySelector('.linea-secundaria')!;
      expect(Array.from(linea.children).map(e => e.textContent!.trim())).toEqual(['Atletismo', 'Semillero', 'Estudiantes']);
      expect(th.querySelector('.ver-estudiantes')).toBeNull();
      expect(fila.querySelector('td.col-estudiantes .ver-estudiantes')).not.toBeNull();
    });

    it('la fila Total general lleva su fila propia (pie de tabla) y su celda de Estudiantes vacía', () => {
      crear();
      const total = q('tfoot .fila-total');
      expect(total.querySelector('th')!.textContent!.trim()).toBe('Total general');
      expect(total.querySelector('td.col-estudiantes')!.textContent!.trim()).toBe('');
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
      expect(tarjeta.querySelectorAll('.bloque')).toHaveSize(2);
    });

    it('un deporte con un solo curso es una sola tarjeta, con el deporte en gris bajo el nombre y sin encabezado contraíble', () => {
      crear();
      expect(qa('.vista-tarjetas .boton-deporte')).toHaveSize(0);
      const tarjetas = qa('.vista-tarjetas .tarjeta-curso');
      expect(tarjetas).toHaveSize(4);
      expect(tarjetas[1].querySelector('.deporte-gris')!.textContent!.trim()).toBe('Atletismo');
      expect(tarjetas[1].querySelector('[aria-expanded]')).toBeNull();
    });

    it('un deporte con varios cursos es un encabezado contraíble con sus tarjetas, y también hay total general', () => {
      crear(DETALLE_MIXTO, TOTAL_MIXTO);
      expect(qa('.vista-tarjetas .tarjeta-curso')).toHaveSize(3);
      const deporte = qa('.vista-tarjetas .deporte-movil')[1];
      const boton = deporte.querySelector('.boton-deporte') as HTMLButtonElement;
      expect(deporte.querySelector('.subtotal')!.textContent).toContain('10');
      expect(deporte.querySelectorAll('.deporte-gris')).toHaveSize(0);
      boton.click();
      detectar();
      expect(boton.getAttribute('aria-expanded')).toBe('false');
      expect(deporte.querySelectorAll('.tarjeta-curso')).toHaveSize(0);
      expect(deporte.querySelector('.subtotal')).not.toBeNull();
      expect(qa('.vista-tarjetas .deporte-unico .tarjeta-curso')).toHaveSize(1);   // la tarjeta única no se contrae
      expect(q('.total-movil').textContent).toContain('20');
      expect(q('.total-movil').textContent).toContain('23');
    });
  });

  describe('Inscritos por: Género o Vínculo', () => {
    const conVinculos = (): void => crear(DETALLE_V, TOTAL_V);
    const botones = (): HTMLButtonElement[] => qa('.segmentado button') as HTMLButtonElement[];
    const elegirVinculo = (): void => { botones()[1].click(); detectar(); };
    const subtitulosInscritos = (): string[] => qa('.vista-tabla thead .fila-subtitulos th').map(th => th.textContent!.trim());

    it('el selector arranca en Género, con "Inscritos por:" y aria-pressed al día', () => {
      conVinculos();
      expect(q('.etiqueta-vista').textContent!.trim()).toBe('Inscritos por:');
      expect(q('.segmentado').getAttribute('role')).toBe('group');
      expect(botones().map(b => b.textContent!.trim())).toEqual(['Género', 'Vínculo']);
      expect(botones().map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
      expect(q('.agrupar')).toBeNull();
      expect(subtitulosInscritos()).toEqual(['Total', 'Hombres', 'Mujeres', 'Total', 'Hombres', 'Mujeres']);
    });

    it('son botones nativos y enfocables (Tab, Enter y Espacio los activan), y avisan el cambio de vista', () => {
      conVinculos();
      const emitidos: string[] = [];
      fixture.componentInstance.vistaChange.subscribe(v => emitidos.push(v));
      botones().forEach(b => { expect(b.tagName).toBe('BUTTON'); expect(b.type).toBe('button'); expect(b.tabIndex).toBe(0); expect(b.disabled).toBeFalse(); });
      botones()[1].focus();
      expect(document.activeElement).toBe(botones()[1]);
      elegirVinculo();
      expect(emitidos).toEqual(['vinculo']);
      expect(botones().map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
      botones()[0].click();
      detectar();
      expect(emitidos).toEqual(['vinculo', 'genero']);
    });

    it('vista Vínculo: Total y una columna por vínculo en el orden recibido, en plural; Atenciones no cambia', () => {
      conVinculos();
      elegirVinculo();
      expect(subtitulosInscritos()).toEqual(['Total', 'Estudiantes', 'Docentes', 'Administrativos', 'Contratistas', 'Total', 'Hombres', 'Mujeres']);
      expect(q('.vista-tabla thead th.grupo').getAttribute('colspan')).toBe('5');
    });

    it('las filas de curso, de deporte y el total general usan sus propios inscritosPorVinculo', () => {
      conVinculos();
      elegirVinculo();
      expect(celdas(filaDe('Baloncesto masculino'))).toEqual(['6', '3', '1', '1', '1', '16', '8', '8']);
      expect(celdas(filaDe('Pesas'))).toEqual(['5', '4', '0', '0', '1', '4', '2', '2']);
      expect(celdas(filaDe('Acondicionamiento físico nivel básico'))).toEqual(['5', '4', '0', '0', '1', '4', '2', '2']);
      expect(celdas(q('tfoot .fila-total'))).toEqual(['11', '7', '1', '1', '2', '20', '10', '10']);
    });

    it('en la vista Vínculo, la fila única lleva sus números una vez y el deporte con dos cursos mantiene subtotal y cursos', () => {
      const dos: DetalleDeporteDTO = { deporte: 'Baloncesto', cursos: [
          { categoria: 'Recreativo', curso: 'Baloncesto masculino', publico: 'MIXTO', inscritos: conteo(3, 3), atenciones: conteo(8, 8), inscritosPorVinculo: lista(3, 1, 1, 1) },
          { categoria: 'Recreativo', curso: 'Baloncesto recreativo femenino', publico: 'ESTUDIANTE', inscritos: conteo(0, 4), atenciones: conteo(0, 6), inscritosPorVinculo: lista(4, 0, 0, 0) }],
        subtotal: { inscritos: conteo(3, 7), atenciones: conteo(8, 14), personasDistintasInscritas: 10, personasDistintasAtendidas: 10, inscritosPorVinculo: lista(7, 1, 1, 1) } };
      crear([DETALLE_V[1], dos], { ...TOTAL_V, inscritosPorVinculo: lista(11, 1, 1, 2) });
      elegirVinculo();
      expect(qa('.vista-tabla .fila-unica')).toHaveSize(1);
      expect(celdas(filaDe('Acondicionamiento físico nivel básico'))).toEqual(['5', '4', '0', '0', '1', '4', '2', '2']);
      expect(celdas(q('.vista-tabla .fila-deporte'))).toEqual(['10', '7', '1', '1', '1', '22', '8', '14']);
      expect(celdas(filaDe('Baloncesto recreativo femenino'))).toEqual(['4', '4', '0', '0', '0', '6', '0', '6']);
    });

    it('la suma de los vínculos de cada fila es igual a su Total de inscritos', () => {
      conVinculos();
      elegirVinculo();
      for (const fila of [...qa('.vista-tabla tbody tr'), q('tfoot .fila-total')]) {
        const c = celdas(fila).map(Number);
        expect(c[1] + c[2] + c[3] + c[4]).withContext(fila.textContent!).toBe(c[0]);
      }
    });

    it('la casilla "Agrupar como Funcionarios" solo aparece en Vínculo y avisa su valor', () => {
      conVinculos();
      const valores: boolean[] = [];
      fixture.componentInstance.agruparChange.subscribe(v => valores.push(v));
      expect(q('.agrupar')).toBeNull();
      elegirVinculo();
      const casilla = q<HTMLInputElement>('.agrupar input');
      expect(casilla.type).toBe('checkbox');
      expect(q('.agrupar').textContent!.trim()).toBe('Agrupar como Funcionarios');
      expect(casilla.checked).toBeFalse();
      casilla.click();
      expect(valores).toEqual([true]);
    });

    it('agrupado: llegan Estudiante y Funcionarios y se dibujan dos columnas', () => {
      const dos = (e: number, f: number): InscritosVinculoDTO[] => [{ vinculo: 'Estudiante', inscritos: e }, { vinculo: 'Funcionarios', inscritos: f }];
      const detalle = DETALLE_V.map(d => ({ ...d, cursos: d.cursos.map(c => ({ ...c, inscritosPorVinculo: dos(c.inscritosPorVinculo![0].inscritos, c.inscritos.total - c.inscritosPorVinculo![0].inscritos) })),
        subtotal: { ...d.subtotal, inscritosPorVinculo: dos(d.subtotal.inscritosPorVinculo![0].inscritos, d.subtotal.inscritos.total - d.subtotal.inscritosPorVinculo![0].inscritos) } }));
      crear(detalle, { ...TOTAL_V, inscritosPorVinculo: dos(7, 4) });
      fixture.componentInstance.agruparFuncionarios = true;
      elegirVinculo();
      expect(subtitulosInscritos()).toEqual(['Total', 'Estudiantes', 'Funcionarios', 'Total', 'Hombres', 'Mujeres']);
      expect(celdas(filaDe('Baloncesto masculino')).slice(0, 3)).toEqual(['6', '3', '3']);
      expect(celdas(q('tfoot .fila-total')).slice(0, 3)).toEqual(['11', '7', '4']);
      expect(q<HTMLInputElement>('.agrupar input').checked).toBeTrue();
    });

    it('"Sin vínculo" llega al final y se muestra tal cual', () => {
      const extra = (l: InscritosVinculoDTO[]): InscritosVinculoDTO[] => [...l, { vinculo: 'Sin vínculo', inscritos: 2 }];
      crear(DETALLE_V.map(d => ({ ...d, subtotal: { ...d.subtotal, inscritosPorVinculo: extra(d.subtotal.inscritosPorVinculo!) } })), { ...TOTAL_V, inscritosPorVinculo: extra(TOTAL_V.inscritosPorVinculo!) });
      elegirVinculo();
      // Una fila de curso sin esa entrada la muestra en 0; no rompe la tabla.
      expect(subtitulosInscritos().slice(0, 6)).toEqual(['Total', 'Estudiantes', 'Docentes', 'Administrativos', 'Contratistas', 'Sin vínculo']);
      expect(celdas(filaDe('Baloncesto masculino')).slice(0, 6)).toEqual(['6', '3', '1', '1', '1', '0']);
    });

    it('si la respuesta no trae inscritosPorVinculo, la opción Vínculo queda deshabilitada y la tabla sigue en Género', () => {
      crear();   // fixture sin inscritosPorVinculo (backend anterior)
      expect(botones()[1].disabled).toBeTrue();
      fixture.componentInstance.vista = 'vinculo';
      fixture.componentInstance.ngOnChanges();
      detectar();
      expect(subtitulosInscritos()).toEqual(['Total', 'Hombres', 'Mujeres', 'Total', 'Hombres', 'Mujeres']);
      expect(q('.agrupar')).toBeNull();
    });

    it('la nota de "sin dato de sexo" solo aparece en la vista Género', () => {
      crear(DETALLE_V, { ...TOTAL_V, inscritos: conteo(5, 5, 1) });
      expect(qa('.nota').map(n => n.textContent).join(' ')).toContain('sexo');
      elegirVinculo();
      expect(qa('.nota').map(n => n.textContent).join(' ')).not.toContain('sexo');
    });

    it('celular: cada tarjeta muestra el Total y debajo "Estudiantes: N", "Docentes: N"… en lugar de Hombres y Mujeres', () => {
      conVinculos();
      elegirVinculo();
      const tarjeta = qa('.vista-tarjetas .tarjeta-curso')[0];
      const inscritos = Array.from(tarjeta.querySelectorAll('.bloque')[0].querySelectorAll('span')).map(s => s.textContent!.trim());
      expect(inscritos).toEqual(['Inscritos', '6', 'Estudiantes: 3', 'Docentes: 1', 'Administrativos: 1', 'Contratistas: 1']);
      const atenciones = Array.from(tarjeta.querySelectorAll('.bloque')[1].querySelectorAll('span')).map(s => s.textContent!.trim());
      expect(atenciones).toEqual(['Atenciones', '16', 'Hombres 8', 'Mujeres 8']);
      expect(q('.total-movil').textContent).toContain('Estudiantes: 7');
    });
  });
});
