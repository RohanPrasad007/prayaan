import type { ChecklistItem } from '@/src/models/trip';

export const DEFAULT_PRELOAD_CHECKLIST_ITEMS: Omit<
  ChecklistItem,
  'isCompleted' | 'completedAt' | 'notes'
>[] = [
  {
    id: 'chk-bay-clean',
    code: 'CHK-BAY-CLEAN',
    title: 'Cargo Bed Cleanliness & Debris Check',
    description:
      'Inspect trailer bed. Confirm surface is swept, dry, and free of oil, chemical residue, or sharp protrusions.',
    category: 'vehicle_safety',
    isRequired: true,
  },
  {
    id: 'chk-weather-seal',
    code: 'CHK-WEATHER-SEAL',
    title: 'Tarpaulin & Weatherproofing Seal',
    description:
      'Verify heavy-duty all-weather tarpaulin cover is intact, properly tensioned with cords, and free of tears.',
    category: 'cargo_securing',
    isRequired: true,
  },
  {
    id: 'chk-lashing-chains',
    code: 'CHK-LASHING-CHAINS',
    title: 'Lashing Straps & Tension Chains',
    description:
      'Check minimum 4 heavy-duty ratchet tie-downs or certified high-tension chains are serviceable in cab/chassis.',
    category: 'cargo_securing',
    isRequired: true,
  },
  {
    id: 'chk-weighbridge-tare',
    code: 'CHK-WEIGHBRIDGE-TARE',
    title: 'Weighbridge Tare Scale Readiness',
    description:
      'Confirm unladen vehicle tare weight recorded at checkpost scale before entering active loading bay.',
    category: 'statutory_weighbridge',
    isRequired: true,
  },
  {
    id: 'chk-hazard-latch',
    code: 'CHK-HAZARD-LATCH',
    title: 'Container Gate Latches & Mechanical Pins',
    description:
      'Check rear cargo doors, side drop-gates, and locking cotter pins are mechanically sound.',
    category: 'vehicle_safety',
    isRequired: false,
  },
];

export const DEFAULT_DELIVERY_CHECKLIST_ITEMS: Omit<
  ChecklistItem,
  'isCompleted' | 'completedAt' | 'notes'
>[] = [
  {
    id: 'chk-del-seal',
    code: 'CHK-DEL-SEAL',
    title: 'Container & Security Seal Integrity',
    description:
      'Verify tamper-evident bolt seal or padlock is intact before trailer doors are unlatched.',
    category: 'vehicle_safety',
    isRequired: true,
  },
  {
    id: 'chk-del-damage',
    code: 'CHK-DEL-DAMAGE',
    title: 'Cargo Packaging & Moisture Inspection',
    description:
      'Inspect cartons, coils, or sacks for transit shifting, moisture ingress, or strap abrasion.',
    category: 'cargo_securing',
    isRequired: true,
  },
  {
    id: 'chk-del-docs',
    code: 'CHK-DEL-DOCS',
    title: 'Physical Delivery Challan & LR Verification',
    description:
      'Present consignee copy of Lorry Receipt (LR) and delivery invoice to the dock receiving incharge.',
    category: 'cargo_securing',
    isRequired: true,
  },
  {
    id: 'chk-del-unload',
    code: 'CHK-DEL-UNLOAD',
    title: 'Complete Bay Offloading & Clearance',
    description:
      'Confirm all freight items are safely offloaded into consignee warehouse and bay is clear.',
    category: 'vehicle_safety',
    isRequired: true,
  },
  {
    id: 'chk-del-scale',
    code: 'CHK-DEL-SCALE',
    title: 'Destination Weighbridge Tare Receipt',
    description:
      'Record empty trailer tare weight at consignee terminal scale (optional if platform scale used).',
    category: 'statutory_weighbridge',
    isRequired: false,
  },
];
