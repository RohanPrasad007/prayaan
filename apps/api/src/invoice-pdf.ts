import { PDFDocument } from 'pdf-lib';
import { createPdfTextWriter, hasKannadaText } from './pdf-text.js';
import { createDocumentTranslator } from './document-copy.js';
import {
  requestPresentationLanguage,
  resolvePresentationLanguage,
  presentationLocales,
} from './presentation-language.js';
type InvoiceSnapshot = Record<string, unknown>;
function rupees(minor: unknown): string {
  const value = BigInt(String(minor ?? '0'));
  const sign = value < 0n ? '-' : '';
  const absolute = value < 0n ? -value : value;
  return `${sign}₹${absolute / 100n}.${(absolute % 100n).toString().padStart(2, '0')}`;
}

export async function renderInvoiceDraftPdf(
  snapshot: InvoiceSnapshot,
  version: number,
  language: unknown = requestPresentationLanguage.getStore(),
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setLanguage(presentationLocales[resolvePresentationLanguage(language)]);
  const t = createDocumentTranslator(language);
  const writer = await createPdfTextWriter(doc, {
    kannada:
      resolvePresentationLanguage(language) === 'kn' ||
      hasKannadaText(snapshot),
    x: 36,
    y: 785,
    width: 515,
    bottom: 65,
    lineHeight: 17,
    headingHeight: 24,
    headingSize: 12,
    header: t('unverifiedDraft'),
  });
  const line = writer.line;
  line(t('invoiceTitle', { kind: snapshot.kind, version }), true);
  line(t('order', { ref: snapshot.orderRef }));
  line(t('seller', { name: snapshot.sellerName }));
  line(t('buyer', { name: snapshot.buyerName }));
  line(
    t('gstin', {
      seller: snapshot.sellerGstin ?? t('notSupplied'),
      buyer: snapshot.buyerGstin ?? t('notSupplied'),
    }),
  );
  writer.space(10);
  for (const item of Array.isArray(snapshot.lines) ? snapshot.lines : []) {
    const row = item as Record<string, unknown>;
    line(
      `${row.title} | HSN ${row.hsnCode} | ${row.quantity} ${row.unitCode}`,
      true,
    );
    line(
      t('goodsTax', {
        goods: rupees(row.goodsMinor),
        tax: rupees(row.estimatedTaxMinor),
      }),
    );
  }
  writer.space(10);
  line(
    t('goodsSubtotal', { value: rupees(snapshot.goodsSubtotalMinor) }),
    true,
  );
  line(t('illustrativeTax', { value: rupees(snapshot.illustrativeTaxMinor) }));
  line(
    t('illustrativeTotal', { value: rupees(snapshot.illustrativeTotalMinor) }),
    true,
  );
  writer.space(10);
  line(
    snapshot.notice ===
      'Draft only. Seller-supplied HSN, state and tax rates are not verified. Not an issued GST tax invoice or payment demand.'
      ? t('invoiceNotice')
      : snapshot.notice,
  );
  return doc.save();
}
