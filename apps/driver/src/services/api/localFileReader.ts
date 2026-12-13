/**
 * Reads a local device image URI (file:// or content://) into a Blob.
 * React Native's fetch() often returns status 0 (ok === false) or rejects for
 * local/content URIs on Android, so we accept status 0 and fall back to XHR.
 */
function readBlobWithXhr(uri: string): Promise<Blob | null> {
  if (typeof XMLHttpRequest === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      if (xhr.status === 200 || xhr.status === 0) {
        resolve(xhr.response as Blob);
      } else {
        reject(new Error(`XHR local file read failed (${xhr.status}).`));
      }
    };
    xhr.onerror = () => reject(new Error('XHR local file read failed.'));
    xhr.responseType = 'blob';
    xhr.open('GET', uri, true);
    xhr.send(null);
  });
}

async function readLocalImageBlob(
  uri: string,
  errorMessage = 'Could not read the selected image.',
): Promise<Blob> {
  if (typeof fetch === 'function') {
    try {
      const response = await fetch(uri);
      if (response.ok || response.status === 0) {
        const blob = await response.blob();
        if (blob && blob.size > 0) {
          return blob;
        }
      }
    } catch {
      // Fall through to XMLHttpRequest for content:// or local URIs where fetch rejects.
    }
  }

  try {
    const xhrBlob = await readBlobWithXhr(uri);
    if (xhrBlob && xhrBlob.size > 0) {
      return xhrBlob;
    }
  } catch {
    // Throw the caller-facing error below.
  }

  throw new Error(errorMessage);
}

function readHeader(blob: Blob): Promise<ArrayBuffer> {
  const header = blob.slice(0, 8);
  if (typeof header.arrayBuffer === 'function') return header.arrayBuffer();

  // React Native Blob provides slice(), with FileReader for reading its bytes.
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) resolve(reader.result);
      else reject(new Error('Image header could not be read.'));
    };
    reader.onerror = () => reject(reader.error);
    reader.onabort = () => reject(new Error('Image read was interrupted.'));
    reader.readAsArrayBuffer(header);
  });
}

const jpegSignature = [0xff, 0xd8, 0xff];
const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export async function readLocalUploadImage(
  uri: string,
  errorMessage = 'Could not read the selected image.',
): Promise<{ blob: Blob; mimeType: 'image/jpeg' | 'image/png' }> {
  const blob = await readLocalImageBlob(uri, errorMessage);
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await readHeader(blob));
  } catch {
    throw new Error(errorMessage);
  }

  if (jpegSignature.every((byte, index) => bytes[index] === byte)) {
    return { blob, mimeType: 'image/jpeg' };
  }
  if (pngSignature.every((byte, index) => bytes[index] === byte)) {
    return { blob, mimeType: 'image/png' };
  }
  throw new Error('Unsupported image format. Choose a JPEG or PNG image.');
}
