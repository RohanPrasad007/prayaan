import { Router } from "express";
import { z } from "zod";
import { pool, transaction } from "../db.js";
import { ApiError, type AuthedRequest, asyncRoute, parse, requireBusiness } from "../http.js";
import { renderInvoiceDraftPdf } from "../invoice-pdf.js";

const router = Router();
const uuid = z.uuid();
const minor = (value: unknown) => BigInt(String(value));
const escapeHtml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g,
  (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

router.post("/orders/:orderId/invoice-drafts", asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const orderId = parse(uuid, request.params.orderId);
  const input = parse(z.object({ sellerBusinessId: uuid, kind: z.enum(["PROFORMA", "COMMERCIAL"]),
    sellerGstin: z.string().regex(/^[0-9A-Z]{15}$/).optional(),
    buyerGstin: z.string().regex(/^[0-9A-Z]{15}$/).optional(),
    originStateCode: z.string().regex(/^\d{2}$/),
    placeOfSupplyStateCode: z.string().regex(/^\d{2}$/),
    lines: z.array(z.object({ orderItemId: uuid, hsnCode: z.string().regex(/^\d{4,8}$/),
      gstRateBp: z.number().int().min(0).max(10_000) })).min(1).max(100),
  }), request.body);
  await requireBusiness(actor, input.sellerBusinessId, "SELLER");
  const draft = await transaction(async (client) => {
    await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))",
      [`invoice-draft:${orderId}:${input.sellerBusinessId}:${input.kind}`]);
    const order = await client.query("select id,public_ref,status,buyer_business_id from app.orders where id=$1", [orderId]);
    if (!order.rows[0] || order.rows[0].status === "CANCELLED") throw new ApiError(404, "NOT_FOUND", "Order not found");
    const items = await client.query(
      `select id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor
       from app.order_items where order_id=$1 and seller_business_id=$2 order by id`,
      [orderId, input.sellerBusinessId],
    );
    if (!items.rows.length) throw new ApiError(404, "NOT_FOUND", "Seller has no items on this order");
    const supplied = new Map(input.lines.map((line) => [line.orderItemId, line]));
    if (supplied.size !== items.rows.length || input.lines.length !== items.rows.length
      || items.rows.some((item) => !supplied.has(item.id))) {
      throw new ApiError(400, "INVOICE_LINES_MISMATCH", "Provide HSN and draft tax rate for each seller order item");
    }
    const seller = await client.query("select name from app.businesses where id=$1", [input.sellerBusinessId]);
    const buyer = await client.query("select name from app.businesses where id=$1", [order.rows[0].buyer_business_id]);
    const interstate = input.originStateCode !== input.placeOfSupplyStateCode;
    let goods = 0n;
    let tax = 0n;
    const lines = items.rows.map((item) => {
      const declared = supplied.get(item.id)!;
      const amount = minor(item.line_total_minor);
      const estimatedTax = (amount * BigInt(declared.gstRateBp) + 5_000n) / 10_000n;
      goods += amount;
      tax += estimatedTax;
      const cgst = interstate ? 0n : estimatedTax / 2n;
      const sgst = interstate ? 0n : estimatedTax - cgst;
      return { orderItemId: item.id, title: item.title_snapshot, unitCode: item.unit_code,
        quantity: String(item.quantity), unitPriceMinor: String(item.unit_price_minor),
        goodsMinor: amount.toString(), hsnCode: declared.hsnCode,
        gstRateBp: declared.gstRateBp, estimatedTaxMinor: estimatedTax.toString(),
        estimatedCgstMinor: cgst.toString(), estimatedSgstMinor: sgst.toString(),
        estimatedIgstMinor: (interstate ? estimatedTax : 0n).toString() };
    });
    const versionResult = await client.query(
      `select coalesce(max(version),0)::int+1 as next from app.order_invoice_drafts
       where order_id=$1 and seller_business_id=$2 and kind=$3`,
      [orderId, input.sellerBusinessId, input.kind],
    );
    const version = versionResult.rows[0].next as number;
    const snapshot = { documentStatus: "UNVERIFIED_DRAFT", kind: input.kind,
      orderId, orderRef: order.rows[0].public_ref, orderStatus: order.rows[0].status,
      sellerBusinessId: input.sellerBusinessId, sellerName: seller.rows[0]?.name,
      buyerBusinessId: order.rows[0].buyer_business_id, buyerName: buyer.rows[0]?.name,
      sellerGstin: input.sellerGstin ?? null, buyerGstin: input.buyerGstin ?? null,
      originStateCode: input.originStateCode,
      placeOfSupplyStateCode: input.placeOfSupplyStateCode,
      illustrativeTaxType: interstate ? "IGST" : "CGST_SGST",
      goodsSubtotalMinor: goods.toString(), illustrativeTaxMinor: tax.toString(),
      illustrativeTotalMinor: (goods + tax).toString(), lines,
      notice: "Draft only. Seller-supplied HSN, state and tax rates are not verified. Not an issued GST tax invoice or payment demand." };
    const result = await client.query(
      `insert into app.order_invoice_drafts
         (order_id,seller_business_id,kind,version,snapshot,created_by)
       values ($1,$2,$3,$4,$5,$6) returning *`,
      [orderId, input.sellerBusinessId, input.kind, version, JSON.stringify(snapshot), actor.userId],
    );
    return result.rows[0];
  });
  response.status(201).json({ data: draft });
}));

