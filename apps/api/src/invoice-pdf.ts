import { readFile } from "node:fs/promises";
import "regenerator-runtime/runtime.js";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

type InvoiceSnapshot = Record<string, unknown>;

const fontUrl = new URL("./assets/fonts/NotoSans.ttf", import.meta.url);
const sourceFontUrl = new URL("../assets/fonts/NotoSans.ttf", import.meta.url);

let cachedFontBytes: Promise<Uint8Array> | undefined;

async function loadFontBytes(): Promise<Uint8Array> {
  try {
    return await readFile(fontUrl);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return readFile(sourceFontUrl);
  }
}

function fontBytes(): Promise<Uint8Array> {
  return cachedFontBytes ??= loadFontBytes();
}

function printable(value: unknown): string {
  return String(value ?? "").normalize("NFC").replace(/[\x00-\x1F\x7F]/g, " ");
}

function rupees(minor: unknown): string {
  const value = BigInt(String(minor ?? "0"));
  const sign = value < 0n ? "-" : "";
  const absolute = value < 0n ? -value : value;
  return `${sign}₹${absolute / 100n}.${(absolute % 100n).toString().padStart(2, "0")}`;
}

export async function renderInvoiceDraftPdf(snapshot: InvoiceSnapshot, version: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const bytes = await fontBytes();
  // Fontkit's subset writer drops glyphs for this variable font; embed it whole.
  const font = await doc.embedFont(bytes);
  const coverage = fontkit.create(bytes);
  const pageSize: [number, number] = [595, 842];
  let page = doc.addPage(pageSize);
  let y = 785;
  const startPage = () => {
    page = doc.addPage(pageSize);
    y = 785;
    page.drawText("UNVERIFIED DRAFT", { x: 36, y: 815, size: 10, font, color: rgb(0.65, 0.15, 0.12) });
  };
  page.drawText("UNVERIFIED DRAFT", { x: 36, y: 815, size: 10, font, color: rgb(0.65, 0.15, 0.12) });
  const line = (value: unknown, strong = false) => {
    const content = printable(value);
    const size = strong ? 12 : 10;
    const maxWidth = pageSize[0] - 80;
    let row = "";
    let rowWidth = 0;
    const drawRow = () => {
      if (y < 65) startPage();
      page.drawText(row, { x: 36, y, size, font, color: rgb(0.13, 0.13, 0.13) });
      y -= strong ? 24 : 17;
      row = "";
      rowWidth = 0;
    };
    // Keep grapheme clusters intact while measuring actual font width.
    for (const { segment } of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(content)) {
      const glyph = [...segment].every((character) => coverage.hasGlyphForCodePoint(character.codePointAt(0)!))
        ? segment : "?";
      const glyphWidth = font.widthOfTextAtSize(glyph, size);
      if (row && rowWidth + glyphWidth > maxWidth) drawRow();
      row += glyph;
      rowWidth += glyphWidth;
    }
    drawRow();
  };
  line(`${snapshot.kind} invoice draft (version ${version})`, true);
  line(`Order: ${snapshot.orderRef}`);
  line(`Seller: ${snapshot.sellerName}`);
  line(`Buyer: ${snapshot.buyerName}`);
  line(`Seller GSTIN: ${snapshot.sellerGstin ?? "not supplied"}   Buyer GSTIN: ${snapshot.buyerGstin ?? "not supplied"}`);
  y -= 10;
  for (const item of Array.isArray(snapshot.lines) ? snapshot.lines : []) {
    const row = item as Record<string, unknown>;
    line(`${row.title} | HSN ${row.hsnCode} | ${row.quantity} ${row.unitCode}`, true);
    line(`Goods ${rupees(row.goodsMinor)} | Illustrative tax ${rupees(row.estimatedTaxMinor)}`);
  }
  y -= 10;
  line(`Goods subtotal: ${rupees(snapshot.goodsSubtotalMinor)}`, true);
  line(`Illustrative tax: ${rupees(snapshot.illustrativeTaxMinor)}`);
  line(`Illustrative total: ${rupees(snapshot.illustrativeTotalMinor)}`, true);
  y -= 10;
  line(snapshot.notice);
  return doc.save();
}
