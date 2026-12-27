import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { Color, NgxChartsModule, ScaleType } from '@swimlane/ngx-charts';
import { Subscription } from 'rxjs';
import { SidenavComponent } from 'src/app/viewswebsite/pages/sidenav/sidenav.component';
import { EsqueletoComponent } from 'src/app/shared/esqueleto/esqueleto.component';
import { PerfilService } from 'src/app/services/perfil.service';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import { NotificacionService } from 'src/app/shared/notificacion/notificacion.service';
import { FiltrosReporte, OpcionesReporteDTO, ReporteMensualDTO } from 'src/app/Models/DTOs/reporte-mensual-dto';
import {
  AVISO_FACULTAD, DEFINICIONES, EstadoVistaReporte, Medida, VINCULOS, datosBarrasPorCurso, datosBarrasPorVinculo, datosDonaGenero,
  estadoDelReporte, etiquetaDirigidoA, fechaDeGeneracion, filtrosAvanzadosActivos, filtrosEnTexto, filtrosVacios, formatoNumero, formatoPorcentaje,
  hayFiltros, mesInicial, mesesDisponibles, nombrePublico, resumenGrafica,
} from 'src/app/shared/reporte-mensual.util';
import { contenidoExportable } from 'src/app/shared/reporte-mensual-exportar.util';
import { construirPdf } from 'src/app/shared/reporte-mensual-pdf';
import { cargarImagenPng } from 'src/app/shared/reporte-mensual-logo';
import { CONFIG_INSTITUCIONAL } from 'src/app/shared/reporte-institucional.config';
import { COLOR_GENERO, colorDeVinculo } from 'src/app/shared/reporte-mensual-colores';
import { AuthService } from 'src/app/services/auth.service';

/**
 * Reporte mensual (solo Coordinador). El backend decide: si responde 403 se muestra "sin permiso". Los filtros se aplican con el
 * botón "Aplicar"; mientras tanto la pantalla conserva el reporte anterior. Cada gráfica tiene su tabla equivalente.
 */
@Component({
  selector: 'app-reporte-mensual',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, MatIconModule, NgxChartsModule, SidenavComponent, EsqueletoComponent],
  templateUrl: './reporte-mensual.component.html',
  styleUrls: ['./reporte-mensual.component.css'],
})
export class ReporteMensualComponent implements OnInit, OnDestroy {
  readonly vinculos = VINCULOS;
  readonly avisoFacultad = AVISO_FACULTAD;
  readonly definiciones = DEFINICIONES;
  /** Colores fijos por categoría (los mismos del PDF); además cada barra lleva su valor y hay una tabla equivalente. */
  readonly coloresGenero = Object.entries(COLOR_GENERO).map(([name, value]) => ({ name, value }));
  coloresVinculo: { name: string; value: string }[] = [];
  readonly esquemaGenero: Color = { name: 'genero', selectable: true, group: ScaleType.Ordinal, domain: Object.values(COLOR_GENERO) };
  readonly esquemaVinculo: Color = { name: 'vinculo', selectable: true, group: ScaleType.Ordinal, domain: [COLOR_GENERO['Hombres']] };

  estado: EstadoVistaReporte = 'cargando';
  perfil = '';
  opciones: OpcionesReporteDTO | null = null;
  meses: { valor: string; etiqueta: string }[] = [];
  reporte: ReporteMensualDTO | null = null;
  /** Los filtros con los que se pidió el reporte que se ve (el formulario puede ir por delante). */
  aplicados: FiltrosReporte = filtrosVacios('');
  medida: Medida = 'atenciones';
  verTabla = false;
  exportando = false;
  /** "Más filtros" (género, facultad y vínculo) empieza cerrado. */
  masFiltrosAbierto = false;
  /** Ayuda "?" de los encabezados de la tabla: cuál está abierta y dónde se dibuja (relativo a la sección de la tabla). */
  ayudaAbierta: 'inscritos' | 'atenciones' | null = null;
  posicionAyuda = { top: 0, left: 0 };
  readonly textosAyuda = {
    inscritos: 'Personas matriculadas en algún momento del mes, sin lista de espera. Quien está en dos cursos cuenta dos veces.',
    atenciones: 'Cada vez que una persona asistió a una clase: una atención por persona y clase.',
  };

