import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Color, NgxChartsModule, ScaleType } from '@swimlane/ngx-charts';
import { EMPTY, Subscription, catchError, distinctUntilChanged, filter, map, of, switchMap } from 'rxjs';
import { SidenavComponent } from 'src/app/viewswebsite/pages/sidenav/sidenav.component';
import { EsqueletoComponent } from 'src/app/shared/esqueleto/esqueleto.component';
import { PerfilService } from 'src/app/services/perfil.service';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import { CatalogoService } from 'src/app/services/catalogo.service';
import { NotificacionService } from 'src/app/shared/notificacion/notificacion.service';
import { ConsultaOpciones, CursoOpcionDTO, CursoSeleccionado, FiltrosReporte, OpcionesReporteDTO, ReporteMensualDTO } from 'src/app/Models/DTOs/reporte-mensual-dto';
import {
  AVISO_FACULTAD, DEFINICIONES, EstadoVistaReporte, Medida, datosBarrasPorCurso, datosBarrasPorVinculo, datosDonaGenero,
  estadoDelReporte, etiquetaDirigidoA, fechaDeGeneracion, filtrosAvanzadosActivos, filtrosEnTexto, filtrosVacios, formatoNumero, formatoPorcentaje,
  hayFiltros, mesInicial, mesesDisponibles, resumenGrafica,
} from 'src/app/shared/reporte-mensual.util';
import { cursoEnLista } from 'src/app/shared/reporte-detalle.util';
import { contenidoExportable } from 'src/app/shared/reporte-mensual-exportar.util';
import { construirPdf } from 'src/app/shared/reporte-mensual-pdf';
import { cargarImagenPng } from 'src/app/shared/reporte-mensual-logo';
import { CONFIG_INSTITUCIONAL } from 'src/app/shared/reporte-institucional.config';
import { COLOR_GENERO, colorDeVinculo } from 'src/app/shared/reporte-mensual-colores';
import { AuthService } from 'src/app/services/auth.service';
import { CONFIG_VENTANA_LISTADO, ListadoInscritosComponent } from './listado-inscritos/listado-inscritos.component';
import { DetallePorDeporteComponent } from './detalle-por-deporte/detalle-por-deporte.component';
import { ResumenInstructorComponent } from './resumen-instructor/resumen-instructor.component';
import { SelectorCursoComponent } from './selector-curso/selector-curso.component';

/**
 * Reporte mensual (solo Coordinador). El backend decide: si responde 403 se muestra "sin permiso". Los filtros se aplican con el
 * botón "Aplicar"; mientras tanto la pantalla conserva el reporte anterior. Cada gráfica tiene su tabla equivalente.
 */
@Component({
  selector: 'app-reporte-mensual',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, MatIconModule, NgxChartsModule, SidenavComponent, EsqueletoComponent,
    DetallePorDeporteComponent, ResumenInstructorComponent, SelectorCursoComponent, MatDialogModule],
  templateUrl: './reporte-mensual.component.html',
  styleUrls: ['./reporte-mensual.component.css'],
})
export class ReporteMensualComponent implements OnInit, OnDestroy {
  /** "Inscritos por" de la tabla Detalle por curso: vive aquí porque la tabla se vuelve a dibujar con cada petición. */
  vistaInscritos: 'genero' | 'vinculo' = 'genero';
  /** Se pide con la casilla de la tabla, no con el formulario; "Limpiar filtros" lo apaga. */
  agruparFuncionarios = false;
  /** Pestaña abierta: "general" (Reporte mensual) o "instructores" (Por deporte e instructor); la ruta es /reportes/mensual[/instructores]. */
  pestana: 'general' | 'instructores' = 'general';
  /** El resumen por instructor existe desde la primera vez que se abre su pestaña y se conserva: así no se vuelve a pedir con los mismos filtros. */
  resumenActivado = false;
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
  /** Filtros con los que se pide el resumen por instructor: un objeto nuevo en cada "Aplicar" (no cambia al agrupar funcionarios). */
  filtrosResumen: FiltrosReporte | null = null;
  medida: Medida = 'atenciones';
  verTabla = false;
  exportando = false;
  /** "Más filtros" (género, facultad y vínculo) empieza cerrado. */
  masFiltrosAbierto = false;
  /** Cursos con actividad en el mes, deporte y categoría elegidos en el formulario (alimentan el filtro "Curso"). */
  cursosOpciones: CursoOpcionDTO[] = [];
  /** Programas de la facultad elegida (el filtro "Programa" depende de ella). */
  programas: string[] = [];
  cargandoProgramas = false;
  errorProgramas = false;

  datosCurso: { name: string; series: { name: string; value: number }[] }[] = [];
  datosGenero: { name: string; value: number }[] = [];
  datosVinculo: { name: string; value: number }[] = [];
  alturaGraficaCursos = 280;

  readonly formulario: FormGroup;
  private suscripcion?: Subscription;
  private dependencias = new Subscription();
  private iniciado = false;

  constructor(
    fb: FormBuilder,
    private servicio: ReporteMensualService,
    private perfilService: PerfilService,
    private catalogo: CatalogoService,
    private notificaciones: NotificacionService,
    private router: Router,
    private dialog: MatDialog,
    private auth: AuthService,
  ) {
    this.formulario = fb.group({
      mes: [''], disciplina: [''], modalidad: [''], publico: [''], curso: [null as CursoSeleccionado | null],
      genero: [''], facultad: [''], programa: [{ value: '', disabled: true }],
    });
  }

