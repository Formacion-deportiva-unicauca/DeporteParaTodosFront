import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResumenDeporteInstructorDTO } from 'src/app/Models/DTOs/resumen-deporte-instructor-dto';
import { RESUMEN_FICTICIO, RESUMEN_UNICO, RESUMEN_VACIO } from 'src/app/testing/resumen-instructor.fixture';
import { GraficasInstructorComponent } from './graficas-instructor.component';

describe('GraficasInstructorComponent', () => {
  let fixture: ComponentFixture<GraficasInstructorComponent>;
  let el: HTMLElement;
  let componente: GraficasInstructorComponent;

  const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const qa = (sel: string): HTMLElement[] => Array.from(el.querySelectorAll(sel)) as HTMLElement[];
  const boton = (): HTMLButtonElement => q('.cabecera .btn-secundario');
  const poner = (datos: ResumenDeporteInstructorDTO | null, estado: GraficasInstructorComponent['estado'] = 'listo'): void => {
    componente.datos = datos;
    componente.estado = estado;
    componente.ngOnChanges();
    fixture.detectChanges();
  };
  const abrir = (): void => { boton().click(); fixture.detectChanges(); };

  beforeEach(() => {
    fixture = TestBed.createComponent(GraficasInstructorComponent);
    componente = fixture.componentInstance;
    el = fixture.nativeElement;
  });

  describe('sección cerrada al entrar', () => {
    it('empieza cerrada con "Ver gráficos" y aria-expanded en false, sin tarjetas', () => {
      poner(RESUMEN_FICTICIO);
      expect(q('#titulo-graficas-instructor').textContent).toContain('Gráficas por deporte e instructor');
      expect(boton().textContent).toContain('Ver gráficos');
      expect(boton().getAttribute('aria-expanded')).toBe('false');
      expect(qa('.tarjeta')).toHaveSize(0);
    });

    it('se abre con el botón (Ocultar gráficos, aria-expanded true, aria-controls) y se cierra de nuevo', () => {
      const emitidas: boolean[] = [];
      componente.abiertaChange.subscribe(v => emitidas.push(v));
      poner(RESUMEN_FICTICIO);
      abrir();
      expect(boton().textContent).toContain('Ocultar gráficos');
      expect(boton().getAttribute('aria-expanded')).toBe('true');
      expect(boton().getAttribute('aria-controls')).toBe(q('.cabecera + div').id);
      expect(qa('.tarjeta')).toHaveSize(2);
      abrir();
      expect(qa('.tarjeta')).toHaveSize(0);
      expect(emitidas).toEqual([true, false]);
    });

    it('no guarda nada en el navegador', () => {
      const local = spyOn(Storage.prototype, 'setItem');
      poner(RESUMEN_FICTICIO);
      abrir();
      expect(local).not.toHaveBeenCalled();
    });
  });

  describe('¿Cuántos de los inscritos asisten?', () => {
    beforeEach(() => { poner(RESUMEN_FICTICIO); abrir(); });
    const tarjeta = (): HTMLElement => q('article[aria-labelledby=gi-asistencia]');

    it('título en forma de pregunta, línea de apoyo y leyenda de Asistieron e Inscritos', () => {
      expect(q('#gi-asistencia').textContent).toBe('¿Cuántos de los inscritos asisten?');
      expect(tarjeta().querySelector('.apoyo')!.textContent).toContain('la pista son sus inscritos');
      expect(Array.from(tarjeta().querySelectorAll('.leyenda li')).map(l => l.textContent!.trim())).toEqual(['Asistieron', 'Inscritos']);
    });

    it('una fila por deporte, tipo medidor: porcentaje en negrita y "A de B" en secundario', () => {
      const filas = qa('article[aria-labelledby=gi-asistencia] .fila-medidor');
      expect(filas).toHaveSize(5);
      const baloncesto = filas.find(f => f.textContent!.includes('Baloncesto'))!;
      expect(baloncesto.querySelector('.texto-medidor strong')!.textContent!.trim()).toBe('80 %');
      expect(baloncesto.querySelector('.texto-medidor .detalle')!.textContent!.trim()).toBe('· 4 de 5');
      expect(getComputedStyle(baloncesto.querySelector('.texto-medidor strong')!).fontWeight).toBe('700');
      expect(baloncesto.querySelector('.pista .relleno')).not.toBeNull();
      expect(tarjeta().querySelectorAll('.par-barras')).toHaveSize(0);
    });

    it('pista tonal claro con borde y relleno primario; el relleno nunca pasa de la pista', () => {
      const f = qa('article[aria-labelledby=gi-asistencia] .fila-medidor')[0];
      expect((f.querySelector('.pista') as HTMLElement).style.background).toContain('var(--color-tonal-95)');
      expect((f.querySelector('.relleno') as HTMLElement).style.background).toContain('var(--color-primario)');
      expect(getComputedStyle(f.querySelector('.pista')!).borderTopWidth).toBe('1px');
      poner({ ...RESUMEN_FICTICIO, subtotalesPorDeporte: [{ ...RESUMEN_FICTICIO.subtotalesPorDeporte[0], inscritos: { hombres: 3, mujeres: 0, total: 3 }, asistentes: { hombres: 5, mujeres: 0, total: 5 } }] });
      const fila = qa('article[aria-labelledby=gi-asistencia] .fila-medidor')[0];
      expect((fila.querySelector('.relleno') as HTMLElement).style.getPropertyValue('--r')).toBe('1');
      expect(fila.querySelector('.texto-medidor')!.textContent).toContain('167 %');
      expect(fila.querySelector('.texto-medidor')!.textContent).toContain('5 de 3');
    });

    it('cada fila es role="img" con aria-label "Deporte: A de B inscritos asistieron, X por ciento"', () => {
      const baloncesto = qa('article[aria-labelledby=gi-asistencia] .fila-medidor').find(f => f.textContent!.includes('Baloncesto'))!;
      expect(baloncesto.getAttribute('role')).toBe('img');
      expect(baloncesto.getAttribute('aria-label')).toBe('Baloncesto: 4 de 5 inscritos asistieron, 80 por ciento');
    });

    it('selector "Ordenar por": Más inscritos por defecto; Menor asistencia reordena, lo anuncia con aria-live y no usa role="status"', () => {
      const nombres = (): string[] => qa('article[aria-labelledby=gi-asistencia] .fila-medidor .nombre-barra').map(n => n.textContent!.trim());
      const botones = qa('article[aria-labelledby=gi-asistencia] .selector-vista button') as HTMLButtonElement[];
      expect(botones.map(b => b.textContent!.trim())).toEqual(['Más inscritos', 'Menor asistencia']);
      expect(botones.map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
      const porInscritos = nombres();
      const aviso = tarjeta().querySelector('[aria-live=polite]')!;
      expect(aviso.textContent!.trim()).toBe('');
      botones[1].click();
      fixture.detectChanges();
      expect(botones.map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
      expect(aviso.textContent).toContain('ordenados por menor asistencia');
      const porcentajes = qa('article[aria-labelledby=gi-asistencia] .texto-medidor strong').map(s => parseInt(s.textContent!, 10));
      expect(porcentajes).toEqual([...porcentajes].sort((a, b) => a - b));
      expect(nombres().slice().sort()).toEqual(porInscritos.slice().sort());
      botones[0].click();
      fixture.detectChanges();
      expect(nombres()).toEqual(porInscritos);
      expect(tarjeta().querySelector('[role=status]')).toBeNull();
    });

    it('cambiar el orden no pide nada: no emite reintentar ni cambia el estado', () => {
      let pedidos = 0;
      componente.reintentar.subscribe(() => pedidos++);
      (qa('article[aria-labelledby=gi-asistencia] .selector-vista button')[1] as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(pedidos).toBe(0);
      expect(componente.estado).toBe('listo');
    });

    it('el texto de la tarjeta no baja de 12 px', () => {
      qa('article[aria-labelledby=gi-asistencia] .nombre-barra, article[aria-labelledby=gi-asistencia] .texto-medidor, article[aria-labelledby=gi-asistencia] .selector-vista button, article[aria-labelledby=gi-asistencia] .leyenda li')
        .forEach(t => expect(parseFloat(getComputedStyle(t).fontSize)).toBeGreaterThanOrEqual(12));
    });

    it('aclara que los asistentes son personas distintas por fila instructor-deporte', () => {
      expect(tarjeta().textContent).toContain('personas distintas por cada fila instructor-deporte');
    });

    it('usa tokens: primario y tonal claro, sin el morado ni el cian de antes ni el naranja', () => {
      const colores = Array.from(tarjeta().querySelectorAll('.leyenda .muestra')).map(m => (m as HTMLElement).style.background);
      expect(colores).toEqual(['var(--color-primario)', 'var(--color-tonal-95)']);
      expect(tarjeta().innerHTML).not.toMatch(/ed7d31|--color-error|pdi-4|pdi-5/i);
    });

    it('nota con cuántos deportes sin inscritos quedaron fuera, y nota de top 10', () => {
      const conCero = { ...RESUMEN_FICTICIO, subtotalesPorDeporte: [
        ...RESUMEN_FICTICIO.subtotalesPorDeporte, { ...RESUMEN_FICTICIO.subtotalesPorDeporte[0], deporte: 'Deporte vacío', inscritos: { hombres: 0, mujeres: 0, total: 0 } },
      ] };
      poner(conCero);
      expect(tarjeta().textContent).toContain('1 deporte sin inscritos no se muestra.');
      expect(tarjeta().querySelectorAll('.fila-medidor').length).toBe(5);
      const muchos = { ...RESUMEN_FICTICIO, subtotalesPorDeporte: Array.from({ length: 12 }, (_, i) => ({ ...RESUMEN_FICTICIO.subtotalesPorDeporte[0], deporte: `Deporte ${i}`, inscritos: { hombres: i + 1, mujeres: 0, total: i + 1 } })) };
      poner(muchos);
      expect(tarjeta().querySelectorAll('.fila-medidor').length).toBe(10);
      expect(tarjeta().textContent).toContain('Mostrando los 10 deportes con más inscritos de 12.');
    });

    it('un solo deporte dibuja una fila', () => {
      poner(RESUMEN_UNICO);
      expect(tarjeta().querySelectorAll('.fila-medidor').length).toBe(1);
    });

    it('sin inscritos en ningún deporte lo dice en lugar de dibujar barras', () => {
      poner({ ...RESUMEN_FICTICIO, subtotalesPorDeporte: RESUMEN_FICTICIO.subtotalesPorDeporte.map(s => ({ ...s, inscritos: { hombres: 0, mujeres: 0, total: 0 } })) });
      expect(tarjeta().textContent).toContain('Ningún deporte tiene inscritos con estos filtros.');
      expect(tarjeta().querySelector('.barras')).toBeNull();
    });
  });

  describe('¿Cuánto dicta cada instructor?', () => {
    beforeEach(() => { poner(RESUMEN_FICTICIO); abrir(); });
    const tarjeta = (): HTMLElement => q('article[aria-labelledby=gi-instructores]');

    it('una barra por instructor con sus cursos y atenciones como texto al final, y los nombres en Nombre Propio', () => {
      const filas = Array.from(tarjeta().querySelectorAll('.fila-barra'));
      expect(filas.map(f => f.querySelector('.nombre-barra')!.textContent!.trim())).toEqual(['Instructor Ficticio Uno', 'Instructor Ficticio Dos', 'Sin instructor']);
      expect(filas[0].querySelector('.texto-barra')!.textContent!.trim()).toBe('3 cursos · 17 atenciones');
    });

    it('"Sin instructor" al final, en gris y con "N cursos sin instructor registrado"', () => {
      const ultima = Array.from(tarjeta().querySelectorAll('.fila-barra')).pop()!;
      expect(ultima.querySelector('.texto-barra')!.textContent).toContain('2 cursos sin instructor registrado');
      expect((ultima.querySelector('.barra') as HTMLElement).style.background).toBe('var(--color-deshabilitado-texto)');
    });

    it('role="img" con aria-label de nombres completos, y los nombres largos se cortan con puntos suspensivos', () => {
      const grafica = tarjeta().querySelector('.barras')!;
      expect(grafica.getAttribute('role')).toBe('img');
      expect(grafica.getAttribute('aria-label')).toContain('Instructor Ficticio Uno: 3 cursos · 17 atenciones');
      expect(getComputedStyle(tarjeta().querySelector('.nombre-barra')!).textOverflow).toBe('ellipsis');
      expect(tarjeta().querySelector('.nombre-barra')!.getAttribute('title')).toBe('Instructor Ficticio Uno');
    });

    it('"Sin instructor" solo: una barra gris y nada más', () => {
      poner({ ...RESUMEN_FICTICIO, porInstructor: [RESUMEN_FICTICIO.porInstructor[2]] });
      expect(tarjeta().querySelectorAll('.fila-barra').length).toBe(1);
      expect(tarjeta().querySelector('.texto-barra')!.textContent).toContain('sin instructor registrado');
    });
  });

  it('no incluye la tarjeta "¿Se usan los cursos ofertados?" (no se puede calcular de forma confiable)', () => {
    poner(RESUMEN_FICTICIO);
    abrir();
    expect(el.textContent).not.toContain('¿Se usan los cursos ofertados?');
  });

  describe('estados', () => {
    it('cargando', () => {
      poner(null, 'cargando');
      abrir();
      expect(q('.estado').textContent).toContain('Cargando las gráficas');
      expect(qa('.tarjeta')).toHaveSize(0);
    });

    it('error, con Reintentar que avisa a la pestaña', () => {
      let pedidos = 0;
      componente.reintentar.subscribe(() => pedidos++);
      poner(null, 'error');
      abrir();
      expect(q('[role=alert]').textContent).toContain('No se pudieron cargar las gráficas');
      (q('[role=alert] .btn-secundario') as HTMLButtonElement).click();
      expect(pedidos).toBe(1);
    });

    it('vacío', () => {
      poner(RESUMEN_VACIO, 'vacio');
      abrir();
      expect(q('.estado').textContent).toContain('No hay actividad de instructores');
      expect(qa('.tarjeta')).toHaveSize(0);
    });
  });

  it('el texto de las gráficas no baja de 12 px', () => {
    poner(RESUMEN_FICTICIO);
    abrir();
    const menores = qa('.tarjeta *').filter(e => e.childElementCount === 0 && !!e.textContent!.trim() && parseFloat(getComputedStyle(e).fontSize) < 12);
    expect(menores).toHaveSize(0);
  });
});
