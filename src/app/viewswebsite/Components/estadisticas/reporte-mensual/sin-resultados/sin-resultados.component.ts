import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { FiltrosReporte } from 'src/app/Models/DTOs/reporte-mensual-dto';
import {
  AVISO_COMBINACION, ClaveFiltro, FiltroEnTexto, combinacionImposible, filtrosQuitablesQueVacian, lineaDeFiltros,
} from 'src/app/shared/reporte-mensual.util';

/**
 * "No hay resultados con estos filtros": nombra los filtros activos y ofrece un botón "Quitar …" por cada uno que pueda causar el vacío,
 * más "Limpiar filtros". Quien lo usa decide qué hacer con cada evento (volver a aplicar los filtros una sola vez). Solo presentación.
 */
@Component({
  selector: 'app-sin-resultados',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './sin-resultados.component.html',
  styleUrls: ['./sin-resultados.component.css'],
})
export class SinResultadosComponent {
  @Input() filtros!: FiltrosReporte;
  /** Cuando algo se está volviendo a pedir, los botones se desactivan para no repetir el pedido. */
  @Input() ocupado = false;
  @Output() quitar = new EventEmitter<ClaveFiltro>();
  @Output() limpiar = new EventEmitter<void>();

  readonly aviso = AVISO_COMBINACION;

  get linea(): string {
    return lineaDeFiltros(this.filtros);
  }

  get quitables(): FiltroEnTexto[] {
    return filtrosQuitablesQueVacian(this.filtros);
  }

  get hayCombinacionImposible(): boolean {
    return combinacionImposible(this.filtros);
  }
}
