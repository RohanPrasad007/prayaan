import { readFile } from 'node:fs/promises';
import 'regenerator-runtime/runtime.js';
import {
  PDFDocument,
  rgb,
  PDFHexString,
  beginText,
  endText,
  setFontAndSize,
  setTextMatrix,
  showText,
  pushGraphicsState,
  popGraphicsState,
  setFillingColor,
  type PDFName,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { ApiError } from './errors.js';

const fontNames = ['NotoSans.ttf', 'NotoSansKannada.ttf'] as const;
const bytes = new Map<string, Promise<Uint8Array>>();
export function pdfFontBytes(name: (typeof fontNames)[number]) {
  let pending = bytes.get(name);
  if (!pending) {
    pending = readFile(
      new URL(`./assets/fonts/${name}`, import.meta.url),
    ).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error;
      return readFile(new URL(`../assets/fonts/${name}`, import.meta.url));
    });
    bytes.set(name, pending);
    void pending.catch(() => bytes.delete(name));
  }
  return pending;
}
export const hasKannadaText = (value: unknown) =>
  /[\u0C80-\u0CFF]/u.test(
    typeof value === 'string' ? value : JSON.stringify(value),
  );
const printable = (value: unknown) =>
  String(value ?? '')
    .normalize('NFC')
    .replace(/[\x00-\x1F\x7F]/g, ' ');

/** Font selection is per grapheme; adjacent runs retain shaping and original text. */
export async function createPdfTextWriter(
  document: PDFDocument,
  options: {
    kannada: boolean;
    x?: number;
    y?: number;
    width?: number;
    bottom?: number;
    header?: string;
    lineHeight?: number;
    headingHeight?: number;
    headingSize?: number;
  },
) {
  document.registerFontkit(fontkit);
  const names = options.kannada ? fontNames : [fontNames[0]];
  const fonts = await Promise.all(
    names.map(async (name) => {
      const source = await pdfFontBytes(name);
      // Embed whole fonts: the existing variable font subsetter loses glyphs.
      return {
        font: await document.embedFont(source),
        coverage: fontkit.create(source),
      };
    }),
  );
  type Run = {
    font: PDFFont;
    coverage: (typeof fonts)[number]['coverage'];
    text: string;
  };
  const shapedRuns = new Map<
    PDFFont,
    Map<string, ReturnType<(typeof fonts)[number]['coverage']['layout']>>
  >();
  const pageFonts = new Map<PDFPage, Map<PDFFont, PDFName>>();
  function shape(run: Run) {
    let cache = shapedRuns.get(run.font);
    if (!cache) {
      cache = new Map();
      shapedRuns.set(run.font, cache);
    }
    let shaped = cache.get(run.text);
    if (!shaped) {
      shaped = run.coverage.layout(run.text);
      if (cache.size < 2048) cache.set(run.text, shaped);
    }
    return shaped;
  }
  const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const words = new Intl.Segmenter(undefined, { granularity: 'word' });
  const selection = new Map<string, (typeof fonts)[number]>();
  const x = options.x ?? 40,
    width = options.width ?? 515,
    startY = options.y ?? 790;
  let page: PDFPage = document.addPage([595, 842]),
    y = startY;
  function runs(value: string): Run[] {
    const result: Run[] = [];
    for (const { segment } of graphemes.segment(value)) {
      const selected =
        selection.get(segment) ??
        fonts.find((entry) =>
          [...segment].every(
            (character) =>
              /[\u200C\u200D]/u.test(character) ||
              entry.coverage.hasGlyphForCodePoint(character.codePointAt(0)!),
          ),
        );
      if (!selected)
        throw new ApiError(
          422,
          'DOCUMENT_FONT_UNSUPPORTED',
          'This record contains characters that cannot be rendered in the bundled document fonts.',
        );
      selection.set(segment, selected);
      const font = selected.font;
      const text = segment;
      const previous = result[result.length - 1];
      if (previous?.font === font) previous.text += text;
      else result.push({ font, coverage: selected.coverage, text });
    }
    return result;
  }
  const widths = new Map<string, number>();
  const measure = (value: string, size: number) => {
    const key = `${size}:${value}`;
    const cached = widths.get(key);
    if (cached !== undefined) return cached;
    const width = runs(value).reduce(
      (sum, run) =>
        sum +
        (shape(run).positions.reduce(
          (advance, position) => advance + position.xAdvance,
          0,
        ) *
          size) /
          run.coverage.unitsPerEm,
      0,
    );
    if (widths.size < 2048) widths.set(key, width);
    return width;
  };
  function draw(value: string, atY: number, size: number) {
    let atX = x;
    for (const run of runs(value || ' ')) {
      // pdf-lib's drawText encodes shaped glyph IDs but ignores their GPOS
      // offsets/advances. Indic marks therefore need positioned glyph drawing.
      let keys = pageFonts.get(page);
      if (!keys) {
        keys = new Map();
        pageFonts.set(page, keys);
      }
      let key = keys.get(run.font);
      if (!key) {
        key = page.node.newFontDictionary(run.font.name, run.font.ref);
        keys.set(run.font, key);
      }
      const shaped = shape(run),
        scale = size / run.coverage.unitsPerEm;
      let penX = atX,
        penY = atY;
      page.pushOperators(
        pushGraphicsState(),
        setFillingColor(rgb(0.12, 0.12, 0.12)),
        beginText(),
        setFontAndSize(key, size),
      );
      shaped.glyphs.forEach((glyph, index) => {
        const position = shaped.positions[index]!;
        page.pushOperators(
          setTextMatrix(
            1,
            0,
            0,
            1,
            penX + position.xOffset * scale,
            penY + position.yOffset * scale,
          ),
          showText(PDFHexString.of(glyph.id.toString(16).padStart(4, '0'))),
        );
        penX += position.xAdvance * scale;
        penY += position.yAdvance * scale;
      });
      page.pushOperators(endText(), popGraphicsState());
      atX = penX;
    }
  }
  function row(value: string, size: number, strong: boolean) {
    if (y < (options.bottom ?? 55)) {
      page = document.addPage([595, 842]);
      y = startY;
      if (options.header) draw(options.header, 815, 10);
    }
    draw(value, y, size);
    y -= strong ? (options.headingHeight ?? 28) : (options.lineHeight ?? 19);
  }
  return {
    line(value: unknown, strong = false) {
      const size = strong ? (options.headingSize ?? 14) : 10;
      let text = '';
      // Shape complete words instead of reshaping every growing prefix. Long
      // identifiers still wrap at complete graphemes, preserving source text.
      for (const { segment } of words.segment(printable(value))) {
        if (text && measure(text + segment, size) > width) {
          row(text, size, strong);
          text = '';
        }
        if (measure(segment, size) <= width) text += segment;
        else
          for (const cluster of graphemes.segment(segment)) {
            if (text && measure(text + cluster.segment, size) > width) {
              row(text, size, strong);
              text = '';
            }
            text += cluster.segment;
          }
      }
      row(text, size, strong);
    },
    space(amount: number) {
      y -= amount;
    },
  };
}
