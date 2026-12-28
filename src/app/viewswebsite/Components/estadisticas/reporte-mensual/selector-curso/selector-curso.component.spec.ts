import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SelectorCursoComponent } from './selector-curso.component';
import { CursoOpcionDTO, CursoSeleccionado } from 'src/app/Models/DTOs/reporte-mensual-dto';

const CURSOS: CursoOpcionDTO[] = [
  { categoria: 'Recreativo', curso: 'Ajedrez funcionarios', deporte: 'Ajedrez', publico: 'FUNCIONARIO' },
  { categoria: 'Semillero', curso: 'Natación', deporte: 'Natación', publico: 'ESTUDIANTE' },
  { categoria: 'Recreativo', curso: 'Natación', deporte: 'Natación', publico: 'MIXTO' },
];

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, SelectorCursoComponent],
  template: '<app-selector-curso [formControl]="control" [cursos]="cursos" [deporte]="deporte"></app-selector-curso>',
})
class AnfitrionComponent {
  control = new FormControl<CursoSeleccionado | null>(null);
  cursos = CURSOS;
  deporte = '';
}

describe('SelectorCursoComponent', () => {
  let fixture: ComponentFixture<AnfitrionComponent>;
  let el: HTMLElement;

  const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const qa = (sel: string): HTMLElement[] => Array.from(el.querySelectorAll(sel)) as HTMLElement[];
  const detectar = (): void => fixture.detectChanges();
  const abrir = (): void => { q<HTMLButtonElement>('.disparador').click(); detectar(); };
  const opciones = (): string[] => qa('[role="option"] .nombre').map(o => o.textContent!.trim());

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AnfitrionComponent] }).compileComponents();
    fixture = TestBed.createComponent(AnfitrionComponent);
    el = fixture.nativeElement;
    document.body.appendChild(el);
    detectar();
  });

  afterEach(() => el.remove());

  it('cerrado muestra "Todos los cursos" y el botón anuncia un listbox cerrado', () => {
    expect(q('.valor').textContent!.trim()).toBe('Todos los cursos');
    const boton = q('.disparador');
    expect(boton.getAttribute('aria-haspopup')).toBe('listbox');
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    expect(q('.panel')).toBeNull();
    expect(q('label').getAttribute('for')).toBe(boton.id);
  });

  it('al abrirlo ofrece el buscador "Buscar curso por nombre" y "Todos los cursos" primero', () => {
    abrir();
    expect(q('.disparador').getAttribute('aria-expanded')).toBe('true');
    expect(q('.buscador').getAttribute('placeholder')).toBe('Buscar curso por nombre');
    expect(opciones()[0]).toBe('Todos los cursos');
  });

  it('agrupa por deporte con su nombre como encabezado y muestra "categoría · público" en cada opción', () => {
    abrir();
    expect(qa('.encabezado-grupo').map(e => e.textContent!.trim())).toEqual(['Ajedrez', 'Natación']);
    expect(qa('[role="option"] .meta').map(m => m.textContent!.trim())).toEqual([
      'Recreativo · Funcionarios', 'Semillero · Estudiantes', 'Recreativo · Toda la comunidad']);
    expect(qa('[role="group"]').every(g => g.hasAttribute('aria-labelledby'))).toBeTrue();
  });

  it('el buscador filtra por nombre (sin tildes ni mayúsculas) y avisa cuando nada coincide', () => {
    abrir();
    const buscador = q<HTMLInputElement>('.buscador');
    buscador.value = 'NATACION';
    buscador.dispatchEvent(new Event('input'));
    detectar();
    expect(qa('.encabezado-grupo').map(e => e.textContent!.trim())).toEqual(['Natación']);
    expect(opciones()).toEqual(['Todos los cursos', 'Natación', 'Natación']);

    buscador.value = 'xyz';
    buscador.dispatchEvent(new Event('input'));
    detectar();
    expect(q('.sin-resultados').textContent).toContain('Ningún curso coincide');
  });

  it('elegir una opción entrega el par {categoria, curso}, cierra el panel y devuelve el foco al campo', () => {
    abrir();
    qa('[role="option"]')[3].click();                                 // Natación de la categoría Recreativo
    detectar();
    expect(fixture.componentInstance.control.value).toEqual({ categoria: 'Recreativo', curso: 'Natación' });
    expect(q('.panel')).toBeNull();
    expect(document.activeElement).toBe(q('.disparador'));
    expect(q('.valor').textContent).toContain('Natación');
    expect(q('.valor').textContent).toContain('Recreativo');
  });

  it('dos cursos con el mismo nombre en categorías distintas se distinguen: solo uno queda marcado', () => {
    fixture.componentInstance.control.setValue({ categoria: 'Semillero', curso: 'Natación' });
    abrir();
    const marcadas = qa('[role="option"]').map(o => o.getAttribute('aria-selected'));
    expect(marcadas).toEqual(['false', 'false', 'true', 'false']);
  });

  it('"Todos los cursos" devuelve null', () => {
    fixture.componentInstance.control.setValue({ categoria: 'Recreativo', curso: 'Natación' });
    abrir();
    qa('[role="option"]')[0].click();
    detectar();
    expect(fixture.componentInstance.control.value).toBeNull();
  });

  it('con un deporte elegido la etiqueta dice "Cursos de <deporte>"', () => {
    fixture.componentInstance.deporte = 'Natación';
    detectar();
    expect(q('label').textContent!.trim()).toBe('Cursos de Natación');
  });

  it('Esc cierra el panel y devuelve el foco; pulsar fuera también lo cierra', () => {
    abrir();
    q('.buscador').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    detectar();
    expect(q('.panel')).toBeNull();
    expect(document.activeElement).toBe(q('.disparador'));

    abrir();
    document.body.click();
    detectar();
    expect(q('.panel')).toBeNull();
  });

  it('flecha abajo pasa del buscador a la primera opción y entre opciones; flecha arriba vuelve', () => {
    abrir();
    const buscador = q<HTMLInputElement>('.buscador');
    buscador.focus();
    buscador.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    const items = qa('[role="option"]');
    expect(document.activeElement).toBe(items[0]);
    items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(items[1]);
    items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(document.activeElement).toBe(items[0]);
  });

  it('desactivado no se abre', () => {
    fixture.componentInstance.control.disable();
    detectar();
    expect(q<HTMLButtonElement>('.disparador').disabled).toBeTrue();
  });
});