  ngOnInit(): void {
    this.actualizarPestana();
    this.dependencias.add(this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => this.actualizarPestana()));
    this.vigilarDependencias();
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
    this.dependencias.unsubscribe();
  }

  private actualizarPestana(): void {
    this.pestana = this.router.url.split(/[?#]/)[0].replace(/\/$/, '').endsWith('/instructores') ? 'instructores' : 'general';
    if (this.pestana === 'instructores') this.resumenActivado = true;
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

  get deporteSeleccionado(): string {
    return this.formulario.value.disciplina ?? '';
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

  cargarOpciones(): void {
    this.estado = 'cargando';
    this.servicio.getOpciones().subscribe({
      next: opciones => {
        this.opciones = opciones;
        this.cursosOpciones = opciones.cursos ?? [];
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
    this.filtrosResumen = { ...f, vinculos: [], agruparFuncionarios: false };
    this.pedir(f);
  }

  /** Casilla "Agrupar como Funcionarios": repite la consulta con los filtros YA aplicados (no con cambios sin aplicar del formulario). */
  cambiarAgrupacion(agrupar: boolean): void {
    this.agruparFuncionarios = agrupar;
    this.pedir({ ...this.aplicados, agruparFuncionarios: agrupar });
  }

  cambiarVistaInscritos(vista: 'genero' | 'vinculo'): void {
    this.vistaInscritos = vista;
  }

  private pedir(f: FiltrosReporte): void {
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
    this.agruparFuncionarios = false;
    this.formulario.reset({ ...filtrosVacios(mes) });
    this.aplicar();
  }

  reintentar(): void {
    if (this.opciones) {
      this.aplicar();
    } else {
      this.cargarOpciones();
    }
  }

  cambiarMedida(medida: Medida): void {
    this.medida = medida;
    this.actualizarGraficas();
  }

  alternarTabla(): void {
    this.verTabla = !this.verTabla;
  }

  /** Abre la ventana del curso con el mes del reporte YA aplicado (no el del formulario sin aplicar). El foco vuelve al enlace al cerrarlo. */
  abrirListado(curso: CursoSeleccionado): void {
    const [anio, mes] = this.aplicados.mes.split('-').map(Number);
    this.dialog.open(ListadoInscritosComponent, {
      data: { categoria: curso.categoria, curso: curso.curso, anio, mes, mesClave: this.aplicados.mes },
      ...CONFIG_VENTANA_LISTADO,
    });
  }

  irAInicio(evento: Event): void {
    evento.preventDefault();
    void this.router.navigate(['/home']);
  }

  // ── Presentación ──

  readonly numero = formatoNumero;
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
    const v = this.formulario.getRawValue();
    return {
      mes: v.mes ?? '', disciplina: v.disciplina ?? '', modalidad: v.modalidad ?? '', publico: v.publico ?? '',
      vinculos: [], agruparFuncionarios: this.agruparFuncionarios, genero: v.genero ?? '', facultad: v.facultad ?? '',
      curso: v.curso ?? null, programa: v.programa ?? '',
    };
  }

  /**
   * Dependencias entre filtros: la lista de cursos se vuelve a pedir cuando cambian el mes, el deporte o la categoría (y el curso
   * elegido que ya no esté vuelve a "Todos los cursos"); los programas dependen de la facultad y se reinician al cambiarla.
   */
  private vigilarDependencias(): void {
    this.dependencias.add(this.formulario.valueChanges.pipe(
      map(v => ({ mes: (v.mes ?? '') as string, disciplina: (v.disciplina ?? '') as string, categoria: (v.modalidad ?? '') as string })),
      filter(c => !!c.mes),
      distinctUntilChanged((a, b) => a.mes === b.mes && a.disciplina === b.disciplina && a.categoria === b.categoria),
      switchMap(c => this.servicio.getOpciones(this.consultaDeOpciones(c.mes, c.disciplina, c.categoria)).pipe(catchError(() => EMPTY))),
    ).subscribe(opciones => {
      this.cursosOpciones = opciones.cursos ?? [];
      if (!cursoEnLista(this.formulario.value.curso ?? null, this.cursosOpciones)) {
        this.formulario.patchValue({ curso: null }, { emitEvent: false });
      }
    }));

    const facultad = this.formulario.controls['facultad'];
    this.dependencias.add(facultad.valueChanges.pipe(
      map(f => (f ?? '') as string),
      distinctUntilChanged(),
      switchMap(f => {
        const programa = this.formulario.controls['programa'];
        programa.setValue('', { emitEvent: false });
        this.programas = [];
        this.errorProgramas = false;
        if (!f) {
          programa.disable({ emitEvent: false });
          this.cargandoProgramas = false;
          return of<string[]>([]);
        }
        programa.enable({ emitEvent: false });
        this.cargandoProgramas = true;
        return this.catalogo.getProgramas(f).pipe(catchError(() => {
          this.errorProgramas = true;
          return of<string[]>([]);
        }));
      }),
    ).subscribe(programas => {
      this.programas = programas;
      this.cargandoProgramas = false;
    }));
  }

  private consultaDeOpciones(mes: string, disciplina: string, categoria: string): ConsultaOpciones {
    const [anio, m] = mes.split('-').map(Number);
    return { anio, mes: m, disciplina: disciplina || undefined, categoria: categoria || undefined };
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
    // 422: filtros que el backend no acepta (categoría y curso van en pareja; un mes futuro): se explica y la pantalla sigue usable.
    this.estado = err?.status === 403 ? 'sinPermiso' : err?.status === 422 ? 'filtrosInvalidos' : 'error';
  }
}
