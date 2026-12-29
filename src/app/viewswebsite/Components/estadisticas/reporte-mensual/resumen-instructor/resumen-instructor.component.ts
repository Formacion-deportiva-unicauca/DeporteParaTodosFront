import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { Subscription } from 'rxjs';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import { NotificacionService } from 'src/app/shared/notificacion/notificacion.service';
import { FiltrosReporte } from 'src/app/Models/DTOs/reporte-mensual-dto';
import { CifrasResumenDTO, ResumenDeporteInstructorDTO } from 'src/app/Models/DTOs/resumen-deporte-instructor-dto';
import { nombreDePersona } from 'src/app/shared/nombre-persona.util';
import { etiquetaVinculoPlural, fechaDeGeneracion, formatoNumero } from 'src/app/shared/reporte-mensual.util';
import { textoCursos } from 'src/app/shared/reporte-detalle.util';
import {
  ContenidoResumenExcel, GrupoDeporteResumen, TEXTO_VACIO_RESUMEN, agruparPorDeporte, cantidadDeVinculo, columnasDeVinculo, contenidoResumenExcel, esUnico,
  notaClasesDeOtroInstructor, resumenVacio,
} from 'src/app/shared/resumen-instructor.util';
import { descargarExcelResumen } from 'src/app/shared/resumen-instructor-excel';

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
  imports: [CommonModule, MatIconModule],
  templateUrl: './resumen-instructor.component.html',
  styleUrls: ['./resumen-instructor.component.css'],
})
export class ResumenInstructorComponent implements OnChanges, OnDestroy {
  /** Los filtros aplicados del reporte; cada objeto nuevo vuelve a pedir el resumen. */
  @Input() filtros: FiltrosReporte | null = null;
  /** Solo se pide al backend mientras su pestaña está abierta; y no se repite con los mismos filtros. */
  @Input() activo = true;

  readonly prefijo = `resumen-${++siguienteId}`;
  readonly textoVacio = TEXTO_VACIO_RESUMEN;
  readonly numero = formatoNumero;
  readonly textoCursos = textoCursos;
  readonly etiquetaPlural = etiquetaVinculoPlural;
  readonly nombreDePersona = nombreDePersona;
  readonly esUnico = esUnico;
  /** La descarga real; las pruebas la reemplazan para no generar archivos. */
  descargarExcelResumen: (c: ContenidoResumenExcel) => Promise<void> = descargarExcelResumen;

  estado: 'cargando' | 'listo' | 'error' | 'vacio' = 'cargando';
  datos: ResumenDeporteInstructorDTO | null = null;
  grupos: GrupoDeporteResumen[] = [];
  columnasVinculo: string[] = [];
  nota = '';
  /** "Inscritos por": Género (por defecto) o Vínculo; independiente del de "Detalle por curso". */
  vista: 'genero' | 'vinculo' = 'genero';
  agruparFuncionarios = false;
  colapsados = new Set<string>();
  exportando = false;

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
        this.datos = datos;
        this.colapsados = new Set<string>();
        this.armar();
        this.estado = resumenVacio(datos) ? 'vacio' : 'listo';
      },
      error: () => {
        this.claveEnCurso = '';
        this.datos = null;
        this.grupos = [];
        this.estado = 'error';
      },
    });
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

  get hayVarios(): boolean {
    return this.grupos.some(g => !esUnico(g));
  }

  get todoExpandido(): boolean {
    return this.colapsados.size === 0;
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
    this.colapsados = this.todoExpandido ? new Set(this.grupos.filter(g => !esUnico(g)).map(g => g.deporte)) : new Set<string>();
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
    this.grupos = agruparPorDeporte(this.datos);
    this.columnasVinculo = columnasDeVinculo(this.datos, this.agruparFuncionarios);
    this.nota = notaClasesDeOtroInstructor(this.datos.calidad?.clasesDeOtroInstructor ?? 0);
  }
}