  datosCurso: { name: string; series: { name: string; value: number }[] }[] = [];
  datosGenero: { name: string; value: number }[] = [];
  datosVinculo: { name: string; value: number }[] = [];
  alturaGraficaCursos = 280;

  readonly formulario: FormGroup;
  private suscripcion?: Subscription;
  private iniciado = false;

  constructor(
    fb: FormBuilder,
    private servicio: ReporteMensualService,
    private perfilService: PerfilService,
    private notificaciones: NotificacionService,
    private router: Router,
    private auth: AuthService,
  ) {
    this.formulario = fb.group({
      mes: [''], disciplina: [''], modalidad: [''], publico: [''], vinculos: [[] as string[]],
      agruparFuncionarios: [false], genero: [''], facultad: [''],
    });
  }

  ngOnInit(): void {
    // Se espera a conocer el perfil: solo el Coordinador pide el reporte (a los demás roles el backend les respondería 403).
    this.suscripcion = this.perfilService.perfil$.subscribe(perfil => {
      this.perfil = perfil;
      if (perfil === 'Coordinador' && !this.iniciado) {
        this.iniciado = true;
        this.cargarOpciones();
      } else if (perfil && perfil !== 'Coordinador') {
        this.estado = 'sinPermiso';
      }
    });
  }

  ngOnDestroy(): void {
    this.suscripcion?.unsubscribe();
  }

  get esCoordinador(): boolean {
    return this.perfil === 'Coordinador';
  }

  get hayFiltrosAplicados(): boolean {
    return hayFiltros(this.aplicados);
  }

  get filtrosAplicadosTexto(): { nombre: string; valor: string }[] {
    return filtrosEnTexto(this.aplicados);
  }

  get facultadSeleccionada(): boolean {
    return !!this.formulario.value.facultad;
  }

  /** Filtros de "Más filtros" con valor en el formulario: se muestran como contador en el botón. */
  get masFiltrosActivos(): number {
    return filtrosAvanzadosActivos(this.filtrosDelFormulario());
  }

  /** Hay algo que limpiar: filtros aplicados o escritos en el formulario (sin contar el mes). */
  get hayQueLimpiar(): boolean {
    return this.hayFiltrosAplicados || hayFiltros(this.filtrosDelFormulario());
  }

  alternarMasFiltros(): void {
    this.masFiltrosAbierto = !this.masFiltrosAbierto;
  }

  abrirAyuda(clave: 'inscritos' | 'atenciones', boton: HTMLElement, seccion: HTMLElement): void {
    const b = boton.getBoundingClientRect();
    const s = seccion.getBoundingClientRect();
    const ancho = Math.min(280, s.width);
    this.posicionAyuda = { top: b.bottom - s.top + 6, left: Math.max(0, Math.min(b.left - s.left, s.width - ancho)) };
    this.ayudaAbierta = clave;
  }

  /** Escape cierra la ayuda desde cualquier parte (la ayuda no debe tapar la tabla sin poder descartarse). */
  @HostListener('document:keydown.escape')
  cerrarAyuda(): void {
    this.ayudaAbierta = null;
  }

  cargarOpciones(): void {
    this.estado = 'cargando';
    this.servicio.getOpciones().subscribe({
      next: opciones => {
        this.opciones = opciones;
        this.meses = mesesDisponibles(opciones.primerMes);
        this.formulario.patchValue({ mes: mesInicial(opciones.primerMes) });
        this.aplicar();
      },
      error: err => this.fallo(err),
    });
  }

  aplicar(): void {
    const f = this.filtrosDelFormulario();
    if (!f.mes) return;
    this.aplicados = f;
    this.estado = 'cargando';
    this.servicio.getMensual(f).subscribe({
      next: reporte => {
        this.reporte = reporte;
        this.estado = estadoDelReporte(reporte, f);
        this.actualizarGraficas();
      },
      error: err => this.fallo(err),
    });
  }

  limpiar(): void {
    const mes = this.formulario.value.mes;
    this.formulario.reset({ ...filtrosVacios(mes), vinculos: [] });
    this.aplicar();
  }

  reintentar(): void {
    if (this.opciones) {
      this.aplicar();
    } else {
      this.cargarOpciones();
    }
  }

