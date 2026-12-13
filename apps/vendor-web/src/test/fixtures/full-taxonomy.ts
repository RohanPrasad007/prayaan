import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
// Reviewed reference data, not invented runtime fixtures or additional seed rows.
export const sourceTaxonomy = readFileSync(
  resolve(process.cwd(), '../../data/reference/vt-catalogue.tsv'),
  'utf8',
)
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [category, subcategory, name] = line.split('\t');
    return { category, subcategory, name };
  });
const goods = sourceTaxonomy.filter(
  (row) => row.category !== 'Business services (non-physical)',
);
const categories = [...new Set(goods.map((row) => row.category))];
export const fullTaxonomy = goods.map((row, index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
  category_id: `00000000-0000-4000-9000-${String(categories.indexOf(row.category) + 1).padStart(12, '0')}`,
  code: `TEST-${index}`,
  category_code: `CAT-${categories.indexOf(row.category)}`,
  category_name: row.category,
  subcategory_name: row.subcategory,
  name: row.name,
  item_kind: 'GOODS' as const,
  specification_schema: { subcategory: row.subcategory, itemKind: 'GOODS' },
}));
