import { Component, ElementRef, forwardRef, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';

let siguienteId = 0;

/**
 * Selector de líneas deportivas: grupo de casillas con aspecto de chips, contador de seleccionadas y mensaje de error.
 * Es solo presentación: el valor (string[]) entra y sale por formControlName / ngModel; la validación sigue en quien lo usa.
 * Usa casillas nativas (input checkbox): operables con Tab y Espacio y expuestas como casillas a los lectores de pantalla.
 */
@Component({
  selector: 'app-selector-lineas',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './selector-lineas.component.html',
  styleUrls: ['./selector-lineas.component.css'],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectorLineasComponent), multi: true }],
})
export class SelectorLineasComponent implements ControlValueAccessor {
  /** Catálogo de líneas que se ofrecen. */
  @Input() opciones: string[] = [];
  /** Número del paso en el diálogo; si no se indica, no se muestra. */
  @Input() paso: number | null = null;
  /** true cuando el formulario exige al menos una línea (cambia el texto de ayuda). */
  @Input() requerido = false;
  /** Muestra el borde rojo y el mensaje "Seleccione al menos una línea". Lo decide quien usa el selector. */
  @Input() mostrarError = false;

  readonly idTitulo = `lineas-titulo-${++siguienteId}`;
  readonly idAyuda = `${this.idTitulo}-ayuda`;
  readonly idError = `${this.idTitulo}-error`;

  seleccion: string[] = [];
  deshabilitado = false;

  constructor(private anfitrion: ElementRef<HTMLElement>) {}

  /** Lleva el foco (y la vista) a la primera casilla: lo usa quien valida cuando el intento de aceptar falla. */
  enfocar(): void {
    this.anfitrion.nativeElement.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus();
  }

  private alCambiar: (valor: string[]) => void = () => undefined;
  private alTocar: () => void = () => undefined;

  get textoContador(): string {
    const n = this.seleccion.length;
    return `${n} ${n === 1 ? 'seleccionada' : 'seleccionadas'}`;
  }

  get descritoPor(): string {
    return this.mostrarError ? `${this.idAyuda} ${this.idError}` : this.idAyuda;
  }

  estaMarcada(linea: string): boolean {
    return this.seleccion.includes(linea);
  }

  alternar(linea: string): void {
    this.seleccion = this.estaMarcada(linea) ? this.seleccion.filter(l => l !== linea) : [...this.seleccion, linea];
    this.alCambiar(this.seleccion);
  }

  tocado(): void {
    this.alTocar();
  }

  writeValue(valor: string[] | null): void {
    this.seleccion = [...(valor ?? [])];
  }

  registerOnChange(fn: (valor: string[]) => void): void {
    this.alCambiar = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.alTocar = fn;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado = deshabilitado;
  }
}
