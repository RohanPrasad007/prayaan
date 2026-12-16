import { config } from './config.js';
import { PDFDocument } from 'pdf-lib';
import { createPdfTextWriter, hasKannadaText } from './pdf-text.js';
import { createDocumentTranslator } from './document-copy.js';
import {
  requestPresentationLanguage,
  resolvePresentationLanguage,
  presentationLocales,
} from './presentation-language.js';

export async function renderDeliveryProofPdf(
  snapshot: Record<string, unknown>,
  version: number,
  language: unknown = requestPresentationLanguage.getStore(),
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.setLanguage(
    presentationLocales[resolvePresentationLanguage(language)],
  );
  const t = createDocumentTranslator(language);
  const writer = await createPdfTextWriter(document, {
    kannada:
      resolvePresentationLanguage(language) === 'kn' ||
      hasKannadaText(snapshot),
  });
  const line = writer.line;
  line(t('proofTitle', { brand: config.APP_NAME, version }), true);
  line(t('applicationRecord'));
  writer.space(14);
  line(t('consignment', { ref: snapshot.consignmentRef }));
  line(t('order', { ref: snapshot.orderRef }));
  line(t('trip', { ref: snapshot.tripRef }));
  line(t('buyerConfirmed', { value: snapshot.buyerConfirmedAt }));
  line(t('handoffVerified', { value: snapshot.handoffVerifiedAt }));
  line(t('deliveryEvidence', { value: snapshot.deliveryEvidenceId }));
  line(t('unloadedWeight', { value: snapshot.unloadedWeightKg }));
  line(t('unloadedPackages', { value: snapshot.unloadedPackageCount }));
  writer.space(14);
  line(t('recordedQuantities'), true);
  for (const item of Array.isArray(snapshot.lines) ? snapshot.lines : []) {
    const row = item as Record<string, unknown>;
    line(`${row.title}: ${row.quantity} ${row.unit}`);
  }
  if (Array.isArray(snapshot.drops)) {
    writer.space(14);
    line(t('gateReceipts'), true);
    for (const drop of snapshot.drops as Record<string, unknown>[]) {
      const address = drop.address as Record<string, unknown> | undefined;
      line(
        t('drop', {
          number: Number(drop.sequence) + 1,
          address: address?.address ?? address?.city ?? '',
        }),
      );
      line(
        t('actualUnload', {
          weight: drop.actual_weight_kg,
          packages: drop.actual_package_count,
        }),
      );
      line(t('receiverReceipt', { id: drop.receipt_id, at: drop.consumed_at }));
      line(
        t('unloadingEvidence', {
          unloading: drop.unloading_evidence_id,
          delivery: drop.delivery_evidence_id,
        }),
      );
      for (const item of Array.isArray(drop.items) ? drop.items : [])
        line(
          t('lineQuantity', { id: item.orderItemId, quantity: item.quantity }),
        );
    }
    if (snapshot.accountedShortage) {
      const loss = snapshot.accountedShortage as Record<string, unknown>;
      line(
        t('shortage', { weight: loss.weightKg, packages: loss.packageCount }),
      );
      line(t('reasonRecorded', { reason: loss.reason, at: loss.accountedAt }));
    }
  }
  writer.space(14);
  line(
    snapshot.notice ===
      `${config.APP_NAME} record of verified handoff and buyer confirmation; not a government-issued document.`
      ? t('proofSnapshotNotice', { brand: config.APP_NAME })
      : snapshot.notice,
  );
  return document.save();
}

export async function renderPacketCoverPdf(
  lines: string[],
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.setLanguage(
    presentationLocales[
      resolvePresentationLanguage(requestPresentationLanguage.getStore())
    ],
  );
  const writer = await createPdfTextWriter(document, {
    kannada: hasKannadaText(lines),
  });
  for (const line of lines) writer.line(line);
  return document.save();
}
