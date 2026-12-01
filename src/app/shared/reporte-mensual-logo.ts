import { ImagenInstitucional } from './reporte-institucional.config';

const FIRMA_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ESPERA_MAXIMA_MS = 8000;

/**
 * Lee un PNG de src/assets para ponerlo en el PDF. Nunca falla: devuelve null si no hay ruta, el archivo no existe, no es
 * un PNG o está dañado, y el PDF dibuja entonces el espacio reservado.
 */
export async function cargarImagenPng(ruta: string | null): Promise<ImagenInstitucional | null> {
  if (!ruta) return null;
  const corte = new AbortController();
  const temporizador = setTimeout(() => corte.abort(), ESPERA_MAXIMA_MS);
  try {
    const respuesta = await fetch(ruta, { signal: corte.signal });
    if (!respuesta.ok) return null;
    const bytes = await respuesta.arrayBuffer();
    // Un servidor de SPA puede responder 200 con index.html cuando el archivo no existe: se mira el contenido, no el nombre.
    const cabecera = new Uint8Array(bytes.slice(0, FIRMA_PNG.length));
    if (!FIRMA_PNG.every((byte, i) => cabecera[i] === byte)) return null;
    const dataUrl = await comoDataUrl(new Blob([bytes], { type: 'image/png' }));
    // El navegador la decodifica: así se descartan los PNG dañados y se conocen sus medidas reales.
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    return img.naturalWidth && img.naturalHeight ? { dataUrl, proporcion: img.naturalWidth / img.naturalHeight } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(temporizador);
  }
}

function comoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(lector.result as string);
    lector.onerror = () => rechazar(lector.error);
    lector.readAsDataURL(blob);
  });
}
