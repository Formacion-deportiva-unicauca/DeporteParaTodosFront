import { PERIODOS_ACADEMICOS, periodoDelReporte, ultimoMesDelPeriodo } from './periodos-academicos';

describe('periodos-academicos', () => {
  it('la constante editable define el periodo I (febrero a julio) y el II (agosto a diciembre)', () => {
    expect(PERIODOS_ACADEMICOS).toEqual([{ numero: 1, mesInicio: 2, mesFin: 7 }, { numero: 2, mesInicio: 8, mesFin: 12 }]);
  });

  it('febrero abre el periodo I: "2026-1", seis meses, "feb – jul 2026"', () => {
    const p = periodoDelReporte(2026, 2);
    expect(p.etiqueta).toBe('2026-1');
    expect(p.meses.map(m => m.mes)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(p.meses.every(m => m.anio === 2026)).toBeTrue();
    expect(p.rango).toBe('feb – jul 2026');
    expect(p.contieneMes).toBeTrue();
  });

  it('julio (con cursos vacacionales) sigue en el periodo I y es su último mes', () => {
    const p = periodoDelReporte(2026, 7);
    expect(p.etiqueta).toBe('2026-1');
    expect(ultimoMesDelPeriodo(p)).toEqual({ anio: 2026, mes: 7 });
    expect(p.meses).toHaveSize(6);
    expect(p.contieneMes).toBeTrue();
  });

  it('agosto abre el periodo II: "2026-2", cinco meses, "ago – dic 2026"', () => {
    const p = periodoDelReporte(2026, 8);
    expect(p.etiqueta).toBe('2026-2');
    expect(p.meses.map(m => m.mes)).toEqual([8, 9, 10, 11, 12]);
    expect(p.rango).toBe('ago – dic 2026');
    expect(p.contieneMes).toBeTrue();
  });

  it('diciembre es el último mes del periodo II', () => {
    const p = periodoDelReporte(2026, 12);
    expect(p.etiqueta).toBe('2026-2');
    expect(ultimoMesDelPeriodo(p)).toEqual({ anio: 2026, mes: 12 });
    expect(p.meses).toHaveSize(5);
  });

  it('enero no tiene oferta: muestra el periodo II del año anterior completo, sin contener el mes', () => {
    const p = periodoDelReporte(2027, 1);
    expect(p.etiqueta).toBe('2026-2');
    expect(p.anio).toBe(2026);
    expect(p.meses.map(m => `${m.anio}-${m.mes}`)).toEqual(['2026-8', '2026-9', '2026-10', '2026-11', '2026-12']);
    expect(p.rango).toBe('ago – dic 2026');
    expect(p.contieneMes).toBeFalse();
  });

  it('cada mes del año cae en un periodo con la cantidad de meses del periodo', () => {
    for (let mes = 1; mes <= 12; mes++) {
      const p = periodoDelReporte(2026, mes);
      expect(p.meses.length).toBe(mes >= 2 && mes <= 7 ? 6 : 5);
      expect(p.contieneMes).toBe(mes !== 1);
    }
  });

  it('soporta otros calendarios: con un periodo de 4 meses y un hueco entre ellos usa el periodo anterior más cercano', () => {
    const original = PERIODOS_ACADEMICOS.splice(0, PERIODOS_ACADEMICOS.length, { numero: 1, mesInicio: 3, mesFin: 6 }, { numero: 2, mesInicio: 9, mesFin: 11 });
    try {
      expect(periodoDelReporte(2026, 4).meses.map(m => m.mes)).toEqual([3, 4, 5, 6]);
      expect(periodoDelReporte(2026, 10).meses).toHaveSize(3);
      const hueco = periodoDelReporte(2026, 7);
      expect(hueco.etiqueta).toBe('2026-1');
      expect(hueco.contieneMes).toBeFalse();
      expect(periodoDelReporte(2026, 12).etiqueta).toBe('2026-2');
      expect(periodoDelReporte(2027, 1).etiqueta).toBe('2026-2');
      expect(periodoDelReporte(2026, 2).etiqueta).toBe('2025-2');
    } finally {
      PERIODOS_ACADEMICOS.splice(0, PERIODOS_ACADEMICOS.length, ...original);
    }
  });
});
