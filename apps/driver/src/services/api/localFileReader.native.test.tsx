import { Blob as NodeBlob } from 'node:buffer';
import { readLocalUploadImage } from './localFileReader';

const originalXhr = globalThis.XMLHttpRequest;

const originalFetch = globalThis.fetch;
const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
  globalThis.XMLHttpRequest = undefined as unknown as typeof XMLHttpRequest;
});

afterEach(() => {
  globalThis.XMLHttpRequest = originalXhr;
  globalThis.fetch = originalFetch;
});

it('identifies an extensionless JPEG from bytes without MIME metadata', async () => {
  const blob = new NodeBlob([Uint8Array.of(0xff, 0xd8, 0xff, 0xe0)]);
  fetchMock.mockResolvedValue({
    ok: true,
    blob: async () => blob,
  });
  await expect(readLocalUploadImage('content://provider/42')).resolves.toEqual({
    blob,
    mimeType: 'image/jpeg',
  });
});

it.each(['GIF89a', 'RIFFxxxxWEBP', '\0\0\0\x18ftypheic', 'unknown'])(
  'rejects unsupported contents even if the extension indicates PNG',
  async (data) => {
    fetchMock.mockResolvedValue({
      ok: true,
      blob: async () => new NodeBlob([data]),
    });
    await expect(readLocalUploadImage('file:///photo.png')).rejects.toThrow(
      'Unsupported image format. Choose a JPEG or PNG image.',
    );
  },
);

it('reports an empty file as unreadable', async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    blob: async () => new NodeBlob(),
  });
  await expect(readLocalUploadImage('file:///empty.png')).rejects.toThrow(
    'Could not read the selected image.',
  );
});

it('reports a failed provider read using the caller’s message', async () => {
  fetchMock.mockRejectedValue(new Error('Read failed'));
  await expect(
    readLocalUploadImage('content://provider/42', 'Select the photo again.'),
  ).rejects.toThrow('Select the photo again.');
});

it('uses FileReader for a native Blob without arrayBuffer and reads only the header', async () => {
  const originalFileReader = globalThis.FileReader;
  const header = {};
  const signature = Uint8Array.of(
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
  );
  class NativeFileReader {
    result: ArrayBuffer | null = null;
    onload?: () => void;

    readAsArrayBuffer(blob: unknown) {
      expect(blob).toBe(header);
      this.result = signature.buffer;
      this.onload?.();
    }
  }

  globalThis.FileReader = NativeFileReader as unknown as typeof FileReader;
  try {
    const blob = { size: 2048, slice: jest.fn(() => header) };
    fetchMock.mockResolvedValue({ ok: true, blob: async () => blob });
    await expect(
      readLocalUploadImage('content://provider/png'),
    ).resolves.toEqual({
      blob,
      mimeType: 'image/png',
    });
    expect(blob.slice).toHaveBeenCalledWith(0, 8);
  } finally {
    globalThis.FileReader = originalFileReader;
  }
});
