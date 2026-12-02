/** Guardar y compartir archivos de copia de seguridad. */
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export interface SaveResult {
  /** Dónde quedó guardado (texto para mostrar), si se pudo guardar en Documentos. */
  savedTo: string | null;
  shared: boolean;
}

/**
 * En Android: guarda el JSON en Documentos (si el sistema lo permite) y abre
 * el menú "Compartir" para enviarlo a Drive, correo, WhatsApp, etc.
 * En navegador: descarga el archivo.
 */
export async function saveAndShareText(fileName: string, text: string): Promise<SaveResult> {
  if (!Capacitor.isNativePlatform()) {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return { savedTo: 'Descargas', shared: false };
  }

  let savedTo: string | null = null;
  try {
    await Filesystem.writeFile({
      path: `Calistenia/${fileName}`,
      data: text,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    savedTo = `Documentos/Calistenia/${fileName}`;
  } catch {
    savedTo = null; // algunas versiones de Android no permiten escribir en Documentos
  }

  const cached = await Filesystem.writeFile({
    path: fileName,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  let shared = false;
  try {
    await Share.share({ title: 'Copia de seguridad — Calistenia', files: [cached.uri], dialogTitle: 'Guardar o enviar copia' });
    shared = true;
  } catch {
    shared = false; // el usuario canceló el menú compartir
  }
  return { savedTo, shared };
}

/** Abre el selector de archivos del sistema y devuelve el texto elegido. */
export function pickTextFile(accept = 'application/json,.json'): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    input.onchange = async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return resolve(null);
      try {
        resolve(await file.text());
      } catch (e) {
        reject(e);
      }
    };
    document.body.appendChild(input);
    input.click();
  });
}
