import { bigint, boolean, integer, jsonb, numeric, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Query mappings for the existing SQL-owned app schema. Drizzle must not
// generate or apply migrations for these tables.
export const appSchema = pgSchema("app");

export const units = appSchema.table("units", {
  code: text("code").primaryKey(),
  dimension: text("dimension").notNull(),
  toBaseFactor: numeric("to_base_factor", { precision: 18, scale: 8 }).notNull(),
});

export const commodityCategories = appSchema.table("commodity_categories", {
  id: uuid("id").primaryKey(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  active: boolean("active").notNull(),
});

export const commodities = appSchema.table("commodities", {
  id: uuid("id").primaryKey(),
  categoryId: uuid("category_id").notNull(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  specificationSchema: jsonb("specification_schema").notNull(),
  active: boolean("active").notNull(),
});

export const vehicleCategories = appSchema.table("vehicle_categories", {
  id: uuid("id").primaryKey(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  active: boolean("active").notNull(),
});

export const vehicleModels = appSchema.table("vehicle_models", {
  id: uuid("id").primaryKey(),
  categoryId: uuid("category_id").notNull(),
  manufacturer: text("manufacturer").notNull(),
  modelName: text("model_name").notNull(),
  catalogRow: integer("catalog_row"),
  bodyLabel: text("body_label"),
  indicativePayloadText: text("indicative_payload_text"),
  weightClassText: text("weight_class_text"),
  typicalUse: text("typical_use"),
  bodyTypeOptions: text("body_type_options").array().notNull(),
  fuelOptions: text("fuel_options").array().notNull(),
  payloadKg: numeric("payload_kg", { precision: 14, scale: 3 }),
  volumeM3: numeric("volume_m3", { precision: 14, scale: 4 }),
  source: text("source").notNull(),
  active: boolean("active").notNull(),
});

export const packagingTypes = appSchema.table("packaging_types", {
  id: uuid("id").primaryKey(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  weightKg: numeric("weight_kg", { precision: 14, scale: 3 }),
  volumeM3: numeric("volume_m3", { precision: 14, scale: 4 }),
  source: text("source").notNull(),
  active: boolean("active").notNull(),
});

export const productLots = appSchema.table("product_lots", {
  id: uuid("id").primaryKey(),
  publicRef: text("public_ref").notNull(),
  sellerBusinessId: uuid("seller_business_id").notNull(),
  commodityId: uuid("commodity_id"),
  categoryId: uuid("category_id"),
  subcategoryName: text("subcategory_name"),
  customCategoryName: text("custom_category_name"),
  customCommodityName: text("custom_commodity_name"),
  title: text("title").notNull(),
  description: text("description"),
  unitCode: text("unit_code").notNull(),
  askingPriceMinor: bigint("asking_price_minor", { mode: "bigint" }).notNull(),
  availableQty: numeric("available_qty", { precision: 18, scale: 4 }).notNull(),
  minimumOrderQty: numeric("minimum_order_qty", { precision: 18, scale: 4 }).notNull(),
  supplyMode: text("supply_mode").notNull(),
  leadTimeDays: integer("lead_time_days"),
  originLocation: jsonb("origin_location"),
  status: text("status").notNull(),
  version: integer("version").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});