router.get("/orders/:orderId/invoice-drafts", asyncRoute(async (request, response) => {
  const orderId = parse(uuid, request.params.orderId);
  const result = await pool.query(
    `select * from app.order_invoice_drafts where order_id=$1
     order by created_at desc,id desc limit 100`, [orderId],
  );
  response.json({ data: result.rows });
}));

router.get("/orders/:orderId/invoice-drafts/:draftId", asyncRoute(async (request, response) => {
  const orderId = parse(uuid, request.params.orderId);
  const draftId = parse(uuid, request.params.draftId);
  const result = await pool.query("select * from app.order_invoice_drafts where id=$1 and order_id=$2", [draftId, orderId]);
  if (!result.rows[0]) throw new ApiError(404, "NOT_FOUND", "Draft invoice not found");
  response.json({ data: result.rows[0] });
}));

router.get("/orders/:orderId/invoice-drafts/:draftId/html", asyncRoute(async (request, response) => {
  const orderId = parse(uuid, request.params.orderId);
  const draftId = parse(uuid, request.params.draftId);
  const result = await pool.query("select * from app.order_invoice_drafts where id=$1 and order_id=$2", [draftId, orderId]);
  if (!result.rows[0]) throw new ApiError(404, "NOT_FOUND", "Draft invoice not found");
  const draft = result.rows[0];
  const snapshot = draft.snapshot as Record<string, unknown>;
  const lines = snapshot.lines as Record<string, unknown>[];
  const rows = lines.map((line) => `<tr><td>${escapeHtml(line.title)}</td><td>${escapeHtml(line.hsnCode)}</td><td>${escapeHtml(line.quantity)} ${escapeHtml(line.unitCode)}</td><td>${escapeHtml(line.goodsMinor)}</td><td>${escapeHtml(line.estimatedTaxMinor)}</td></tr>`).join("");
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'");
  response.setHeader("Cache-Control", "private, no-store");
  response.send(`<!doctype html><html><head><meta charset="utf-8"><title>Draft ${escapeHtml(snapshot.kind)}</title><style>body{font:15px Arial,sans-serif;max-width:900px;margin:40px auto;color:#222}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:8px;text-align:left}.banner{padding:12px;background:#fff1cc}</style></head><body><h1>${escapeHtml(snapshot.kind)} draft</h1><p class="banner">${escapeHtml(snapshot.notice)}</p><p>Order ${escapeHtml(snapshot.orderRef)} · Version ${escapeHtml(draft.version)}</p><p>Seller: ${escapeHtml(snapshot.sellerName)} · Buyer: ${escapeHtml(snapshot.buyerName)}</p><table><thead><tr><th>Item</th><th>HSN</th><th>Quantity</th><th>Goods (paise)</th><th>Illustrative tax (paise)</th></tr></thead><tbody>${rows}</tbody></table><p>Goods: ${escapeHtml(snapshot.goodsSubtotalMinor)} paise · Illustrative tax: ${escapeHtml(snapshot.illustrativeTaxMinor)} paise · Illustrative total: ${escapeHtml(snapshot.illustrativeTotalMinor)} paise</p></body></html>`);
}));

router.get("/orders/:orderId/invoice-drafts/:draftId/pdf", asyncRoute(async (request, response) => {
  const orderId = parse(uuid, request.params.orderId);
  const draftId = parse(uuid, request.params.draftId);
  const result = await pool.query("select * from app.order_invoice_drafts where id=$1 and order_id=$2", [draftId, orderId]);
  const draft = result.rows[0];
  if (!draft) throw new ApiError(404, "NOT_FOUND", "Draft invoice not found");
  const bytes = await renderInvoiceDraftPdf(draft.snapshot as Record<string, unknown>, Number(draft.version));
  response.setHeader("Content-Type", "application/pdf");
  response.setHeader("Content-Disposition", `attachment; filename="vt-draft-${draftId}.pdf"`);
  response.setHeader("Cache-Control", "private, no-store");
  response.send(Buffer.from(bytes));
}));

export default router;
