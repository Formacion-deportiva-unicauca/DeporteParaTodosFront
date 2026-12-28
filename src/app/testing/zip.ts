/** Lector mínimo de .zip para las pruebas (un .xlsx es un zip): devuelve nombre → texto. Solo para pruebas. */
export async function leerZip(buffer: ArrayBuffer): Promise<Record<string, string>> {
  const bytes = new Uint8Array(buffer);
  const vista = new DataView(buffer);
  let fin = bytes.length - 22;
  while (fin >= 0 && vista.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error('No es un zip');
  const total = vista.getUint16(fin + 10, true);
  let pos = vista.getUint32(fin + 16, true);
  const decoder = new TextDecoder();
  const salida: Record<string, string> = {};
  for (let i = 0; i < total; i++) {
    const metodo = vista.getUint16(pos + 10, true);
    const comprimido = vista.getUint32(pos + 20, true);
    const nombreLen = vista.getUint16(pos + 28, true);
    const extraLen = vista.getUint16(pos + 30, true);
    const comentarioLen = vista.getUint16(pos + 32, true);
    const local = vista.getUint32(pos + 42, true);
    const nombre = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nombreLen));
    const inicio = local + 30 + vista.getUint16(local + 26, true) + vista.getUint16(local + 28, true);
    const datos = bytes.subarray(inicio, inicio + comprimido);
    salida[nombre] = metodo === 0 ? decoder.decode(datos) : await inflar(datos);
    pos += 46 + nombreLen + extraLen + comentarioLen;
  }
  return salida;
}

async function inflar(datos: Uint8Array): Promise<string> {
  const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(flujo).text();
}
