import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { Subscription } from 'rxjs';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import { NotificacionService } from 'src/app/shared/notificacion/notificacion.service';
import { FiltrosReporte } from 'src/app/Models/DTOs/reporte-mensual-dto';
import { CifrasResumenDTO, PorInstructorDTO, ResumenDeporteInstructorDTO } from 'src/app/Models/DTOs/resumen-deporte-instructor-dto';
import { nombreDePersona } from 'src/app/shared/nombre-persona.util';
import { ClaveFiltro, etiquetaVinculoPlural, fechaDeGeneracion, filtrosQuitablesQueVacian, formatoNumero } from 'src/app/shared/reporte-mensual.util';
import {
  ContenidoResumenExcel, NOTA_ASISTENTES, NOTA_CURSOS_OFERTADOS, TEXTO_VACIO_RESUMEN, cantidadDeVinculo, columnasDeVinculo, contenidoResumenExcel, deportesDe, esDesplegable,
  nombreAccesibleInstructor, textoDeportes,
  notaClasesDeOtroInstructor, respuestaValida, resumenVacio,
} from 'src/app/shared/resumen-instructor.util';
import { descargarExcelResumen } from 'src/app/shared/resumen-instructor-excel';
import { GraficasInstructorComponent } from '../graficas-instructor/graficas-instructor.component';
import { SinResultadosComponent } from '../sin-resultados/sin-resultados.component';

let siguienteId = 0;

/** Lo que cambia el resumen: el endpoint no usa vínculo ni agruparFuncionarios, así que no cuentan. */
function claveDeFiltros(f: FiltrosReporte): string {
  return JSON.stringify([f.mes, f.disciplina, f.modalidad, f.publico, f.genero, f.facultad, f.curso?.categoria ?? '', f.curso?.curso ?? '', f.programa]);
}

/**
 * "Resumen por deporte e instructor": una fila por instructor, agrupada por deporte (con subtotal) y un total general. Pide el
 * resumen al backend con los filtros YA aplicados del reporte y lo exporta a Excel con el formato del informe del coordinador.
 * Del instructor solo se conoce el nombre: nunca hay cédula ni correo.
 */
@Component({
  selector: 'app-resumen-instructor',
  standalone: true,
  imports: [CommonModule, MatIconModule, GraficasInstructorComponent, SinResultadosComponent],
  templateUrl: './resumen-instructor.component.html',
  styleUrls: ['./resumen-instructor.component.css'],
})
export class ResumenInstructorComponent implements OnChanges, OnDestroy {
  /** Los filtros aplicados del reporte; cada objeto nuevo vuelve a pedir el resumen. */
  @Input() filtros: FiltrosReporte | null = null;
  /** Solo se pide al backend mientras su pestaña está abierta; y no se repite con los mismos filtros. */
  @Input() activo = true;
  /** Quitar un filtro o limpiarlos desde el mensaje de "No hay resultados": lo hace quien aplica los filtros. */
  @Output() quitar = new EventEmitter<ClaveFiltro>();
  @Output() limpiar = new EventEmitter<void>();

  readonly prefijo = `resumen-${++siguienteId}`;
  readonly textoVacio = TEXTO_VACIO_RESUMEN;

  /** Con filtros activos que pueden causar el vacío se ofrece quitarlos; sin ellos, solo el texto. */
  get hayFiltrosQueQuitar(): boolean {
    return !!this.filtros && filtrosQuitablesQueVacian(this.filtros).length > 0;
  }
  readonly numero = formatoNumero;
  readonly etiquetaPlural = etiquetaVinculoPlural;
  readonly nombreDePersona = nombreDePersona;
  readonly deportesDe = deportesDe;
  readonly esDesplegable = esDesplegable;
  readonly notaAsistentes = NOTA_ASISTENTES;
  readonly notaCursos = NOTA_CURSOS_OFERTADOS;
  readonly textoDeportes = textoDeportes;
  readonly nombreAccesible = nombreAccesibleInstructor;
  /** La descarga real; las pruebas la reemplazan para no generar archivos. */
  descargarExcelResumen: (c: ContenidoResumenExcel) => Promise<void> = descargarExcelResumen;

