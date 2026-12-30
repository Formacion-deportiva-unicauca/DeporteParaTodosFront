import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { Subscription, map } from 'rxjs';
import { FiltrosReporte, ReporteMensualDTO } from 'src/app/Models/DTOs/reporte-mensual-dto';
import { ReporteMensualService } from 'src/app/services/reporte-mensual.service';
import {
  COLOR_GENERO_PANTALLA, DatosCursos, DatosDona, EstadoFrecuencia, SeparadorDona, cursoUnico, estadoFrecuenciaInicial, donaGenero, donaVinculo, frecuenciaAsistencia, fraseDeMedida, tituloDeCursos, topCursos,
} from 'src/app/shared/graficas-mes.util';
import {
  COLORES_TENDENCIA, DatosTendencia, EstadoTendencia, MesesTendencia, OPCIONES_MESES, claveTendencia, datosTendencia, estadoTendenciaInicial, fraseDeTendencia, tituloDeTendencia,
} from 'src/app/shared/graficas-tendencia.util';
import { Medida, formatoNumero } from 'src/app/shared/reporte-mensual.util';

let siguienteId = 0;

/** Radio y grosor de las donas, en unidades del viewBox (120 × 120). */
const CENTRO = 60;
const RADIO = 44;
const GROSOR = 22;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO;

type Separador = SeparadorDona;

/**
 * "Gráficas": sección cerrada al entrar. Tarjetas de tendencia por mes, género, vínculo y cursos con más atenciones o inscritos, que cambian
 * a la vez con el selector Atenciones | Inscritos, y su equivalente en tablas. Se dibujan con SVG y CSS: así el total va en el centro
 * de las donas, una barra por curso con grosor fijo, y el texto nunca baja de 12 px. Solo presentación; las cifras vienen del reporte.
 */
@Component({
  selector: 'app-graficas-mes',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './graficas-mes.component.html',
  styleUrls: ['./graficas-mes.component.css'],
})
export class GraficasMesComponent implements OnChanges, OnDestroy {
  @Input() reporte: ReporteMensualDTO | null = null;
  @Input() agruparFuncionarios = false;
  /** Atenciones | Inscritos: lo guarda quien usa el componente (también decide qué cifra va al PDF). */
  @Input() medida: Medida = 'atenciones';
  @Output() medidaChange = new EventEmitter<Medida>();

  readonly prefijo = `graficas-${++siguienteId}`;
  readonly numero = formatoNumero;
  readonly colorHombres = COLOR_GENERO_PANTALLA['Hombres'];
  readonly colorMujeres = COLOR_GENERO_PANTALLA['Mujeres'];
  readonly centro = CENTRO;
  readonly radio = RADIO;
  readonly grosor = GROSOR;
  readonly circunferencia = CIRCUNFERENCIA;

  /** La sección empieza cerrada. Solo en memoria (nada en el navegador); lo guarda quien usa el componente, porque se vuelve a crear con cada consulta. */
  @Input() abierta = false;
  @Output() abiertaChange = new EventEmitter<boolean>();
  @Input() verTabla = false;
  @Output() verTablaChange = new EventEmitter<boolean>();

  /** Filtros aplicados del reporte (sin vínculo ni agrupar, que la tendencia no usa): con ellos y el mes se pide la tendencia. */
  @Input() filtros: FiltrosReporte | null = null;
  /** Estado de la tendencia: lo guarda quien usa el componente (se vuelve a crear con cada consulta) para no repetir el mismo pedido. */
  @Input() tendencia: EstadoTendencia = estadoTendenciaInicial();
  readonly opcionesMeses = OPCIONES_MESES;
  readonly colores = COLORES_TENDENCIA;
  datosTend: DatosTendencia = datosTendencia([], 'atenciones');
  private peticionTendencia?: Subscription;

  /** Solo con un curso en el reporte: cuántas veces asistió cada inscrito. Se guardan cifras, nunca nombres. */
  @Input() frecuencia: EstadoFrecuencia = estadoFrecuenciaInicial();
  cursoDelReporte: { categoria: string; curso: string } | null = null;
  private peticionFrecuencia?: Subscription;

  constructor(private servicio: ReporteMensualService) {}

