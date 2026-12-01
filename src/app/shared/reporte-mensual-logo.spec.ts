import { CONFIG_INSTITUCIONAL } from './reporte-institucional.config';
import { cargarImagenPng } from './reporte-mensual-logo';

describe('Carga del logo del reporte mensual', () => {
  /** PNG gris de prueba (no es el logo de la Universidad). */
  const png = (ancho: number, alto: number): Uint8Array => {
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const trazo = lienzo.getContext('2d')!;
    trazo.fillStyle = '#9a9a9a';
    trazo.fillRect(0, 0, ancho, alto);
    return Uint8Array.from(atob(lienzo.toDataURL('image/png').split(',')[1]), c => c.charCodeAt(0));
  };
  const responder = (cuerpo: BodyInit, status = 200): jasmine.Spy =>
    spyOn(window, 'fetch').and.resolveTo(new Response(cuerpo, { status }));

  it('la ruta configurada apunta a un PNG dentro de assets', () => {
    expect(CONFIG_INSTITUCIONAL.logoRuta).toMatch(/^assets\/.+\.png$/);
  });

  it('con un PNG válido devuelve la imagen y su proporción real', async () => {
    const espia = responder(png(400, 100));
    const logo = await cargarImagenPng('assets/imagesSystem/logo-reporte.png');
    expect(espia.calls.mostRecent().args[0]).toBe('assets/imagesSystem/logo-reporte.png');
    expect(logo?.proporcion).toBe(4);
    expect(logo?.dataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it('sin ruta no pide nada', async () => {
    const espia = spyOn(window, 'fetch');
    expect(await cargarImagenPng(null)).toBeNull();
    expect(espia).not.toHaveBeenCalled();
  });

  it('si el archivo no existe (404) devuelve null', async () => {
    responder('no existe', 404);
    expect(await cargarImagenPng('assets/x.png')).toBeNull();
  });

  it('si el servidor responde 200 con una página en vez del archivo devuelve null', async () => {
    responder('<!doctype html><html></html>');
    expect(await cargarImagenPng('assets/x.png')).toBeNull();
  });

  it('si el PNG está dañado devuelve null', async () => {
    responder(png(400, 100).slice(0, 20));
    expect(await cargarImagenPng('assets/x.png')).toBeNull();
  });

  it('si la red falla devuelve null sin lanzar', async () => {
    spyOn(window, 'fetch').and.rejectWith(new TypeError('sin red'));
    expect(await cargarImagenPng('assets/x.png')).toBeNull();
  });
});
