import { Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { CursoSeleccionado, DetalleDeporteDTO, InscritosVinculoDTO, TotalGeneralDTO } from 'src/app/Models/DTOs/reporte-mensual-dto';
import { NotasDetalle, TEXTO_VACIO_DETALLE, notasDelDetalle, textoCursos } from 'src/app/shared/reporte-detalle.util';
import { etiquetaVinculoPlural, formatoNumero, nombrePublico } from 'src/app/shared/reporte-mensual.util';

let siguienteId = 0;

/**
 * "Detalle por curso": una fila de deporte (con su subtotal) que contrae sus cursos, y el total general al final.
 * En pantallas de menos de 768 px los mismos datos se dibujan como tarjetas. Todo viene calculado del backend: aquí solo se presenta.
 */
@Component({
  selector: 'app-detalle-por-deporte',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './detalle-por-deporte.component.html',
  styleUrls: ['./detalle-por-deporte.component.css'],
})
export class DetallePorDeporteComponent implements OnChanges {
  @Input() detalle: DetalleDeporteDTO[] = [];
  @Input() total: TotalGeneralDTO | null = null;
  /** "Ver estudiantes" de un curso (siempre el par categoría + curso); quien lo escucha abre el panel. */
  @Output() verEstudiantes = new EventEmitter<CursoSeleccionado>();
  /** "Inscritos por": Género (por defecto) o Vínculo. Lo guarda quien usa el componente, porque la tabla se destruye al recargar. */
  @Input() vista: 'genero' | 'vinculo' = 'genero';
  @Output() vistaChange = new EventEmitter<'genero' | 'vinculo'>();
  @Input() agruparFuncionarios = false;
  @Output() agruparChange = new EventEmitter<boolean>();

  readonly prefijo = `detalle-${++siguienteId}`;
  readonly textoVacio = TEXTO_VACIO_DETALLE;
  readonly numero = formatoNumero;
  readonly nombrePublico = nombrePublico;
  readonly textoCursos = textoCursos;
  readonly etiquetaPlural = etiquetaVinculoPlural;
  readonly textosAyuda = {
    inscritos: 'Personas matriculadas en algún momento del mes, sin lista de espera. Quien está en dos cursos cuenta dos veces.',
    atenciones: 'Cada vez que una persona asistió a una clase: una atención por persona y clase.',
  };

  /** Deportes contraídos; por defecto todo está expandido. */
  colapsados = new Set<string>();
  notas: NotasDetalle = { personasDistintas: null, sinDato: null };
  /** Columnas de la vista Vínculo, en el orden recibido (la unión de lo que traen el total, los subtotales y los cursos). */
  columnasVinculo: string[] = [];
  /** La vista Vínculo solo existe si TODAS las filas traen inscritosPorVinculo (un backend anterior no lo envía). */
  vinculoDisponible = false;
  ayudaAbierta: 'inscritos' | 'atenciones' | null = null;
  posicionAyuda = { top: 0, left: 0 };

  constructor(private anfitrion: ElementRef<HTMLElement>) {}

  ngOnChanges(): void {
    this.colapsados = new Set<string>();
    this.notas = notasDelDetalle(this.detalle, this.total);
    const listas = [this.total?.inscritosPorVinculo, ...this.detalle.flatMap(d => [d.subtotal.inscritosPorVinculo, ...d.cursos.map(c => c.inscritosPorVinculo)])];
    this.vinculoDisponible = !!this.total && listas.every(l => Array.isArray(l));
    this.columnasVinculo = this.vinculoDisponible ? [...new Set(listas.flatMap(l => (l ?? []).map(v => v.vinculo)))] : [];
    this.ayudaAbierta = null;
  }

  /** Lo que se dibuja: si piden Vínculo y no hay datos, se queda en Género en vez de romper la tabla. */
  get porVinculo(): boolean {
    return this.vista === 'vinculo' && this.vinculoDisponible;
  }

  /** Columnas del bloque Inscritos: Total + (Hombres, Mujeres) o Total + una por vínculo. */
  get columnasInscritos(): number {
    return this.porVinculo ? 1 + this.columnasVinculo.length : 3;
  }

  elegirVista(vista: 'genero' | 'vinculo'): void {
    if (vista === 'vinculo' && !this.vinculoDisponible) return;
    this.vista = vista;
    this.vistaChange.emit(vista);
  }

  alCambiarAgrupacion(evento: Event): void {
    this.agruparChange.emit((evento.target as HTMLInputElement).checked);
  }

  /** Inscritos de un vínculo en una fila (0 si esa fila no lo trae). */
  cantidad(lista: InscritosVinculoDTO[] | undefined, vinculo: string): number {
    return lista?.find(v => v.vinculo === vinculo)?.inscritos ?? 0;
  }

  get todoExpandido(): boolean {
    return this.colapsados.size === 0;
  }

  /** Un deporte con un solo curso se dibuja como una única fila: no tiene subtotal aparte ni flecha para contraer. */
  esUnico(d: DetalleDeporteDTO): boolean {
    return d.cursos.length === 1;
  }

  /** "Contraer todo" solo tiene sentido si algún deporte tiene varios cursos. */
  get hayVarios(): boolean {
    return this.detalle.some(d => !this.esUnico(d));
  }

  alternarTodo(): void {
    this.colapsados = this.todoExpandido ? new Set(this.detalle.filter(d => !this.esUnico(d)).map(d => d.deporte)) : new Set<string>();
  }

  estaColapsado(deporte: string): boolean {
    return this.colapsados.has(deporte);
  }

  alternarDeporte(deporte: string): void {
    const nuevos = new Set(this.colapsados);
    if (!nuevos.delete(deporte)) nuevos.add(deporte);
    this.colapsados = nuevos;
  }

  idDeporte(indice: number, sufijo = ''): string {
    return `${this.prefijo}-d${indice}${sufijo}`;
  }

  /** La ayuda se abre y se cierra con el mismo botón; se dibuja bajo el botón, dentro de la tarjeta. */
  alternarAyuda(clave: 'inscritos' | 'atenciones', boton: HTMLElement, seccion: HTMLElement): void {
    if (this.ayudaAbierta === clave) {
      this.ayudaAbierta = null;
      return;
    }
    const b = boton.getBoundingClientRect();
    const s = seccion.getBoundingClientRect();
    const ancho = Math.min(280, s.width);
    this.posicionAyuda = { top: b.bottom - s.top + 6, left: Math.max(0, Math.min(b.left - s.left, s.width - ancho)) };
    this.ayudaAbierta = clave;
  }

  /** Escape la cierra desde cualquier parte, y devuelve el foco a su botón. */
  @HostListener('document:keydown.escape')
  cerrarAyuda(): void {
    if (!this.ayudaAbierta) return;
    const clave = this.ayudaAbierta;
    this.ayudaAbierta = null;
    this.anfitrion.nativeElement.querySelector<HTMLElement>(`[data-ayuda="${clave}"]`)?.focus();
  }

  /** Pulsar fuera de la ayuda y de sus botones la cierra. */
  @HostListener('document:click', ['$event'])
  alPulsar(evento: Event): void {
    if (!this.ayudaAbierta) return;
    const destino = evento.target as HTMLElement | null;
    if (!destino?.closest('.ayuda-grupo, .tooltip-ayuda')) this.ayudaAbierta = null;
  }
}