  genero: DatosDona = { total: 0, rebanadas: [], resumen: '' };
  vinculo: DatosDona = { total: 0, rebanadas: [], resumen: '' };
  cursos: DatosCursos = { barras: [], cursosConDatos: 0, nota: '', resumen: '' };
  separadoresGenero: Separador[] = [];
  separadoresVinculo: Separador[] = [];
  /** Personas con género sin dato: no entran en la dona de género, pero se avisa. */
  sinGenero = 0;

  ngOnChanges(): void {
    this.recalcular();
    this.pedirFrecuenciaSiHaceFalta();
    this.pedirTendenciaSiHaceFalta();
  }

  ngOnDestroy(): void {
    this.peticionFrecuencia?.unsubscribe();
    this.peticionTendencia?.unsubscribe();
    if (this.frecuencia.estado === 'cargando') this.frecuencia.estado = 'inactivo', this.frecuencia.clave = '';
    // Un pedido a medias se pierde con el componente: se deja listo para que el siguiente lo repita.
    if (this.tendencia.estado === 'cargando') {
      this.tendencia.estado = 'inactivo';
      this.tendencia.clave = '';
    }
  }

  get tituloTendencia(): string {
    return tituloDeTendencia(this.medida, this.tendencia.meses);
  }

  get fraseTendencia(): string {
    return fraseDeTendencia(this.medida);
  }

  /** Aviso cuando hay un vínculo elegido en el reporte: la tendencia no lo aplica. */
  get avisoVinculo(): boolean {
    return (this.reporte?.filtros?.vinculos?.length ?? 0) > 0;
  }

  elegirMeses(meses: MesesTendencia): void {
    if (meses === this.tendencia.meses) return;
    this.tendencia.meses = meses;
    this.pedirTendenciaSiHaceFalta();
  }

  /** Se pide solo con la sección abierta, y una sola vez por combinación de filtros, mes y cantidad de meses. */
  private pedirTendenciaSiHaceFalta(): void {
    if (!this.abierta || !this.filtros) return;
    if (claveTendencia(this.filtros, this.tendencia.meses) !== this.tendencia.clave) this.cargarTendencia();
  }

  cargarTendencia(): void {
    const filtros = this.filtros;
    if (!filtros) return;
    const t = this.tendencia;
    this.peticionTendencia?.unsubscribe();
    t.clave = claveTendencia(filtros, t.meses);
    t.estado = 'cargando';
    t.filtrosInvalidos = false;
    this.peticionTendencia = this.servicio.getTendencia(filtros, t.meses).subscribe({
      next: r => {
        t.serie = Array.isArray(r?.meses) ? r.meses : [];
        t.estado = t.serie.length > 0 ? 'listo' : 'error';
        this.recalcularTendencia();
      },
      error: err => {
        t.serie = [];
        t.estado = 'error';
        t.filtrosInvalidos = err?.status === 422;
      },
    });
  }

  private recalcularTendencia(): void {
    this.datosTend = datosTendencia(this.tendencia.serie, this.medida);
  }

  get idSeccion(): string {
    return `${this.prefijo}-contenido`;
  }

  get fraseMedida(): string {
    return fraseDeMedida(this.medida);
  }

  get tituloCursos(): string {
    return tituloDeCursos(this.medida);
  }

  get palabraMedida(): string {
    return this.medida === 'atenciones' ? 'atenciones' : 'inscritos';
  }

  /** Total de la medida elegida: con 0 no se dibuja nada, se dice que no hay datos. */
  get hayDatos(): boolean {
    const t = this.reporte?.totales;
    return ((this.medida === 'atenciones' ? t?.atencionesTotal : t?.inscritosTotal) ?? 0) > 0;
  }

  get apoyoVinculo(): string {
    return this.agruparFuncionarios
      ? 'Estudiantes y funcionarios (docentes, administrativos y contratistas).'
      : 'Estudiantes, docentes, administrativos y contratistas.';
  }

  alternarSeccion(): void {
    this.abierta = !this.abierta;
    this.abiertaChange.emit(this.abierta);
    this.pedirFrecuenciaSiHaceFalta();
    this.pedirTendenciaSiHaceFalta();
  }

  elegirMedida(medida: Medida): void {
    if (medida === this.medida) return;
    this.medida = medida;
    this.medidaChange.emit(medida);
    this.recalcular();
  }

  alternarTabla(): void {
    this.verTabla = !this.verTabla;
    this.verTablaChange.emit(this.verTabla);
  }

