import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { ReporteMensualDTO } from 'src/app/Models/DTOs/reporte-mensual-dto';
import { COLOR_GENERO_PANTALLA, DatosCursos, DatosDona, donaGenero, donaVinculo, fraseDeMedida, tituloDeCursos, topCursos } from 'src/app/shared/graficas-mes.util';
import { Medida, formatoNumero } from 'src/app/shared/reporte-mensual.util';

let siguienteId = 0;

/** Radio y grosor de las donas, en unidades del viewBox (120 × 120). */
const CENTRO = 60;
const RADIO = 44;
const GROSOR = 22;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO;

interface Separador { x1: number; y1: number; x2: number; y2: number }

/**
 * "Gráficas del mes": sección cerrada al entrar. Tres tarjetas (género, vínculo y cursos con más atenciones o inscritos) que cambian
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
export class GraficasMesComponent implements OnChanges {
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

  genero: DatosDona = { total: 0, rebanadas: [], resumen: '' };
  vinculo: DatosDona = { total: 0, rebanadas: [], resumen: '' };
  cursos: DatosCursos = { barras: [], cursosConDatos: 0, nota: '', resumen: '' };
  separadoresGenero: Separador[] = [];
  separadoresVinculo: Separador[] = [];
  /** Personas con género sin dato: no entran en la dona de género, pero se avisa. */
  sinGenero = 0;

  ngOnChanges(): void {
    this.recalcular();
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

  private recalcular(): void {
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
