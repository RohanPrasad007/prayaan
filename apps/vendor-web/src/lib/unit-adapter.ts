/** Keep listing and catalogue quantities in the unit the seller selected. */
export type BackendUnitCode =
  | 'KG'
  | 'TONNE'
  | 'MT'
  | 'QUINTAL'
  | 'LITRE'
  | 'PIECE'
  | 'BAG'
  | 'BOX'
  | 'CARTON';

const unitCodes: Record<string, BackendUnitCode> = {
  KG: 'KG',
  KILOGRAM: 'KG',
  KILOGRAMS: 'KG',
  TONNE: 'TONNE',
  TONNES: 'TONNE',
  MT: 'MT',
  'METRIC TON': 'MT',
  QUINTAL: 'QUINTAL',
  QUINTALS: 'QUINTAL',
  LITRE: 'LITRE',
  LITRES: 'LITRE',
  L: 'LITRE',
  PIECE: 'PIECE',
  PIECES: 'PIECE',
  UNIT: 'PIECE',
  UNITS: 'PIECE',
  BAG: 'BAG',
  BAGS: 'BAG',
  BOX: 'BOX',
  BOXES: 'BOX',
  CARTON: 'CARTON',
  CARTONS: 'CARTON',
};

export function toBackendUnit(uiUnit: string | undefined): BackendUnitCode {
  const code = uiUnit && unitCodes[uiUnit.trim().toUpperCase()];
  if (!code) throw new Error(`Unsupported listing unit: ${uiUnit || 'none'}`);
  return code;
}

export function toUIUnit(backendUnit: string | undefined): string {
  const normalized = backendUnit?.trim().toUpperCase();
  const labels: Partial<Record<BackendUnitCode, string>> = {
    KG: 'KG',
    TONNE: 'Tonne',
    MT: 'MT',
    QUINTAL: 'Quintal',
    LITRE: 'Litre',
    PIECE: 'Piece',
    BAG: 'Bag',
    BOX: 'Box',
    CARTON: 'Carton',
  };
  return labels[normalized as BackendUnitCode] || backendUnit?.trim() || '';
}
