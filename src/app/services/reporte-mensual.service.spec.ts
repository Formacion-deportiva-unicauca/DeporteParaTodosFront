import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ReporteMensualService } from './reporte-mensual.service';
import { filtrosVacios } from '../shared/reporte-mensual.util';
import { environment } from '../../environments/environment';

describe('ReporteMensualService', () => {
  let servicio: ReporteMensualService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    servicio = TestBed.inject(ReporteMensualService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('pide GET /reportes/mensual con año y mes, y sin parámetros de filtros vacíos', () => {
    servicio.getMensual(filtrosVacios('2026-10')).subscribe();
    const req = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('anio')).toBe('2026');
    expect(req.request.params.get('mes')).toBe('10');
    expect(req.request.params.keys().sort()).toEqual(['anio', 'mes']);
    req.flush({});
  });

  it('manda cada filtro con su nombre; el vínculo se repite y el agrupar solo cuando está marcado', () => {
    servicio.getMensual({ mes: '2026-03', disciplina: 'Voleibol', modalidad: 'Semillero', publico: 'MIXTO', vinculos: ['Docente', 'Contratista'],
      agruparFuncionarios: true, genero: 'F', facultad: 'Ingeniería Civil', curso: null, programa: '' }).subscribe();
    const req = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual`);
    const p = req.request.params;
    expect(p.get('anio')).toBe('2026');
    expect(p.get('mes')).toBe('3');
    expect(p.get('disciplina')).toBe('Voleibol');
    expect(p.get('modalidad')).toBe('Semillero');
    expect(p.get('publico')).toBe('MIXTO');
    expect(p.getAll('vinculo')).toEqual(['Docente', 'Contratista']);
    expect(p.get('genero')).toBe('F');
    expect(p.get('facultad')).toBe('Ingeniería Civil');
    expect(p.get('agruparFuncionarios')).toBe('true');
    req.flush({});
  });

  it('curso: manda categoria y curso siempre juntos; sin curso no manda ninguno', () => {
    servicio.getMensual({ mes: '2026-03', disciplina: '', modalidad: '', publico: '', vinculos: [], agruparFuncionarios: false, genero: '', facultad: '',
      curso: { categoria: 'Recreativo', curso: 'Natación' }, programa: '' }).subscribe();
    const con = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual`);
    expect(con.request.params.get('categoria')).toBe('Recreativo');
    expect(con.request.params.get('curso')).toBe('Natación');
    expect(con.request.params.has('modalidad')).toBeFalse();
    con.flush({});

    servicio.getMensual({ mes: '2026-03', disciplina: '', modalidad: 'Recreativo', publico: '', vinculos: [], agruparFuncionarios: false, genero: '', facultad: '',
      curso: null, programa: '' }).subscribe();
    const sin = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual`);
    expect(sin.request.params.has('categoria')).toBeFalse();
    expect(sin.request.params.has('curso')).toBeFalse();
    sin.flush({});
  });

  it('programa: se manda con su nombre solo cuando hay uno', () => {
    servicio.getMensual({ mes: '2026-03', disciplina: '', modalidad: '', publico: '', vinculos: [], agruparFuncionarios: false, genero: '',
      facultad: 'Salud', curso: null, programa: 'Programa ficticio' }).subscribe();
    const req = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual`);
    expect(req.request.params.get('programa')).toBe('Programa ficticio');
    req.flush({});
  });

  it('las opciones aceptan anio, mes, disciplina y categoria para acotar los cursos, y omiten los vacíos', () => {
    servicio.getOpciones({ anio: 2026, mes: 11, disciplina: 'Natación', categoria: '' }).subscribe();
    const req = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual/opciones`);
    expect(req.request.params.get('anio')).toBe('2026');
    expect(req.request.params.get('mes')).toBe('11');
    expect(req.request.params.get('disciplina')).toBe('Natación');
    expect(req.request.params.has('categoria')).toBeFalse();
    req.flush({});
  });

  it('listado de inscritos: manda categoria+curso del mes aplicado y, sin grupo, ni grpAnio ni grpIterable', () => {
    servicio.getInscritosCurso({ categoria: 'Recreativo', curso: 'Baloncesto masculino', anio: 2026, mes: 11 }).subscribe();
    const req = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual/cursos/inscritos`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['anio', 'categoria', 'curso', 'mes']);
    expect(req.request.params.get('categoria')).toBe('Recreativo');
    expect(req.request.params.get('curso')).toBe('Baloncesto masculino');
    req.flush({});
  });

  it('listado de inscritos: grpAnio y grpIterable van siempre juntos', () => {
    servicio.getInscritosCurso({ categoria: 'A', curso: 'B', anio: 2026, mes: 3, grupo: { grpAnio: 2026, grpIterable: 2 } }).subscribe();
    const req = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual/cursos/inscritos`);
    expect(req.request.params.get('grpAnio')).toBe('2026');
    expect(req.request.params.get('grpIterable')).toBe('2');
    req.flush({});
    servicio.getInscritosCurso({ categoria: 'A', curso: 'B', anio: 2026, mes: 3, grupo: null }).subscribe();
    const sin = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual/cursos/inscritos`);
    expect(sin.request.params.has('grpAnio')).toBeFalse();
    expect(sin.request.params.has('grpIterable')).toBeFalse();
    sin.flush({});
  });

  it('resumen por deporte e instructor: mismos filtros del reporte, sin vinculo ni agruparFuncionarios', () => {
    servicio.getResumenDeporteInstructor({ mes: '2026-11', disciplina: 'Baloncesto', modalidad: 'Recreativo', publico: 'MIXTO', vinculos: ['Docente'],
      agruparFuncionarios: true, genero: 'F', facultad: 'Salud', curso: { categoria: 'Recreativo', curso: 'Baloncesto masculino' }, programa: 'Programa ficticio A' }).subscribe();
    const req = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual/resumen-deporte-instructor`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['anio', 'categoria', 'curso', 'disciplina', 'facultad', 'genero', 'mes', 'modalidad', 'programa', 'publico']);
    expect(req.request.params.get('anio')).toBe('2026');
    expect(req.request.params.get('mes')).toBe('11');
    expect(req.request.params.get('categoria')).toBe('Recreativo');
    expect(req.request.params.get('curso')).toBe('Baloncesto masculino');
    req.flush({});
  });

  it('tendencia: mismos filtros del reporte más meses, sin vínculo ni agruparFuncionarios', () => {
    servicio.getTendencia({ mes: '2026-11', disciplina: 'Baloncesto', modalidad: 'Recreativo', publico: 'MIXTO', vinculos: ['Docente'],
      agruparFuncionarios: true, genero: 'F', facultad: 'Salud', curso: { categoria: 'Recreativo', curso: 'Baloncesto masculino' }, programa: 'Programa ficticio A' }, 12).subscribe();
    const req = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual/tendencia`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['anio', 'categoria', 'curso', 'disciplina', 'facultad', 'genero', 'mes', 'meses', 'modalidad', 'programa', 'publico']);
    expect(req.request.params.get('anio')).toBe('2026');
    expect(req.request.params.get('mes')).toBe('11');
    expect(req.request.params.get('meses')).toBe('12');
    expect(req.request.params.get('categoria')).toBe('Recreativo');
    expect(req.request.params.get('curso')).toBe('Baloncesto masculino');
    req.flush({ meses: [] });
  });

  it('tendencia: sin filtros solo manda anio, mes y meses', () => {
    servicio.getTendencia(filtrosVacios('2026-10'), 6).subscribe(t => expect(t.meses).toEqual([]));
    const req = http.expectOne(r => r.url === `${environment.apiUrl}/reportes/mensual/tendencia`);
    expect(req.request.params.keys().sort()).toEqual(['anio', 'mes', 'meses']);
    expect(req.request.params.get('meses')).toBe('6');
    req.flush({ meses: [] });
  });

  it('pide las opciones de los filtros', () => {
    servicio.getOpciones().subscribe(o => expect(o.primerMes).toBe('2026-10'));
    const req = http.expectOne(`${environment.apiUrl}/reportes/mensual/opciones`);
    expect(req.request.method).toBe('GET');
    req.flush({ primerMes: '2026-10', ultimoMes: '2026-11', disciplinas: [], modalidades: [], publicos: [], vinculos: [], facultades: [] });
  });
});
