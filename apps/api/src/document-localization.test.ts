import { expect, it } from 'vitest';
import {
  PDFDocument,
  PDFName,
  PDFString,
  PDFHexString,
  PDFRawStream,
  PDFArray,
  decodePDFRawStream,
} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {
  createDocumentTranslator,
  documentResources,
  translateDocumentNotice,
} from './document-copy.js';
import { createPdfTextWriter, pdfFontBytes } from './pdf-text.js';
import { renderInvoiceDraftPdf } from './invoice-pdf.js';
import { renderDeliveryProofPdf } from './delivery-proof-pdf.js';

it('requires declared document placeholders and keeps inserted records unchanged', () => {
  const t = createDocumentTranslator('kn');
  const original = 'Original <Gate> [ಅಂಗಡಿ] — रमेश';
  expect(t('bookedPickup', { address: original })).toContain(original);
  expect(t('bookedPickup', { address: original })).not.toContain(
    'Booked pickup',
  );
  expect(translateDocumentNotice(original, 'hi')).toBe(original);
  expect(
    translateDocumentNotice(
      'Simulation only. Invalid for transport inspection.',
      'kn',
    ),
  ).not.toContain('Simulation only');
  if (false) {
    // @ts-expect-error document interpolation must supply the booked address
    t('bookedPickup');
    // @ts-expect-error unknown document labels cannot fall back silently
    t('notRegistered');
  }
  const tokens = (value: string) =>
    [...value.matchAll(/\{\{\w+\}\}/g)].map((match) => match[0]).sort();
  for (const language of ['hi', 'kn'] as const) {
    expect(Object.keys(documentResources[language]).sort()).toEqual(
      Object.keys(documentResources.en).sort(),
    );
    for (const key of Object.keys(
      documentResources.en,
    ) as (keyof typeof documentResources.en)[]) {
      expect(tokens(documentResources[language][key])).toEqual(
        tokens(documentResources.en[key]),
      );
      expect(documentResources[language][key].trim()).not.toBe('');
    }
  }
});

it('bundles real glyph coverage for all Hindi and Kannada document labels, and refuses silent replacement', async () => {
  const fonts = await Promise.all(
    ['NotoSans.ttf', 'NotoSansKannada.ttf'].map(async (name) =>
      fontkit.create(
        await pdfFontBytes(name as 'NotoSans.ttf' | 'NotoSansKannada.ttf'),
      ),
    ),
  );
  for (const language of ['en', 'hi', 'kn'] as const)
    for (const text of Object.values(documentResources[language]))
      for (const character of text)
        expect(
          fonts.some(
            (font) =>
              /[\u200C\u200D]/u.test(character) ||
              font.hasGlyphForCodePoint(character.codePointAt(0)!),
          ),
        ).toBe(true);
  const writer = await createPdfTextWriter(await PDFDocument.create(), {
    kannada: true,
  });
  writer.line('Original <Gate> ಅಂಗಡಿ रमेश 001234 ₹42');
  expect(() => writer.line('\u{10FFFF}')).toThrow(
    expect.objectContaining({ code: 'DOCUMENT_FONT_UNSUPPORTED' }),
  );
});

it('renders both document types in every requested locale without mutating original snapshots', async () => {
  const snapshot = Object.freeze({
    kind: 'PROFORMA',
    consignmentRef: 'CON-Original',
    orderRef: 'ORD-Original',
    tripRef: 'TRIP-Original',
    buyerConfirmedAt: '2026-12-14T00:00:00Z',
    handoffVerifiedAt: '2026-12-14T00:00:00Z',
    deliveryEvidenceId: 'original-evidence',
    unloadedWeightKg: '42.125',
    unloadedPackageCount: 4,
    sellerName: 'रमेश कृषि',
    buyerName: 'ಕನ್ನಡ ಅಂಗಡಿ',
    goodsSubtotalMinor: '42125',
    illustrativeTaxMinor: '0',
    illustrativeTotalMinor: '42125',
    notice: 'Original human statement',
    lines: [],
  });
  const before = JSON.stringify(snapshot);
  for (const language of ['en', 'hi', 'kn'] as const) {
    for (const renderer of [renderInvoiceDraftPdf, renderDeliveryProofPdf]) {
      const bytes = await renderer(snapshot, 2, language);
      const pdf = await PDFDocument.load(bytes);
      expect(pdf.getPageCount()).toBeGreaterThan(0);
      const lang = pdf.catalog.lookup(PDFName.of('Lang'));
      expect(
        lang instanceof PDFString || lang instanceof PDFHexString
          ? lang.decodeText()
          : undefined,
      ).toBe(`${language}-IN`);
    }
  }
  expect(JSON.stringify(snapshot)).toBe(before);
});

it('positions shaped Hindi marks using the real font offsets instead of a single unpositioned text run', async () => {
  const source = 'हिंदी',
    size = 10;
  const font = fontkit.create(await pdfFontBytes('NotoSans.ttf'));
  const shaped = font.layout(source);
  expect(shaped.glyphs.length).toBeGreaterThan(1);
  const document = await PDFDocument.create();
  const writer = await createPdfTextWriter(document, { kannada: false });
  writer.line(source);
  const loaded = await PDFDocument.load(await document.save());
  const contents = loaded.getPages()[0]!.node.Contents()!;
  const stream =
    contents instanceof PDFArray ? contents.lookup(0, PDFRawStream) : contents;
  if (!(stream instanceof PDFRawStream))
    throw new Error('Expected saved PDF content stream');
  const operators = new TextDecoder().decode(
    decodePDFRawStream(stream).decode(),
  );
  const matrices = [...operators.matchAll(/1 0 0 1 ([\d.-]+) ([\d.-]+) Tm/g)];
  expect(matrices).toHaveLength(shaped.glyphs.length);
  let x = 40,
    y = 790;
  for (const [index, position] of shaped.positions.entries()) {
    const scale = size / font.unitsPerEm;
    expect(Number(matrices[index]![1])).toBeCloseTo(
      x + position.xOffset * scale,
      4,
    );
    expect(Number(matrices[index]![2])).toBeCloseTo(
      y + position.yOffset * scale,
      4,
    );
    x += position.xAdvance * scale;
    y += position.yAdvance * scale;
  }
});