  /** Tramo de una rebanada: arco del círculo que le toca, a partir de las 12 en punto. */
  dash(fraccion: number): string {
    return `${fraccion * CIRCUNFERENCIA} ${CIRCUNFERENCIA}`;
  }

  desfase(inicio: number): number {
    return -inicio * CIRCUNFERENCIA;
  }

  /** Aria-label de una gráfica de barras: nombres completos, aunque en pantalla se corten con puntos suspensivos. */
  etiquetaCursos(): string {
    return `Barras de ${this.palabraMedida} por curso, de mayor a menor, divididas en hombres y mujeres. ${this.cursos.resumen}`;
  }

  /** Se pide solo con la sección abierta y un único curso, y no se repite con el mismo curso y mes. */
  private pedirFrecuenciaSiHaceFalta(): void {
    this.cursoDelReporte = cursoUnico(this.reporte);
    if (!this.cursoDelReporte || !this.reporte) {
      this.peticionFrecuencia?.unsubscribe();
      this.cambiarFrecuencia(estadoFrecuenciaInicial());
      return;
    }
    if (!this.abierta) return;
    const clave = `${this.cursoDelReporte.categoria}|${this.cursoDelReporte.curso}|${this.reporte.anio}|${this.reporte.mes}`;
    if (clave !== this.frecuencia.clave) this.cargarFrecuencia();
  }

  cargarFrecuencia(): void {
    const curso = this.cursoDelReporte;
    if (!curso || !this.reporte) return;
    this.peticionFrecuencia?.unsubscribe();
    this.cambiarFrecuencia({ clave: `${curso.categoria}|${curso.curso}|${this.reporte.anio}|${this.reporte.mes}`, estado: 'cargando', dona: null, separadores: [] });
    // Sin grupo: el endpoint devuelve todos los grupos. Del listado solo se conserva el número de atenciones de cada persona.
    this.peticionFrecuencia = this.servicio
      .getInscritosCurso({ categoria: curso.categoria, curso: curso.curso, anio: this.reporte.anio, mes: this.reporte.mes })
      .pipe(map(l => (Array.isArray(l?.personas) ? l.personas.map(p => Number(p.atenciones) || 0) : null)))
      .subscribe({
        next: atenciones => {
          if (!atenciones) { this.fallarFrecuencia(); return; }
          const dona = frecuenciaAsistencia(atenciones);
          this.cambiarFrecuencia({ clave: this.frecuencia.clave, estado: dona.total > 0 ? 'listo' : 'vacio', dona, separadores: this.separadores(dona) });
        },
        error: () => this.fallarFrecuencia(),
      });
  }

  private fallarFrecuencia(): void {
    this.cambiarFrecuencia({ clave: this.frecuencia.clave, estado: 'error', dona: null, separadores: [] });
  }

  /** Se cambia el mismo objeto (lo guarda quien usa el componente), no se reemplaza. */
  private cambiarFrecuencia(nuevo: EstadoFrecuencia): void {
    Object.assign(this.frecuencia, nuevo);
  }

  private recalcular(): void {
    this.recalcularTendencia();
    if (!this.reporte) return;
    this.genero = donaGenero(this.reporte, this.medida);
    this.vinculo = donaVinculo(this.reporte.porVinculo ?? [], this.medida, this.agruparFuncionarios);
    this.cursos = topCursos(this.reporte, this.medida);
    this.separadoresGenero = this.separadores(this.genero);
    this.separadoresVinculo = this.separadores(this.vinculo);
    const t = this.reporte.totales;
    const total = (this.medida === 'atenciones' ? t?.atencionesTotal : t?.inscritosTotal) ?? 0;
    this.sinGenero = Math.max(0, total - this.genero.total);
  }

  /** Líneas blancas de 2 px entre porciones (solo si hay al menos dos con valor). */
  private separadores(d: DatosDona): Separador[] {
    const con = d.rebanadas.filter(r => r.fraccion > 0);
    if (con.length < 2) return [];
    return con.map(r => {
      const angulo = r.inicio * 2 * Math.PI - Math.PI / 2;
      const c = Math.cos(angulo);
      const s = Math.sin(angulo);
      const interior = RADIO - GROSOR / 2 - 1;
      const exterior = RADIO + GROSOR / 2 + 1;
      return { x1: CENTRO + c * interior, y1: CENTRO + s * interior, x2: CENTRO + c * exterior, y2: CENTRO + s * exterior };
    });
  }
}
