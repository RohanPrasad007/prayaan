export function documentBlockerMessage(code: string, fallback: string) {
  return (
    (
      {
        EWAY_UNDECIDED:
          'Seller must record whether an e-way bill is required. Refresh evidence after they update it.',
        EWAY_REQUIRED:
          'Current party-issued e-way evidence needs independent manual review. Ask your fleet operator to coordinate with the issuing party.',
        EWAY_VEHICLE_MISMATCH:
          'The bill does not match the assigned vehicle. The issuing party must supply updated evidence.',
        MANUAL_DOCUMENT_REVIEW_REQUIRED:
          'Current driver or vehicle documents need independent manual review. Contact your fleet operator.',
      } as Record<string, string>
    )[code] || fallback
  );
}