  estado: 'cargando' | 'listo' | 'error' | 'vacio' = 'cargando';
  datos: ResumenDeporteInstructorDTO | null = null;
  instructores: PorInstructorDTO[] = [];
  columnasVinculo: string[] = [];
  nota = '';
  /** "Inscritos por": Género (por defecto) o Vínculo; independiente del de "Detalle por curso". */
  vista: 'genero' | 'vinculo' = 'genero';
  agruparFuncionarios = false;
  /** Posiciones de los instructores desplegados; por defecto todo está contraído (una fila por instructor). */
  abiertos = new Set<number>();
  exportando = false;
  /** Sección "Gráficas por deporte e instructor": empieza cerrada y solo vive en memoria. */
  graficasAbiertas = false;

  private peticion?: Subscription;
  /** Con qué filtros se cargó (o se está cargando) el resumen que se ve. */
  private claveCargada = '';
  private claveEnCurso = '';

  constructor(private servicio: ReporteMensualService, private notificaciones: NotificacionService) {}

  ngOnChanges(): void {
    if (!this.activo || !this.filtros?.mes) return;
    const clave = claveDeFiltros(this.filtros);
    if (clave === this.claveCargada || clave === this.claveEnCurso) return;
    this.cargar();
  }

  ngOnDestroy(): void {
    this.peticion?.unsubscribe();
  }

  cargar(): void {
    if (!this.filtros?.mes) return;
    this.peticion?.unsubscribe();
    this.estado = 'cargando';
    const clave = claveDeFiltros(this.filtros);
    this.claveEnCurso = clave;
    this.peticion = this.servicio.getResumenDeporteInstructor(this.filtros).subscribe({
      next: datos => {
        this.claveCargada = clave;
        this.claveEnCurso = '';
        if (!respuestaValida(datos)) {
          this.fallar();
          return;
        }
        this.datos = datos;
        this.abiertos = new Set<number>();
        this.armar();
        this.estado = resumenVacio(datos) ? 'vacio' : 'listo';
      },
      error: () => this.fallar(),
    });
  }

  private fallar(): void {
    this.claveEnCurso = '';
    this.datos = null;
    this.instructores = [];
    this.estado = 'error';
  }

  get porVinculo(): boolean {
    return this.vista === 'vinculo';
  }

  /** Columnas del bloque Inscritos: Total + (Hombres, Mujeres) o Total + una por vínculo. */
  get columnasInscritos(): number {
    return this.porVinculo ? 1 + this.columnasVinculo.length : 3;
  }

  get puedeExportar(): boolean {
    return this.estado === 'listo' && !this.exportando;
  }

  /** Posiciones de los instructores con más de un deporte (los únicos que se despliegan). */
  private get desplegables(): number[] {
    return this.instructores.flatMap((i, k) => (esDesplegable(i) ? [k] : []));
  }

  get hayDesplegables(): boolean {
    return this.desplegables.length > 0;
  }

  get todoExpandido(): boolean {
    return this.hayDesplegables && this.desplegables.every(k => this.abiertos.has(k));
  }

  elegirVista(vista: 'genero' | 'vinculo'): void {
    this.vista = vista;
  }

  cambiarAgrupacion(evento: Event): void {
    this.agruparFuncionarios = (evento.target as HTMLInputElement).checked;
    this.armar();
  }

  cantidad(o: CifrasResumenDTO, vinculo: string): number {
    return cantidadDeVinculo(o.porVinculo, vinculo, this.agruparFuncionarios);
  }

  alternarTodo(): void {
    this.abiertos = this.todoExpandido ? new Set<number>() : new Set(this.desplegables);
  }

  estaAbierto(indice: number): boolean {
    return this.abiertos.has(indice);
  }

  alternarInstructor(indice: number): void {
    const nuevos = new Set(this.abiertos);
    if (!nuevos.delete(indice)) nuevos.add(indice);
    this.abiertos = nuevos;
  }

  idInstructor(indice: number, sufijo = ''): string {
    return `${this.prefijo}-i${indice}${sufijo}`;
  }

  async exportarExcel(): Promise<void> {
    if (!this.puedeExportar || !this.datos || !this.filtros) return;
    this.exportando = true;
    try {
      await this.descargarExcelResumen(contenidoResumenExcel(this.datos, this.filtros,
        { generado: fechaDeGeneracion(), agruparFuncionarios: this.agruparFuncionarios }));
    } catch {
      this.notificaciones.error('No se pudo exportar el Excel', 'Intente de nuevo.');
    } finally {
      this.exportando = false;
    }
  }

  private armar(): void {
    if (!this.datos) return;
    this.instructores = this.datos.porInstructor;
    this.columnasVinculo = columnasDeVinculo(this.datos, this.agruparFuncionarios);
    this.nota = notaClasesDeOtroInstructor(this.datos.calidad?.clasesDeOtroInstructor ?? 0);
  }
}