  alternarVinculo(vinculo: string, marcado: boolean): void {
    const actuales: string[] = this.formulario.value.vinculos ?? [];
    const nuevos = marcado ? [...actuales.filter(v => v !== vinculo), vinculo] : actuales.filter(v => v !== vinculo);
    this.formulario.patchValue({ vinculos: this.vinculos.filter(v => nuevos.includes(v)) });
  }

  vinculoMarcado(vinculo: string): boolean {
    return (this.formulario.value.vinculos ?? []).includes(vinculo);
  }

  cambiarMedida(medida: Medida): void {
    this.medida = medida;
    this.actualizarGraficas();
  }

  alternarTabla(): void {
    this.verTabla = !this.verTabla;
  }

  irAInicio(evento: Event): void {
    evento.preventDefault();
    void this.router.navigate(['/home']);
  }

  // ── Presentación ──

  readonly numero = formatoNumero;
  readonly nombrePublico = nombrePublico;
  readonly dirigidoA = etiquetaDirigidoA;
  readonly resumen = resumenGrafica;

  porcentaje(parte: number, total: number): string {
    return formatoPorcentaje(parte, total);
  }

  get textoMedida(): string {
    return this.medida === 'atenciones' ? 'atenciones' : 'inscritos';
  }

  get hayCalidad(): boolean {
    const c = this.reporte?.calidad;
    return !!c && (c.clasesSinConfirmar > 0 || c.atencionesSinInscripcion > 0);
  }

  /** Exporta el informe institucional con lo que se ve: mismos filtros, cifras y medida (atenciones o inscritos). */
  async exportarPDF(): Promise<void> {
    if (!this.reporte || this.estado !== 'listo' || this.exportando) return;
    this.exportando = true;
    try {
      const { mes } = this.aplicados;
      const claims = this.auth.getProfile() as { name?: string } | null;
      const contenido = contenidoExportable(this.reporte, this.aplicados,
        { generado: fechaDeGeneracion(), usuario: claims?.name ?? '', medida: this.medida });
      const { default: jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');
      const logo = await cargarImagenPng(CONFIG_INSTITUCIONAL.logoRuta);
      const doc = construirPdf(jsPDF, autoTable, contenido, CONFIG_INSTITUCIONAL, logo);
      doc.save(`reporte-mensual-${mes}.pdf`);
    } catch {
      this.notificaciones.error('No se pudo exportar el PDF', 'Intente de nuevo.');
    } finally {
      this.exportando = false;
    }
  }

  // ── Internos ──

  private filtrosDelFormulario(): FiltrosReporte {
    const v = this.formulario.value;
    return {
      mes: v.mes ?? '', disciplina: v.disciplina ?? '', modalidad: v.modalidad ?? '', publico: v.publico ?? '',
      vinculos: [...(v.vinculos ?? [])], agruparFuncionarios: !!v.agruparFuncionarios, genero: v.genero ?? '', facultad: v.facultad ?? '',
    };
  }

  /** Los datos de las gráficas se calculan una vez por reporte o medida: ngx-charts vuelve a dibujar si recibe un arreglo nuevo. */
  private actualizarGraficas(): void {
    if (!this.reporte) return;
    this.datosCurso = datosBarrasPorCurso(this.reporte, this.medida);
    this.datosGenero = datosDonaGenero(this.reporte, this.medida);
    this.datosVinculo = datosBarrasPorVinculo(this.reporte, this.medida);
    this.coloresVinculo = this.datosVinculo.map(v => ({ name: v.name, value: colorDeVinculo(v.name) }));
    this.alturaGraficaCursos = Math.max(280, this.datosCurso.length * 72 + 110);
  }

  readonly colorVinculo = colorDeVinculo;
  readonly colorGenero = (nombre: string): string => COLOR_GENERO[nombre];

  /** Total de la medida elegida (atenciones o inscritos): base de los porcentajes. */
  get totalMedida(): number {
    const t = this.reporte?.totales;
    return (this.medida === 'atenciones' ? t?.atencionesTotal : t?.inscritosTotal) ?? 0;
  }

  private fallo(err: { status?: number }): void {
    this.estado = err?.status === 403 ? 'sinPermiso' : 'error';
  }
}
