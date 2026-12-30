import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { ResumenDeporteInstructorDTO } from 'src/app/Models/DTOs/resumen-deporte-instructor-dto';
import {
  COLOR_INSTRUCTOR, COLOR_PISTA, COLOR_RELLENO, COLOR_SIN_INSTRUCTOR, DatosAsistencia, DatosInstructores, NOTA_ASISTENTES_GRAFICA, OrdenAsistencia, TEXTO_ORDEN,
  datosAsistencia, datosInstructores,
} from 'src/app/shared/graficas-instructor.util';
import { formatoNumero } from 'src/app/shared/reporte-mensual.util';

let siguienteId = 0;

/**
 * "Gráficas por deporte e instructor": sección cerrada al entrar, debajo de la tabla del resumen. Dos tarjetas con las cifras que ya
 * trae el resumen (asistencia por deporte y cursos por instructor). Se dibujan con HTML y CSS, sin librerías. Solo presentación.
 * La tarjeta "¿Se usan los cursos ofertados?" no está: el total de cursos ofertados cuenta un curso una vez por instructor, así que
 * restarle los cursos con actividad no da una cifra confiable.
 */
@Component({
  selector: 'app-graficas-instructor',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './graficas-instructor.component.html',
  styleUrls: ['./graficas-instructor.component.css'],
})
export class GraficasInstructorComponent implements OnChanges {
  @Input() datos: ResumenDeporteInstructorDTO | null = null;
  /** Estado del resumen que alimenta las gráficas: la pestaña lo carga, aquí solo se informa. */
  @Input() estado: 'cargando' | 'listo' | 'error' | 'vacio' = 'cargando';
  /** Empieza cerrada. Solo en memoria; la guarda quien usa el componente porque el resumen puede volver a cargarse. */
  @Input() abierta = false;
  @Output() abiertaChange = new EventEmitter<boolean>();
  /** Reintento del resumen cuando falla (lo hace la pestaña). */
  @Output() reintentar = new EventEmitter<void>();

  readonly prefijo = `graficas-instructor-${++siguienteId}`;
  readonly numero = formatoNumero;
  readonly colorPista = COLOR_PISTA;
  readonly colorRelleno = COLOR_RELLENO;
  /** Orden de la tarjeta de asistencia: solo en memoria; cambiarlo no pide nada, solo reordena lo que ya está cargado. */
  orden: OrdenAsistencia = 'inscritos';
  /** Aviso para lectores de pantalla (aria-live) tras cambiar el orden; vacío hasta el primer cambio. */
  avisoOrden = '';
  readonly colorInstructor = COLOR_INSTRUCTOR;
  readonly colorSinInstructor = COLOR_SIN_INSTRUCTOR;
  readonly notaAsistentes = NOTA_ASISTENTES_GRAFICA;

  asistencia: DatosAsistencia = { barras: [], nota: '', notaSinInscritos: '', resumen: '' };
  instructores: DatosInstructores = { barras: [], nota: '', resumen: '' };

  ngOnChanges(): void {
    if (!this.datos) return;
    this.asistencia = datosAsistencia(this.datos.subtotalesPorDeporte, this.orden);
    this.instructores = datosInstructores(this.datos.porInstructor);
  }

  get idSeccion(): string {
    return `${this.prefijo}-contenido`;
  }

  alternar(): void {
    this.abierta = !this.abierta;
    this.abiertaChange.emit(this.abierta);
  }

  elegirOrden(orden: OrdenAsistencia): void {
    if (orden === this.orden) return;
    this.orden = orden;
    this.avisoOrden = `Deportes ordenados por ${TEXTO_ORDEN[orden]}.`;
    this.ngOnChanges();
  }

  etiquetaInstructores(): string {
    return `Barras de cursos ofertados por instructor, con sus atenciones. ${this.instructores.resumen}`;
  }
}
