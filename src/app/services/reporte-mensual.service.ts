import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ConsultaListado, ListadoInscritosDTO } from '../Models/DTOs/listado-inscritos-dto';
import { TendenciaDTO } from '../Models/DTOs/tendencia-dto';
import { ResumenDeporteInstructorDTO } from '../Models/DTOs/resumen-deporte-instructor-dto';
import { ConsultaOpciones, FiltrosReporte, OpcionesReporteDTO, ReporteMensualDTO } from '../Models/DTOs/reporte-mensual-dto';

/** Reporte mensual de estadísticas (solo Coordinador: el backend responde 403 a cualquier otro rol). */
@Injectable({ providedIn: 'root' })
export class ReporteMensualService {
  private readonly apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getMensual(filtros: FiltrosReporte): Observable<ReporteMensualDTO> {
    let params = this.parametrosBase(filtros);
    filtros.vinculos.forEach(v => (params = params.append('vinculo', v)));
    if (filtros.agruparFuncionarios) params = params.set('agruparFuncionarios', true);
    return this.http.get<ReporteMensualDTO>(`${this.apiUrl}/reportes/mensual`, { params });
  }

  /** Resumen por deporte e instructor con los mismos filtros del reporte (el endpoint no acepta vínculo ni agruparFuncionarios). */
  getResumenDeporteInstructor(filtros: FiltrosReporte): Observable<ResumenDeporteInstructorDTO> {
    return this.http.get<ResumenDeporteInstructorDTO>(`${this.apiUrl}/reportes/mensual/resumen-deporte-instructor`, { params: this.parametrosBase(filtros) });
  }

  /** Serie de los últimos `meses` (2 a 12) hasta el mes de los filtros, con los mismos filtros del reporte; el endpoint no usa vínculo ni agruparFuncionarios. */
  getTendencia(filtros: FiltrosReporte, meses: number): Observable<TendenciaDTO> {
    return this.http.get<TendenciaDTO>(`${this.apiUrl}/reportes/mensual/tendencia`, { params: this.parametrosBase(filtros).set('meses', meses) });
  }

  private parametrosBase(filtros: FiltrosReporte): HttpParams {
    const [anio, mes] = filtros.mes.split('-').map(Number);
    let params = new HttpParams().set('anio', anio).set('mes', mes);
    if (filtros.disciplina) params = params.set('disciplina', filtros.disciplina);
    if (filtros.modalidad) params = params.set('modalidad', filtros.modalidad);
    if (filtros.publico) params = params.set('publico', filtros.publico);
    if (filtros.genero) params = params.set('genero', filtros.genero);
    if (filtros.facultad) params = params.set('facultad', filtros.facultad);
    // categoria y curso siempre van juntos: el backend responde 422 si llega uno solo y el nombre se repite entre categorías.
    if (filtros.curso) params = params.set('categoria', filtros.curso.categoria).set('curso', filtros.curso.curso);
    if (filtros.programa) params = params.set('programa', filtros.programa);
    return params;
  }

  /** Los parámetros solo acotan la lista de cursos (mes por defecto: el actual); el resto de la respuesta no cambia. */
  getOpciones(consulta: ConsultaOpciones = {}): Observable<OpcionesReporteDTO> {
    let params = new HttpParams();
    if (consulta.anio) params = params.set('anio', consulta.anio);
    if (consulta.mes) params = params.set('mes', consulta.mes);
    if (consulta.disciplina) params = params.set('disciplina', consulta.disciplina);
    if (consulta.categoria) params = params.set('categoria', consulta.categoria);
    return this.http.get<OpcionesReporteDTO>(`${this.apiUrl}/reportes/mensual/opciones`, { params });
  }

  /** Listado de inscritos de un curso (o de uno de sus grupos) en el mes aplicado: categoria+curso y grpAnio+grpIterable siempre en pareja. */
  getInscritosCurso(consulta: ConsultaListado): Observable<ListadoInscritosDTO> {
    let params = new HttpParams().set('categoria', consulta.categoria).set('curso', consulta.curso)
      .set('anio', consulta.anio).set('mes', consulta.mes);
    if (consulta.grupo) params = params.set('grpAnio', consulta.grupo.grpAnio).set('grpIterable', consulta.grupo.grpIterable);
    return this.http.get<ListadoInscritosDTO>(`${this.apiUrl}/reportes/mensual/cursos/inscritos`, { params });
  }
}
