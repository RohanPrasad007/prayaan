import { config } from './config.js';
import { readFile } from 'node:fs/promises';
import 'regenerator-runtime/runtime.js';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

const bundledFont = new URL('./assets/fonts/NotoSans.ttf', import.meta.url);
const sourceFont = new URL('../assets/fonts/NotoSans.ttf', import.meta.url);
let cachedFont: Promise<Uint8Array> | undefined;
function fontBytes(): Promise<Uint8Array> {
  return (cachedFont ??= readFile(bundledFont).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error;
      return readFile(sourceFont);
    },
  ));
}

function printable(value: unknown): string {
  return String(value ?? '')
    .normalize('NFC')
    .replace(/[\x00-\x1F\x7F]/g, ' ');
}

export async function renderDeliveryProofPdf(
  snapshot: Record<string, unknown>,
  version: number,
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const bytes = await fontBytes();
  const font = await document.embedFont(bytes);
  const coverage = fontkit.create(bytes);
  let page = document.addPage([595, 842]);
  let y = 790;
  const line = (value: unknown, heading = false) => {
    const size = heading ? 14 : 10;
    const words = [
      ...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(
        printable(value),
      ),
    ].map(({ segment }) =>
      [...segment].every((character) =>
        coverage.hasGlyphForCodePoint(character.codePointAt(0)!),
      )
        ? segment
        : '?',
    );
    let row = '';
    for (const glyph of words) {
      if (row && font.widthOfTextAtSize(row + glyph, size) > 515) {
        if (y < 55) {
          page = document.addPage([595, 842]);
          y = 790;
        }
        page.drawText(row, {
          x: 40,
          y,
          size,
          font,
          color: rgb(0.12, 0.12, 0.12),
        });
        y -= heading ? 25 : 18;
        row = '';
      }
      row += glyph;
    }
    if (y < 55) {
      page = document.addPage([595, 842]);
      y = 790;
    }
    page.drawText(row, { x: 40, y, size, font, color: rgb(0.12, 0.12, 0.12) });
    y -= heading ? 28 : 19;
  };
  line(`${config.APP_NAME} delivery proof · version ${version}`, true);
  line('Application record — not a government-issued document');
  y -= 14;
  line(`Consignment: ${snapshot.consignmentRef}`);
  line(`Order: ${snapshot.orderRef}`);
  line(`Trip: ${snapshot.tripRef}`);
  line(`Buyer confirmed at: ${snapshot.buyerConfirmedAt}`);
  line(`Handoff verified at: ${snapshot.handoffVerifiedAt}`);
  line(`Delivery evidence: ${snapshot.deliveryEvidenceId}`);
  line(`Unloaded net weight: ${snapshot.unloadedWeightKg} kg`);
  line(`Unloaded packages: ${snapshot.unloadedPackageCount}`);
  y -= 14;
  line('Recorded order-line quantities', true);
  for (const item of Array.isArray(snapshot.lines) ? snapshot.lines : []) {
    const row = item as Record<string, unknown>;
    line(`${row.title}: ${row.quantity} ${row.unit}`);
  }
  if (Array.isArray(snapshot.drops)) {
    y -= 14;
    line('Individual delivery gate receipts', true);
    for (const drop of snapshot.drops as Record<string, unknown>[]) {
      const address = drop.address as Record<string, unknown> | undefined;
      line(
        `Drop ${Number(drop.sequence) + 1}: ${address?.address ?? address?.city ?? ''}`,
      );
      line(
        `Actual unload: ${drop.actual_weight_kg} kg; ${drop.actual_package_count} packages`,
      );
      line(
        `Receiver receipt: ${drop.receipt_id}; verified ${drop.consumed_at}`,
      );
      line(
        `Unloading evidence: ${drop.unloading_evidence_id}; delivery proof: ${drop.delivery_evidence_id}`,
      );
      for (const item of Array.isArray(drop.items) ? drop.items : [])
        line(`Line ${item.orderItemId}: ${item.quantity}`);
    }
    if (snapshot.accountedShortage) {
      const loss = snapshot.accountedShortage as Record<string, unknown>;
      line(
        `Explicit Fleet-accounted shortage (not physically unloaded): ${loss.weightKg} kg; ${loss.packageCount} packages`,
      );
      line(`Reason: ${loss.reason}; recorded ${loss.accountedAt}`);
    }
  }
  y -= 14;
  line(snapshot.notice);
  return document.save();
}

export async function renderPacketCoverPdf(
  lines: string[],
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const bytes = await fontBytes();
  const font = await document.embedFont(bytes);
  const coverage = fontkit.create(bytes);
  let page = document.addPage([595, 842]);
  let y = 790;
  for (const raw of lines) {
    let row = '';
    for (const { segment } of new Intl.Segmenter(undefined, {
      granularity: 'grapheme',
    }).segment(printable(raw))) {
      const glyph = [...segment].every((character) =>
        coverage.hasGlyphForCodePoint(character.codePointAt(0)!),
      )
        ? segment
        : '?';
      if (row && font.widthOfTextAtSize(row + glyph, 10) > 515) {
        if (y < 55) {
          page = document.addPage([595, 842]);
          y = 790;
        }
        page.drawText(row, {
          x: 40,
          y,
          size: 10,
          font,
          color: rgb(0.12, 0.12, 0.12),
        });
        y -= 18;
        row = '';
      }
      row += glyph;
    }
    if (y < 55) {
      page = document.addPage([595, 842]);
      y = 790;
    }
    page.drawText(row || ' ', {
      x: 40,
      y,
      size: 10,
      font,
      color: rgb(0.12, 0.12, 0.12),
    });
    y -= 19;
  }
  return document.save();
}
