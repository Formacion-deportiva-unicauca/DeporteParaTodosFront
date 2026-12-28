import { Component, ElementRef, forwardRef, HostListener, Input, OnChanges, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { CursoOpcionDTO, CursoSeleccionado } from 'src/app/Models/DTOs/reporte-mensual-dto';
import { GrupoDeCursos, agruparCursosPorDeporte, claveCurso, etiquetaCampoCurso } from 'src/app/shared/reporte-detalle.util';
import { nombrePublico } from 'src/app/shared/reporte-mensual.util';

let siguienteId = 0;

/**
 * Selector de curso con buscador. El valor es SIEMPRE el par {categoria, curso} (el nombre solo puede repetirse entre categorías);
 * null = "Todos los cursos". Las opciones se agrupan por deporte y muestran "categoría · público" en gris.
 * Teclado: Enter/Espacio abre; flechas recorren las opciones; Esc cierra y devuelve el foco al campo.
 */
@Component({
  selector: 'app-selector-curso',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './selector-curso.component.html',
  styleUrls: ['./selector-curso.component.css'],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectorCursoComponent), multi: true }],
})
export class SelectorCursoComponent implements ControlValueAccessor, OnChanges {
  @Input() cursos: CursoOpcionDTO[] = [];
  /** Deporte elegido en el filtro (vacío = todos): cambia la etiqueta del campo. */
  @Input() deporte = '';

  @ViewChild('buscador') buscador?: ElementRef<HTMLInputElement>;
  @ViewChild('disparador') disparador?: ElementRef<HTMLButtonElement>;

  readonly id = `selector-curso-${++siguienteId}`;
  readonly nombrePublico = nombrePublico;
  readonly claveCurso = claveCurso;

  valor: CursoSeleccionado | null = null;
  abierto = false;
  busqueda = '';
  deshabilitado = false;
  grupos: GrupoDeCursos[] = [];

  private alCambiar: (valor: CursoSeleccionado | null) => void = () => undefined;
  private alTocar: () => void = () => undefined;

  constructor(private anfitrion: ElementRef<HTMLElement>) {}

  ngOnChanges(): void {
    this.grupos = agruparCursosPorDeporte(this.cursos, this.busqueda);
  }

  get etiqueta(): string {
    return etiquetaCampoCurso(this.deporte);
  }

  get textoValor(): string {
    return this.valor ? this.valor.curso : 'Todos los cursos';
  }

  get detalleValor(): string {
    return this.valor ? this.valor.categoria : '';
  }

  alternar(): void {
    if (this.abierto) {
      this.cerrar(true);
      return;
    }
    this.abierto = true;
    this.busqueda = '';
    this.grupos = agruparCursosPorDeporte(this.cursos, '');
    setTimeout(() => this.buscador?.nativeElement.focus());
  }

  cerrar(devolverFoco: boolean): void {
    if (!this.abierto) return;
    this.abierto = false;
    this.alTocar();
    if (devolverFoco) this.disparador?.nativeElement.focus();
  }

  buscar(texto: string): void {
    this.busqueda = texto;
    this.grupos = agruparCursosPorDeporte(this.cursos, texto);
  }

  elegir(curso: CursoOpcionDTO | null): void {
    this.valor = curso ? { categoria: curso.categoria, curso: curso.curso } : null;
    this.alCambiar(this.valor);
    this.cerrar(true);
  }

  esElegido(curso: CursoOpcionDTO): boolean {
    return claveCurso(this.valor) === claveCurso(curso);
  }

  /** Flechas: del buscador a la primera opción y entre opciones; arriba desde la primera vuelve al buscador. */
  alPulsarTecla(evento: KeyboardEvent): void {
    if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return;
    const items = [this.buscador?.nativeElement, ...Array.from(this.anfitrion.nativeElement.querySelectorAll<HTMLElement>('[role="option"]'))]
      .filter((e): e is HTMLElement => !!e);
    const actual = items.indexOf(document.activeElement as HTMLElement);
    const siguiente = evento.key === 'ArrowDown' ? Math.min(actual + 1, items.length - 1) : Math.max(actual - 1, 0);
    items[siguiente]?.focus();
    evento.preventDefault();
  }

  /** Pulsar fuera del selector lo cierra. */
  @HostListener('document:click', ['$event'])
  alPulsarFuera(evento: Event): void {
    if (this.abierto && !this.anfitrion.nativeElement.contains(evento.target as Node)) this.cerrar(false);
  }

  writeValue(valor: CursoSeleccionado | null): void {
    this.valor = valor ?? null;
  }

  registerOnChange(fn: (valor: CursoSeleccionado | null) => void): void {
    this.alCambiar = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.alTocar = fn;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado = deshabilitado;
  }
}
