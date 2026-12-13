import { expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { renderInvoiceDraftPdf } from "./invoice-pdf.js";

it("renders a multipage draft with mixed Hindi and English names", async () => {
  const pdf = await renderInvoiceDraftPdf({
    kind: "PROFORMA",
    orderRef: "ORD-2026-001",
    sellerName: "रमेश कृषि व्यापार",
    buyerName: "Aarav Agro Traders",
    lines: Array.from({ length: 55 }, (_, index) => ({
      title: `शुद्ध बासमती चावल – Premium long grain rice ${index}`,
      hsnCode: "1006", quantity: "20.0000", unitCode: "MT",
      goodsMinor: "9000000", estimatedTaxMinor: "450000",
    })),
    goodsSubtotalMinor: "495000000",
    illustrativeTaxMinor: "24750000",
    illustrativeTotalMinor: "519750000",
    notice: "Draft only. विक्रेता द्वारा दी गई जानकारी सत्यापित नहीं है.",
  }, 2);

  expect(pdf.byteLength).toBeGreaterThan(100_000);
  const document = await PDFDocument.load(pdf);
  expect(document.getPageCount()).toBeGreaterThan(1);
  expect(document.getPageCount()).toBeLessThan(10);
});
