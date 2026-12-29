import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Subscription } from 'rxjs';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import { NotificacionService } from 'src/app/shared/notificacion/notificacion.service';
import { GrupoListadoDTO, ListadoInscritosDTO, PersonaListadoDTO } from 'src/app/Models/DTOs/listado-inscritos-dto';
import {
  AVISO_DATOS_PERSONALES, ContenidoListado, claveGrupo, contenidoListado, errorDeListado, etiquetaGrupo, filtrarPersonas, grupoDeClave,
  lineaPersona, programaDe, textoResumen,
} from 'src/app/shared/listado-inscritos.util';
import { nombreDePersona } from 'src/app/shared/nombre-persona.util';
import { fechaDeGeneracion, nombrePublico } from 'src/app/shared/reporte-mensual.util';
import { CONFIG_INSTITUCIONAL } from 'src/app/shared/reporte-institucional.config';
import { cargarImagenPng } from 'src/app/shared/reporte-mensual-logo';
import { construirPdfListado } from 'src/app/shared/listado-inscritos-pdf';
import { descargarExcel } from 'src/app/shared/listado-inscritos-excel';

/** Configuración del diálogo: ventana centrada de ancho min(920px, 94vw) y alto máximo 88vh; en celular la hoja de estilos la pasa a pantalla completa. */
export const CONFIG_VENTANA_LISTADO = {
  width: 'min(920px, 94vw)',
  maxWidth: '100vw',
  maxHeight: '88vh',
  panelClass: 'ventana-listado',
  ariaLabelledBy: 'titulo-inscritos',
  autoFocus: 'first-tabbable' as const,
  restoreFocus: true,
};

/** Qué curso y qué mes mostrar: el mes del reporte YA aplicado, no el del formulario sin aplicar. */
export interface DatosListadoInscritos {
  categoria: string;
  curso: string;
  anio: number;
  mes: number;
  /** "yyyy-MM". */
  mesClave: string;
}

/** Ventana "Listado de inscritos" (datos personales): vive solo en memoria y se borra al cerrarlo. */
@Component({
  selector: 'app-listado-inscritos',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatIconModule],
  templateUrl: './listado-inscritos.component.html',
  styleUrls: ['./listado-inscritos.component.css'],
})
export class ListadoInscritosComponent implements OnInit, OnDestroy {
  readonly aviso = AVISO_DATOS_PERSONALES;
  readonly etiquetaGrupo = etiquetaGrupo;
  readonly claveGrupo = claveGrupo;
  readonly lineaPersona = (p: PersonaListadoDTO): string => lineaPersona(p);
  readonly programaDe = programaDe;
  readonly nombreDePersona = nombreDePersona;
  readonly nombrePublico = nombrePublico;

  estado: 'cargando' | 'listo' | 'error' = 'cargando';
  error = { mensaje: '', reintentar: false };
  respuesta: ListadoInscritosDTO | null = null;
  /** Los grupos del curso salen de la primera respuesta (sin grupo elegido): así el selector no se achica al elegir uno. */
  grupos: GrupoListadoDTO[] = [];
  grupoClave = '';
  busqueda = '';
  visibles: PersonaListadoDTO[] = [];
  descargando: 'pdf' | 'excel' | null = null;

  private peticion?: Subscription;

  constructor(
    @Inject(MAT_DIALOG_DATA) public datos: DatosListadoInscritos,
    private ref: MatDialogRef<ListadoInscritosComponent>,
    private servicio: ReporteMensualService,
    private notificaciones: NotificacionService,
  ) {}

  ngOnInit(): void {
    this.cargar();
  }

  /** Los datos personales no se conservan: al cerrar se descartan la respuesta, la lista y la búsqueda. */
  ngOnDestroy(): void {
    this.peticion?.unsubscribe();
    this.respuesta = null;
    this.visibles = [];
    this.grupos = [];
    this.busqueda = '';
  }

  get grupoElegido(): GrupoListadoDTO | null {
    return grupoDeClave(this.grupos, this.grupoClave);
  }

  get resumen(): string {
    return this.respuesta ? textoResumen(this.respuesta.resumen) : '';
  }

  get sinInscritos(): boolean {
    return this.estado === 'listo' && (this.respuesta?.personas.length ?? 0) === 0;
  }

  get sinCoincidencias(): boolean {
    return this.estado === 'listo' && !this.sinInscritos && this.visibles.length === 0;
  }

  get puedeDescargar(): boolean {
    return this.estado === 'listo' && this.visibles.length > 0 && !this.descargando;
  }

  cargar(): void {
    this.peticion?.unsubscribe();
    this.estado = 'cargando';
    const g = this.grupoElegido;
    this.peticion = this.servicio.getInscritosCurso({
      categoria: this.datos.categoria, curso: this.datos.curso, anio: this.datos.anio, mes: this.datos.mes,
      grupo: g ? { grpAnio: g.grpAnio, grpIterable: g.grpIterable } : null,
    }).subscribe({
      next: respuesta => {
        this.respuesta = respuesta;
        if (!this.grupos.length) this.grupos = respuesta.grupos ?? [];
        this.estado = 'listo';
        this.actualizarVisibles();
      },
      error: (err: { status?: number }) => {
        this.respuesta = null;
        this.visibles = [];
        this.error = errorDeListado(err?.status);
        this.estado = 'error';
      },
    });
  }

  cambiarGrupo(clave: string): void {
    this.grupoClave = clave;
    this.cargar();
  }

  buscar(texto: string): void {
    this.busqueda = texto;
    this.actualizarVisibles();
  }

  cerrar(): void {
    this.ref.close();
  }

  async descargarPdf(): Promise<void> {
    await this.descargar('pdf', async c => {
      const { default: jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');
      const logo = await cargarImagenPng(CONFIG_INSTITUCIONAL.logoRuta);
      construirPdfListado(jsPDF, autoTable, c, CONFIG_INSTITUCIONAL, logo).save(c.archivoPdf);
    });
  }

  async descargarExcel(): Promise<void> {
    await this.descargar('excel', c => descargarExcel(c));
  }

  private async descargar(tipo: 'pdf' | 'excel', generar: (c: ContenidoListado) => Promise<void>): Promise<void> {
    if (!this.puedeDescargar || !this.respuesta) return;
    this.descargando = tipo;
    try {
      await generar(contenidoListado(this.respuesta, this.visibles,
        { mes: this.datos.mesClave, grupo: this.grupoElegido, busqueda: this.busqueda, generado: fechaDeGeneracion() }));
    } catch {
      this.notificaciones.error(`No se pudo generar el ${tipo === 'pdf' ? 'PDF' : 'Excel'}`, 'Intente de nuevo.');
    } finally {
      this.descargando = null;
    }
  }

  private actualizarVisibles(): void {
    this.visibles = filtrarPersonas(this.respuesta?.personas ?? [], this.busqueda);
  }
}
