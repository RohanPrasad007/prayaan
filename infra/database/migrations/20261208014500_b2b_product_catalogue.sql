-- Imported from docs/references/vendor-web/b2b-product-catalogue-all-categories.xlsx,
-- Category Hierarchy rows 2-1510. Taxonomy only; pack dimensions require seller confirmation.
-- Codes are stable workbook-row identifiers. Service types are explicitly non-shippable.

insert into app.commodity_categories (code,name) values ('B2B_CAT_001','Mobile accessories') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_002','Consumer electronics and home appliances') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_003','Electrical equipment and supplies') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_004','Electronics components') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_005','Household and kitchen products') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_006','Kitchenware and food-service equipment') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_007','Packaging materials and machines') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_008','Furniture and furniture hardware') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_009','Textiles and home furnishings') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_010','Clothing and garments') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_011','Beauty and personal care') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_012','Artificial jewellery and fashion accessories') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_013','FMCG and grocery products') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_014','Agricultural supplies') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_015','Hardware and hand tools') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_016','Industrial machinery and equipment') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_017','Mechanical components and industrial supplies') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_018','Building and construction materials') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_019','Chemicals, dyes and allied products') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_020','Automotive parts and accessories') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_021','Medical, hospital and diagnostic supplies') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_022','Pharmaceuticals and healthcare products') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_023','Laboratory and scientific supplies') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_024','Safety and personal protective equipment') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_025','Stationery and office supplies') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_026','Gifts, crafts and decorative products') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_027','Sports, toys and fitness products') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_028','Bags, luggage and leather goods') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_029','Renewable energy and energy equipment') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_030','IT, networking and security systems') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_031','Paper, printing and publishing supplies') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_032','Plastics, rubber and polymer products') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_033','Metals, alloys and mineral products') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_034','Water, sanitation and environmental equipment') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_035','Pet and animal-care products') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_036','Industrial automation and control') on conflict (code) do nothing;
insert into app.commodity_categories (code,name) values ('B2B_CAT_037','Business services (non-physical)') on conflict (code) do nothing;

insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0001','USB-C chargers','{"subcategory":"Charging products","itemKind":"GOODS","sourceRow":2}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0002','USB-A chargers','{"subcategory":"Charging products","itemKind":"GOODS","sourceRow":3}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0003','Fast chargers','{"subcategory":"Charging products","itemKind":"GOODS","sourceRow":4}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0004','Wireless chargers','{"subcategory":"Charging products","itemKind":"GOODS","sourceRow":5}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0005','Car chargers','{"subcategory":"Charging products","itemKind":"GOODS","sourceRow":6}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0006','USB-C cables','{"subcategory":"Charging products","itemKind":"GOODS","sourceRow":7}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0007','Lightning cables','{"subcategory":"Charging products","itemKind":"GOODS","sourceRow":8}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0008','Micro-USB cables','{"subcategory":"Charging products","itemKind":"GOODS","sourceRow":9}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0009','Multi-connector cables','{"subcategory":"Charging products","itemKind":"GOODS","sourceRow":10}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0010','Silicone cases','{"subcategory":"Phone protection","itemKind":"GOODS","sourceRow":11}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0011','Hard cases','{"subcategory":"Phone protection","itemKind":"GOODS","sourceRow":12}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0012','Transparent cases','{"subcategory":"Phone protection","itemKind":"GOODS","sourceRow":13}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0013','Rugged cases','{"subcategory":"Phone protection","itemKind":"GOODS","sourceRow":14}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0014','Flip covers','{"subcategory":"Phone protection","itemKind":"GOODS","sourceRow":15}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0015','Tempered glass','{"subcategory":"Phone protection","itemKind":"GOODS","sourceRow":16}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0016','Privacy glass','{"subcategory":"Phone protection","itemKind":"GOODS","sourceRow":17}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0017','Camera lens protectors','{"subcategory":"Phone protection","itemKind":"GOODS","sourceRow":18}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0018','Wired earphones','{"subcategory":"Audio products","itemKind":"GOODS","sourceRow":19}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0019','Wireless earbuds','{"subcategory":"Audio products","itemKind":"GOODS","sourceRow":20}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0020','Bluetooth headsets','{"subcategory":"Audio products","itemKind":"GOODS","sourceRow":21}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0021','Headphones','{"subcategory":"Audio products","itemKind":"GOODS","sourceRow":22}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0022','Portable speakers','{"subcategory":"Audio products","itemKind":"GOODS","sourceRow":23}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0023','Microphones','{"subcategory":"Audio products","itemKind":"GOODS","sourceRow":24}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0024','Audio adapters','{"subcategory":"Audio products","itemKind":"GOODS","sourceRow":25}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0025','Power banks','{"subcategory":"Power products","itemKind":"GOODS","sourceRow":26}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0026','Replacement batteries','{"subcategory":"Power products","itemKind":"GOODS","sourceRow":27}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0027','Battery packs','{"subcategory":"Power products","itemKind":"GOODS","sourceRow":28}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0028','Car mounts','{"subcategory":"Mounts and holders","itemKind":"GOODS","sourceRow":29}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0029','Bike mounts','{"subcategory":"Mounts and holders","itemKind":"GOODS","sourceRow":30}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0030','Desk stands','{"subcategory":"Mounts and holders","itemKind":"GOODS","sourceRow":31}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0031','Selfie sticks','{"subcategory":"Mounts and holders","itemKind":"GOODS","sourceRow":32}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0032','Tripods','{"subcategory":"Mounts and holders","itemKind":"GOODS","sourceRow":33}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0033','Replacement displays','{"subcategory":"Repair supplies","itemKind":"GOODS","sourceRow":34}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0034','Touchscreens','{"subcategory":"Repair supplies","itemKind":"GOODS","sourceRow":35}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0035','Charging ports','{"subcategory":"Repair supplies","itemKind":"GOODS","sourceRow":36}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0036','Flex cables','{"subcategory":"Repair supplies","itemKind":"GOODS","sourceRow":37}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0037','Phone repair tool kits','{"subcategory":"Repair supplies","itemKind":"GOODS","sourceRow":38}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0038','Memory cards','{"subcategory":"Other accessories","itemKind":"GOODS","sourceRow":39}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0039','OTG adapters','{"subcategory":"Other accessories","itemKind":"GOODS","sourceRow":40}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0040','USB hubs','{"subcategory":"Other accessories","itemKind":"GOODS","sourceRow":41}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0041','SIM adapters','{"subcategory":"Other accessories","itemKind":"GOODS","sourceRow":42}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0042','Cable organizers','{"subcategory":"Other accessories","itemKind":"GOODS","sourceRow":43}'::jsonb from app.commodity_categories where code='B2B_CAT_001' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0043','Televisions','{"subcategory":"Entertainment","itemKind":"GOODS","sourceRow":44}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0044','Projectors','{"subcategory":"Entertainment","itemKind":"GOODS","sourceRow":45}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0045','Soundbars','{"subcategory":"Entertainment","itemKind":"GOODS","sourceRow":46}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0046','Home theatre systems','{"subcategory":"Entertainment","itemKind":"GOODS","sourceRow":47}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0047','Streaming devices','{"subcategory":"Entertainment","itemKind":"GOODS","sourceRow":48}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0048','Remote controls','{"subcategory":"Entertainment","itemKind":"GOODS","sourceRow":49}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0049','Laptops','{"subcategory":"Computing","itemKind":"GOODS","sourceRow":50}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0050','Desktop computers','{"subcategory":"Computing","itemKind":"GOODS","sourceRow":51}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0051','Monitors','{"subcategory":"Computing","itemKind":"GOODS","sourceRow":52}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0052','Keyboards','{"subcategory":"Computing","itemKind":"GOODS","sourceRow":53}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0053','Mice','{"subcategory":"Computing","itemKind":"GOODS","sourceRow":54}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0054','Webcams','{"subcategory":"Computing","itemKind":"GOODS","sourceRow":55}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0055','Printers','{"subcategory":"Computing","itemKind":"GOODS","sourceRow":56}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0056','Scanners','{"subcategory":"Computing","itemKind":"GOODS","sourceRow":57}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0057','External drives','{"subcategory":"Computing","itemKind":"GOODS","sourceRow":58}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0058','USB hubs','{"subcategory":"Computing","itemKind":"GOODS","sourceRow":59}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0059','Wi-Fi routers','{"subcategory":"Networking","itemKind":"GOODS","sourceRow":60}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0060','Mesh Wi-Fi systems','{"subcategory":"Networking","itemKind":"GOODS","sourceRow":61}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0061','Network switches','{"subcategory":"Networking","itemKind":"GOODS","sourceRow":62}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0062','Modems','{"subcategory":"Networking","itemKind":"GOODS","sourceRow":63}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0063','Access points','{"subcategory":"Networking","itemKind":"GOODS","sourceRow":64}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0064','Electric kettles','{"subcategory":"Small appliances","itemKind":"GOODS","sourceRow":65}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0065','Mixers','{"subcategory":"Small appliances","itemKind":"GOODS","sourceRow":66}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0066','Blenders','{"subcategory":"Small appliances","itemKind":"GOODS","sourceRow":67}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0067','Toasters','{"subcategory":"Small appliances","itemKind":"GOODS","sourceRow":68}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0068','Induction cooktops','{"subcategory":"Small appliances","itemKind":"GOODS","sourceRow":69}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0069','Irons','{"subcategory":"Small appliances","itemKind":"GOODS","sourceRow":70}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0070','Vacuum cleaners','{"subcategory":"Small appliances","itemKind":"GOODS","sourceRow":71}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0071','Air fryers','{"subcategory":"Small appliances","itemKind":"GOODS","sourceRow":72}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0072','Refrigerators','{"subcategory":"Large appliances","itemKind":"GOODS","sourceRow":73}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0073','Washing machines','{"subcategory":"Large appliances","itemKind":"GOODS","sourceRow":74}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0074','Dishwashers','{"subcategory":"Large appliances","itemKind":"GOODS","sourceRow":75}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0075','Air conditioners','{"subcategory":"Large appliances","itemKind":"GOODS","sourceRow":76}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0076','Water heaters','{"subcategory":"Large appliances","itemKind":"GOODS","sourceRow":77}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0077','Air coolers','{"subcategory":"Large appliances","itemKind":"GOODS","sourceRow":78}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0078','UPS systems','{"subcategory":"Power backup","itemKind":"GOODS","sourceRow":79}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0079','Inverters','{"subcategory":"Power backup","itemKind":"GOODS","sourceRow":80}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0080','Batteries','{"subcategory":"Power backup","itemKind":"GOODS","sourceRow":81}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0081','Voltage stabilizers','{"subcategory":"Power backup","itemKind":"GOODS","sourceRow":82}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0082','Smartwatches','{"subcategory":"Smart devices","itemKind":"GOODS","sourceRow":83}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0083','Fitness bands','{"subcategory":"Smart devices","itemKind":"GOODS","sourceRow":84}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0084','Smart bulbs','{"subcategory":"Smart devices","itemKind":"GOODS","sourceRow":85}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0085','Smart plugs','{"subcategory":"Smart devices","itemKind":"GOODS","sourceRow":86}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0086','Smart speakers','{"subcategory":"Smart devices","itemKind":"GOODS","sourceRow":87}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0087','Cameras','{"subcategory":"Photography","itemKind":"GOODS","sourceRow":88}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0088','Camera lenses','{"subcategory":"Photography","itemKind":"GOODS","sourceRow":89}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0089','Lighting kits','{"subcategory":"Photography","itemKind":"GOODS","sourceRow":90}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0090','Camera batteries','{"subcategory":"Photography","itemKind":"GOODS","sourceRow":91}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0091','Memory cards','{"subcategory":"Photography","itemKind":"GOODS","sourceRow":92}'::jsonb from app.commodity_categories where code='B2B_CAT_002' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0092','House wires','{"subcategory":"Wires and cables","itemKind":"GOODS","sourceRow":93}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0093','Power cables','{"subcategory":"Wires and cables","itemKind":"GOODS","sourceRow":94}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0094','Control cables','{"subcategory":"Wires and cables","itemKind":"GOODS","sourceRow":95}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0095','Data cables','{"subcategory":"Wires and cables","itemKind":"GOODS","sourceRow":96}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0096','Flexible cables','{"subcategory":"Wires and cables","itemKind":"GOODS","sourceRow":97}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0097','MCBs','{"subcategory":"Switchgear","itemKind":"GOODS","sourceRow":98}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0098','MCCBs','{"subcategory":"Switchgear","itemKind":"GOODS","sourceRow":99}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0099','RCCBs','{"subcategory":"Switchgear","itemKind":"GOODS","sourceRow":100}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0100','Contactors','{"subcategory":"Switchgear","itemKind":"GOODS","sourceRow":101}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0101','Relays','{"subcategory":"Switchgear","itemKind":"GOODS","sourceRow":102}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0102','Isolators','{"subcategory":"Switchgear","itemKind":"GOODS","sourceRow":103}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0103','Modular switches','{"subcategory":"Switches and sockets","itemKind":"GOODS","sourceRow":104}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0104','Socket outlets','{"subcategory":"Switches and sockets","itemKind":"GOODS","sourceRow":105}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0105','Industrial plugs','{"subcategory":"Switches and sockets","itemKind":"GOODS","sourceRow":106}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0106','Extension boards','{"subcategory":"Switches and sockets","itemKind":"GOODS","sourceRow":107}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0107','LED bulbs','{"subcategory":"Lighting","itemKind":"GOODS","sourceRow":108}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0108','Tube lights','{"subcategory":"Lighting","itemKind":"GOODS","sourceRow":109}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0109','Panel lights','{"subcategory":"Lighting","itemKind":"GOODS","sourceRow":110}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0110','Floodlights','{"subcategory":"Lighting","itemKind":"GOODS","sourceRow":111}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0111','Streetlights','{"subcategory":"Lighting","itemKind":"GOODS","sourceRow":112}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0112','Decorative lights','{"subcategory":"Lighting","itemKind":"GOODS","sourceRow":113}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0113','Emergency lights','{"subcategory":"Lighting","itemKind":"GOODS","sourceRow":114}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0114','LED drivers','{"subcategory":"Lighting","itemKind":"GOODS","sourceRow":115}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0115','Distribution boards','{"subcategory":"Power distribution","itemKind":"GOODS","sourceRow":116}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0116','Electrical panels','{"subcategory":"Power distribution","itemKind":"GOODS","sourceRow":117}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0117','Busbars','{"subcategory":"Power distribution","itemKind":"GOODS","sourceRow":118}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0118','Circuit protection devices','{"subcategory":"Power distribution","itemKind":"GOODS","sourceRow":119}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0119','Electric motors','{"subcategory":"Motors and drives","itemKind":"GOODS","sourceRow":120}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0120','Motor starters','{"subcategory":"Motors and drives","itemKind":"GOODS","sourceRow":121}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0121','Variable-frequency drives','{"subcategory":"Motors and drives","itemKind":"GOODS","sourceRow":122}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0122','Servo drives','{"subcategory":"Motors and drives","itemKind":"GOODS","sourceRow":123}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0123','Transformers','{"subcategory":"Power conversion","itemKind":"GOODS","sourceRow":124}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0124','Rectifiers','{"subcategory":"Power conversion","itemKind":"GOODS","sourceRow":125}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0125','Inverters','{"subcategory":"Power conversion","itemKind":"GOODS","sourceRow":126}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0126','Converters','{"subcategory":"Power conversion","itemKind":"GOODS","sourceRow":127}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0127','Solar panels','{"subcategory":"Renewable energy","itemKind":"GOODS","sourceRow":128}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0128','Charge controllers','{"subcategory":"Renewable energy","itemKind":"GOODS","sourceRow":129}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0129','Solar inverters','{"subcategory":"Renewable energy","itemKind":"GOODS","sourceRow":130}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0130','Solar cables','{"subcategory":"Renewable energy","itemKind":"GOODS","sourceRow":131}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0131','Earthing electrodes','{"subcategory":"Earthing and protection","itemKind":"GOODS","sourceRow":132}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0132','Lightning arresters','{"subcategory":"Earthing and protection","itemKind":"GOODS","sourceRow":133}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0133','Surge protectors','{"subcategory":"Earthing and protection","itemKind":"GOODS","sourceRow":134}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0134','Conduits','{"subcategory":"Electrical installation","itemKind":"GOODS","sourceRow":135}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0135','Junction boxes','{"subcategory":"Electrical installation","itemKind":"GOODS","sourceRow":136}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0136','Cable trays','{"subcategory":"Electrical installation","itemKind":"GOODS","sourceRow":137}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0137','Cable glands','{"subcategory":"Electrical installation","itemKind":"GOODS","sourceRow":138}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0138','Cable lugs','{"subcategory":"Electrical installation","itemKind":"GOODS","sourceRow":139}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0139','Terminals','{"subcategory":"Electrical installation","itemKind":"GOODS","sourceRow":140}'::jsonb from app.commodity_categories where code='B2B_CAT_003' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0140','Microcontrollers','{"subcategory":"Semiconductors","itemKind":"GOODS","sourceRow":141}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0141','Processors','{"subcategory":"Semiconductors","itemKind":"GOODS","sourceRow":142}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0142','Diodes','{"subcategory":"Semiconductors","itemKind":"GOODS","sourceRow":143}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0143','Transistors','{"subcategory":"Semiconductors","itemKind":"GOODS","sourceRow":144}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0144','MOSFETs','{"subcategory":"Semiconductors","itemKind":"GOODS","sourceRow":145}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0145','Logic ICs','{"subcategory":"Integrated circuits","itemKind":"GOODS","sourceRow":146}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0146','Amplifiers','{"subcategory":"Integrated circuits","itemKind":"GOODS","sourceRow":147}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0147','Power-management ICs','{"subcategory":"Integrated circuits","itemKind":"GOODS","sourceRow":148}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0148','Driver ICs','{"subcategory":"Integrated circuits","itemKind":"GOODS","sourceRow":149}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0149','Resistors','{"subcategory":"Passive components","itemKind":"GOODS","sourceRow":150}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0150','Capacitors','{"subcategory":"Passive components","itemKind":"GOODS","sourceRow":151}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0151','Inductors','{"subcategory":"Passive components","itemKind":"GOODS","sourceRow":152}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0152','Transformers','{"subcategory":"Passive components","itemKind":"GOODS","sourceRow":153}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0153','Printed circuit boards (PCBs)','{"subcategory":"Circuit boards","itemKind":"GOODS","sourceRow":154}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0154','PCB assemblies','{"subcategory":"Circuit boards","itemKind":"GOODS","sourceRow":155}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0155','Prototyping boards','{"subcategory":"Circuit boards","itemKind":"GOODS","sourceRow":156}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0156','Pin headers','{"subcategory":"Connectors","itemKind":"GOODS","sourceRow":157}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0157','Terminal blocks','{"subcategory":"Connectors","itemKind":"GOODS","sourceRow":158}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0158','USB connectors','{"subcategory":"Connectors","itemKind":"GOODS","sourceRow":159}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0159','RF connectors','{"subcategory":"Connectors","itemKind":"GOODS","sourceRow":160}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0160','Temperature sensors','{"subcategory":"Sensors","itemKind":"GOODS","sourceRow":161}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0161','Pressure sensors','{"subcategory":"Sensors","itemKind":"GOODS","sourceRow":162}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0162','Proximity sensors','{"subcategory":"Sensors","itemKind":"GOODS","sourceRow":163}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0163','Motion sensors','{"subcategory":"Sensors","itemKind":"GOODS","sourceRow":164}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0164','Humidity sensors','{"subcategory":"Sensors","itemKind":"GOODS","sourceRow":165}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0165','LCD modules','{"subcategory":"Displays","itemKind":"GOODS","sourceRow":166}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0166','OLED modules','{"subcategory":"Displays","itemKind":"GOODS","sourceRow":167}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0167','LED displays','{"subcategory":"Displays","itemKind":"GOODS","sourceRow":168}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0168','Touch panels','{"subcategory":"Displays","itemKind":"GOODS","sourceRow":169}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0169','Development boards','{"subcategory":"Embedded systems","itemKind":"GOODS","sourceRow":170}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0170','Microcontroller boards','{"subcategory":"Embedded systems","itemKind":"GOODS","sourceRow":171}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0171','Single-board computers','{"subcategory":"Embedded systems","itemKind":"GOODS","sourceRow":172}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0172','Soldering wire','{"subcategory":"Electronic assembly","itemKind":"GOODS","sourceRow":173}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0173','Flux','{"subcategory":"Electronic assembly","itemKind":"GOODS","sourceRow":174}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0174','Soldering stations','{"subcategory":"Electronic assembly","itemKind":"GOODS","sourceRow":175}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0175','ESD mats','{"subcategory":"Electronic assembly","itemKind":"GOODS","sourceRow":176}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0176','Component storage','{"subcategory":"Electronic assembly","itemKind":"GOODS","sourceRow":177}'::jsonb from app.commodity_categories where code='B2B_CAT_004' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0177','Plastic containers','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":178}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0178','Airtight jars','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":179}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0179','Baskets','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":180}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0180','Storage boxes','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":181}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0181','Drawer organizers','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":182}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0182','Mops','{"subcategory":"Cleaning tools","itemKind":"GOODS","sourceRow":183}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0183','Brooms','{"subcategory":"Cleaning tools","itemKind":"GOODS","sourceRow":184}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0184','Brushes','{"subcategory":"Cleaning tools","itemKind":"GOODS","sourceRow":185}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0185','Dustpans','{"subcategory":"Cleaning tools","itemKind":"GOODS","sourceRow":186}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0186','Squeegees','{"subcategory":"Cleaning tools","itemKind":"GOODS","sourceRow":187}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0187','Microfiber cloths','{"subcategory":"Cleaning tools","itemKind":"GOODS","sourceRow":188}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0188','Laundry baskets','{"subcategory":"Laundry","itemKind":"GOODS","sourceRow":189}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0189','Hangers','{"subcategory":"Laundry","itemKind":"GOODS","sourceRow":190}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0190','Cloth clips','{"subcategory":"Laundry","itemKind":"GOODS","sourceRow":191}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0191','Drying racks','{"subcategory":"Laundry","itemKind":"GOODS","sourceRow":192}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0192','Ironing boards','{"subcategory":"Laundry","itemKind":"GOODS","sourceRow":193}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0193','Soap dispensers','{"subcategory":"Bathroom accessories","itemKind":"GOODS","sourceRow":194}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0194','Towel racks','{"subcategory":"Bathroom accessories","itemKind":"GOODS","sourceRow":195}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0195','Toilet brushes','{"subcategory":"Bathroom accessories","itemKind":"GOODS","sourceRow":196}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0196','Bathroom shelves','{"subcategory":"Bathroom accessories","itemKind":"GOODS","sourceRow":197}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0197','Shoe racks','{"subcategory":"Home organization","itemKind":"GOODS","sourceRow":198}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0198','Wardrobe organizers','{"subcategory":"Home organization","itemKind":"GOODS","sourceRow":199}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0199','Hooks','{"subcategory":"Home organization","itemKind":"GOODS","sourceRow":200}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0200','Shelves','{"subcategory":"Home organization","itemKind":"GOODS","sourceRow":201}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0201','Cable organizers','{"subcategory":"Home organization","itemKind":"GOODS","sourceRow":202}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0202','Buckets','{"subcategory":"Home utility","itemKind":"GOODS","sourceRow":203}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0203','Mugs','{"subcategory":"Home utility","itemKind":"GOODS","sourceRow":204}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0204','Stools','{"subcategory":"Home utility","itemKind":"GOODS","sourceRow":205}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0205','Step ladders','{"subcategory":"Home utility","itemKind":"GOODS","sourceRow":206}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0206','Bins','{"subcategory":"Home utility","itemKind":"GOODS","sourceRow":207}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0207','Water cans','{"subcategory":"Home utility","itemKind":"GOODS","sourceRow":208}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0208','Fly swatters','{"subcategory":"Pest-control accessories","itemKind":"GOODS","sourceRow":209}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0209','Mosquito nets','{"subcategory":"Pest-control accessories","itemKind":"GOODS","sourceRow":210}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0210','Insect traps','{"subcategory":"Pest-control accessories","itemKind":"GOODS","sourceRow":211}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0211','Wall décor','{"subcategory":"Decorative products","itemKind":"GOODS","sourceRow":212}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0212','Artificial plants','{"subcategory":"Decorative products","itemKind":"GOODS","sourceRow":213}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0213','Vases','{"subcategory":"Decorative products","itemKind":"GOODS","sourceRow":214}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0214','Decorative lights','{"subcategory":"Decorative products","itemKind":"GOODS","sourceRow":215}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0215','Clocks','{"subcategory":"Decorative products","itemKind":"GOODS","sourceRow":216}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0216','Water bottles','{"subcategory":"Water storage and filtration","itemKind":"GOODS","sourceRow":217}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0217','Water dispensers','{"subcategory":"Water storage and filtration","itemKind":"GOODS","sourceRow":218}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0218','Filter housings','{"subcategory":"Water storage and filtration","itemKind":"GOODS","sourceRow":219}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0219','Replacement cartridges','{"subcategory":"Water storage and filtration","itemKind":"GOODS","sourceRow":220}'::jsonb from app.commodity_categories where code='B2B_CAT_005' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0220','Pressure cookers','{"subcategory":"Cookware","itemKind":"GOODS","sourceRow":221}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0221','Frying pans','{"subcategory":"Cookware","itemKind":"GOODS","sourceRow":222}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0222','Saucepans','{"subcategory":"Cookware","itemKind":"GOODS","sourceRow":223}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0223','Kadais','{"subcategory":"Cookware","itemKind":"GOODS","sourceRow":224}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0224','Tawa','{"subcategory":"Cookware","itemKind":"GOODS","sourceRow":225}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0225','Stockpots','{"subcategory":"Cookware","itemKind":"GOODS","sourceRow":226}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0226','Ladles','{"subcategory":"Utensils","itemKind":"GOODS","sourceRow":227}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0227','Spatulas','{"subcategory":"Utensils","itemKind":"GOODS","sourceRow":228}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0228','Tongs','{"subcategory":"Utensils","itemKind":"GOODS","sourceRow":229}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0229','Whisks','{"subcategory":"Utensils","itemKind":"GOODS","sourceRow":230}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0230','Peelers','{"subcategory":"Utensils","itemKind":"GOODS","sourceRow":231}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0231','Graters','{"subcategory":"Utensils","itemKind":"GOODS","sourceRow":232}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0232','Plates','{"subcategory":"Tableware","itemKind":"GOODS","sourceRow":233}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0233','Bowls','{"subcategory":"Tableware","itemKind":"GOODS","sourceRow":234}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0234','Cups','{"subcategory":"Tableware","itemKind":"GOODS","sourceRow":235}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0235','Mugs','{"subcategory":"Tableware","itemKind":"GOODS","sourceRow":236}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0236','Glasses','{"subcategory":"Tableware","itemKind":"GOODS","sourceRow":237}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0237','Serving trays','{"subcategory":"Tableware","itemKind":"GOODS","sourceRow":238}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0238','Spice jars','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":239}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0239','Lunch boxes','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":240}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0240','Food containers','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":241}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0241','Oil dispensers','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":242}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0242','Choppers','{"subcategory":"Food preparation","itemKind":"GOODS","sourceRow":243}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0243','Slicers','{"subcategory":"Food preparation","itemKind":"GOODS","sourceRow":244}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0244','Knives','{"subcategory":"Food preparation","itemKind":"GOODS","sourceRow":245}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0245','Cutting boards','{"subcategory":"Food preparation","itemKind":"GOODS","sourceRow":246}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0246','Weighing scales','{"subcategory":"Food preparation","itemKind":"GOODS","sourceRow":247}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0247','Commercial burners','{"subcategory":"Commercial kitchen equipment","itemKind":"GOODS","sourceRow":248}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0248','Commercial mixers','{"subcategory":"Commercial kitchen equipment","itemKind":"GOODS","sourceRow":249}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0249','Commercial ovens','{"subcategory":"Commercial kitchen equipment","itemKind":"GOODS","sourceRow":250}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0250','Commercial fryers','{"subcategory":"Commercial kitchen equipment","itemKind":"GOODS","sourceRow":251}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0251','Griddles','{"subcategory":"Commercial kitchen equipment","itemKind":"GOODS","sourceRow":252}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0252','Display counters','{"subcategory":"Food display","itemKind":"GOODS","sourceRow":253}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0253','Bain-maries','{"subcategory":"Food display","itemKind":"GOODS","sourceRow":254}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0254','Refrigerated display units','{"subcategory":"Food display","itemKind":"GOODS","sourceRow":255}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0255','Serving equipment','{"subcategory":"Catering supplies","itemKind":"GOODS","sourceRow":256}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0256','Beverage dispensers','{"subcategory":"Catering supplies","itemKind":"GOODS","sourceRow":257}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0257','Insulated food carriers','{"subcategory":"Catering supplies","itemKind":"GOODS","sourceRow":258}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0258','Napkins','{"subcategory":"Restaurant consumables","itemKind":"GOODS","sourceRow":259}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0259','Table covers','{"subcategory":"Restaurant consumables","itemKind":"GOODS","sourceRow":260}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0260','Straws','{"subcategory":"Restaurant consumables","itemKind":"GOODS","sourceRow":261}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0261','Takeaway cutlery','{"subcategory":"Restaurant consumables","itemKind":"GOODS","sourceRow":262}'::jsonb from app.commodity_categories where code='B2B_CAT_006' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0262','Shipping cartons','{"subcategory":"Corrugated packaging","itemKind":"GOODS","sourceRow":263}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0263','Corrugated sheets','{"subcategory":"Corrugated packaging","itemKind":"GOODS","sourceRow":264}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0264','Partition inserts','{"subcategory":"Corrugated packaging","itemKind":"GOODS","sourceRow":265}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0265','Heavy-duty boxes','{"subcategory":"Corrugated packaging","itemKind":"GOODS","sourceRow":266}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0266','Polybags','{"subcategory":"Flexible packaging","itemKind":"GOODS","sourceRow":267}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0267','Laminated pouches','{"subcategory":"Flexible packaging","itemKind":"GOODS","sourceRow":268}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0268','Stand-up pouches','{"subcategory":"Flexible packaging","itemKind":"GOODS","sourceRow":269}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0269','Shrink films','{"subcategory":"Flexible packaging","itemKind":"GOODS","sourceRow":270}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0270','Stretch films','{"subcategory":"Flexible packaging","itemKind":"GOODS","sourceRow":271}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0271','Paper bags','{"subcategory":"Paper packaging","itemKind":"GOODS","sourceRow":272}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0272','Kraft bags','{"subcategory":"Paper packaging","itemKind":"GOODS","sourceRow":273}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0273','Paper boxes','{"subcategory":"Paper packaging","itemKind":"GOODS","sourceRow":274}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0274','Wrapping paper','{"subcategory":"Paper packaging","itemKind":"GOODS","sourceRow":275}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0275','Bubble wrap','{"subcategory":"Protective packaging","itemKind":"GOODS","sourceRow":276}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0276','Foam sheets','{"subcategory":"Protective packaging","itemKind":"GOODS","sourceRow":277}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0277','Thermocol packaging','{"subcategory":"Protective packaging","itemKind":"GOODS","sourceRow":278}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0278','Edge protectors','{"subcategory":"Protective packaging","itemKind":"GOODS","sourceRow":279}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0279','BOPP tape','{"subcategory":"Sealing supplies","itemKind":"GOODS","sourceRow":280}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0280','Masking tape','{"subcategory":"Sealing supplies","itemKind":"GOODS","sourceRow":281}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0281','Strapping bands','{"subcategory":"Sealing supplies","itemKind":"GOODS","sourceRow":282}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0282','Adhesive labels','{"subcategory":"Sealing supplies","itemKind":"GOODS","sourceRow":283}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0283','Plastic bottles','{"subcategory":"Containers and closures","itemKind":"GOODS","sourceRow":284}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0284','Plastic jars','{"subcategory":"Containers and closures","itemKind":"GOODS","sourceRow":285}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0285','Caps','{"subcategory":"Containers and closures","itemKind":"GOODS","sourceRow":286}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0286','Lids','{"subcategory":"Containers and closures","itemKind":"GOODS","sourceRow":287}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0287','Drums','{"subcategory":"Containers and closures","itemKind":"GOODS","sourceRow":288}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0288','Jerry cans','{"subcategory":"Containers and closures","itemKind":"GOODS","sourceRow":289}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0289','Courier bags','{"subcategory":"E-commerce packaging","itemKind":"GOODS","sourceRow":290}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0290','Tamper-proof bags','{"subcategory":"E-commerce packaging","itemKind":"GOODS","sourceRow":291}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0291','Mailers','{"subcategory":"E-commerce packaging","itemKind":"GOODS","sourceRow":292}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0292','Shipping labels','{"subcategory":"E-commerce packaging","itemKind":"GOODS","sourceRow":293}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0293','Meal boxes','{"subcategory":"Food packaging","itemKind":"GOODS","sourceRow":294}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0294','Aluminium containers','{"subcategory":"Food packaging","itemKind":"GOODS","sourceRow":295}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0295','Paper cups','{"subcategory":"Food packaging","itemKind":"GOODS","sourceRow":296}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0296','Food-grade pouches','{"subcategory":"Food packaging","itemKind":"GOODS","sourceRow":297}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0297','Barcode labels','{"subcategory":"Printing and identification","itemKind":"GOODS","sourceRow":298}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0298','Thermal labels','{"subcategory":"Printing and identification","itemKind":"GOODS","sourceRow":299}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0299','Product stickers','{"subcategory":"Printing and identification","itemKind":"GOODS","sourceRow":300}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0300','Tags','{"subcategory":"Printing and identification","itemKind":"GOODS","sourceRow":301}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0301','Sealing machines','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":302}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0302','Filling machines','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":303}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0303','Labelling machines','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":304}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0304','Strapping machines','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":305}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0305','Shrink-wrapping machines','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":306}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0306','Carton erectors','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":307}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0307','Coding printers','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":308}'::jsonb from app.commodity_categories where code='B2B_CAT_007' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0308','Beds','{"subcategory":"Residential furniture","itemKind":"GOODS","sourceRow":309}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0309','Wardrobes','{"subcategory":"Residential furniture","itemKind":"GOODS","sourceRow":310}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0310','Sofas','{"subcategory":"Residential furniture","itemKind":"GOODS","sourceRow":311}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0311','Dining tables','{"subcategory":"Residential furniture","itemKind":"GOODS","sourceRow":312}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0312','Chairs','{"subcategory":"Residential furniture","itemKind":"GOODS","sourceRow":313}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0313','Cabinets','{"subcategory":"Residential furniture","itemKind":"GOODS","sourceRow":314}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0314','Office desks','{"subcategory":"Office furniture","itemKind":"GOODS","sourceRow":315}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0315','Ergonomic chairs','{"subcategory":"Office furniture","itemKind":"GOODS","sourceRow":316}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0316','Workstations','{"subcategory":"Office furniture","itemKind":"GOODS","sourceRow":317}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0317','Filing cabinets','{"subcategory":"Office furniture","itemKind":"GOODS","sourceRow":318}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0318','Retail racks','{"subcategory":"Commercial furniture","itemKind":"GOODS","sourceRow":319}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0319','Reception desks','{"subcategory":"Commercial furniture","itemKind":"GOODS","sourceRow":320}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0320','Display shelves','{"subcategory":"Commercial furniture","itemKind":"GOODS","sourceRow":321}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0321','Restaurant furniture','{"subcategory":"Commercial furniture","itemKind":"GOODS","sourceRow":322}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0322','Steel racks','{"subcategory":"Storage systems","itemKind":"GOODS","sourceRow":323}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0323','Pallet racks','{"subcategory":"Storage systems","itemKind":"GOODS","sourceRow":324}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0324','Industrial shelving','{"subcategory":"Storage systems","itemKind":"GOODS","sourceRow":325}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0325','Lockers','{"subcategory":"Storage systems","itemKind":"GOODS","sourceRow":326}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0326','Hinges','{"subcategory":"Furniture hardware","itemKind":"GOODS","sourceRow":327}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0327','Drawer slides','{"subcategory":"Furniture hardware","itemKind":"GOODS","sourceRow":328}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0328','Handles','{"subcategory":"Furniture hardware","itemKind":"GOODS","sourceRow":329}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0329','Knobs','{"subcategory":"Furniture hardware","itemKind":"GOODS","sourceRow":330}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0330','Locks','{"subcategory":"Furniture hardware","itemKind":"GOODS","sourceRow":331}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0331','Magnetic catches','{"subcategory":"Furniture hardware","itemKind":"GOODS","sourceRow":332}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0332','Screws','{"subcategory":"Assembly components","itemKind":"GOODS","sourceRow":333}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0333','Brackets','{"subcategory":"Assembly components","itemKind":"GOODS","sourceRow":334}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0334','Dowels','{"subcategory":"Assembly components","itemKind":"GOODS","sourceRow":335}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0335','Connectors','{"subcategory":"Assembly components","itemKind":"GOODS","sourceRow":336}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0336','Adjustable feet','{"subcategory":"Assembly components","itemKind":"GOODS","sourceRow":337}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0337','Plywood','{"subcategory":"Furniture materials","itemKind":"GOODS","sourceRow":338}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0338','MDF','{"subcategory":"Furniture materials","itemKind":"GOODS","sourceRow":339}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0339','Particleboard','{"subcategory":"Furniture materials","itemKind":"GOODS","sourceRow":340}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0340','Laminates','{"subcategory":"Furniture materials","itemKind":"GOODS","sourceRow":341}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0341','Edge bands','{"subcategory":"Furniture materials","itemKind":"GOODS","sourceRow":342}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0342','Chair wheels','{"subcategory":"Seating components","itemKind":"GOODS","sourceRow":343}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0343','Gas lifts','{"subcategory":"Seating components","itemKind":"GOODS","sourceRow":344}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0344','Armrests','{"subcategory":"Seating components","itemKind":"GOODS","sourceRow":345}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0345','Foam','{"subcategory":"Seating components","itemKind":"GOODS","sourceRow":346}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0346','Upholstery fabric','{"subcategory":"Seating components","itemKind":"GOODS","sourceRow":347}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0347','Mattresses','{"subcategory":"Mattresses and bedding","itemKind":"GOODS","sourceRow":348}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0348','Pillows','{"subcategory":"Mattresses and bedding","itemKind":"GOODS","sourceRow":349}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0349','Bed frames','{"subcategory":"Mattresses and bedding","itemKind":"GOODS","sourceRow":350}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0350','Mattress protectors','{"subcategory":"Mattresses and bedding","itemKind":"GOODS","sourceRow":351}'::jsonb from app.commodity_categories where code='B2B_CAT_008' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0351','Cotton yarn','{"subcategory":"Raw textiles","itemKind":"GOODS","sourceRow":352}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0352','Polyester yarn','{"subcategory":"Raw textiles","itemKind":"GOODS","sourceRow":353}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0353','Blended yarn','{"subcategory":"Raw textiles","itemKind":"GOODS","sourceRow":354}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0354','Weaving yarn','{"subcategory":"Raw textiles","itemKind":"GOODS","sourceRow":355}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0355','Cotton fabric','{"subcategory":"Fabrics","itemKind":"GOODS","sourceRow":356}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0356','Polyester fabric','{"subcategory":"Fabrics","itemKind":"GOODS","sourceRow":357}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0357','Denim','{"subcategory":"Fabrics","itemKind":"GOODS","sourceRow":358}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0358','Knitted fabric','{"subcategory":"Fabrics","itemKind":"GOODS","sourceRow":359}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0359','Woven fabric','{"subcategory":"Fabrics","itemKind":"GOODS","sourceRow":360}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0360','Technical fabric','{"subcategory":"Fabrics","itemKind":"GOODS","sourceRow":361}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0361','Bedsheets','{"subcategory":"Home linen","itemKind":"GOODS","sourceRow":362}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0362','Pillowcases','{"subcategory":"Home linen","itemKind":"GOODS","sourceRow":363}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0363','Blankets','{"subcategory":"Home linen","itemKind":"GOODS","sourceRow":364}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0364','Comforters','{"subcategory":"Home linen","itemKind":"GOODS","sourceRow":365}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0365','Duvet covers','{"subcategory":"Home linen","itemKind":"GOODS","sourceRow":366}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0366','Towels','{"subcategory":"Bath linen","itemKind":"GOODS","sourceRow":367}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0367','Bath mats','{"subcategory":"Bath linen","itemKind":"GOODS","sourceRow":368}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0368','Bath robes','{"subcategory":"Bath linen","itemKind":"GOODS","sourceRow":369}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0369','Hand towels','{"subcategory":"Bath linen","itemKind":"GOODS","sourceRow":370}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0370','Curtain fabric','{"subcategory":"Curtains","itemKind":"GOODS","sourceRow":371}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0371','Blackout curtains','{"subcategory":"Curtains","itemKind":"GOODS","sourceRow":372}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0372','Curtain rods','{"subcategory":"Curtains","itemKind":"GOODS","sourceRow":373}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0373','Curtain tracks','{"subcategory":"Curtains","itemKind":"GOODS","sourceRow":374}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0374','Curtain rings','{"subcategory":"Curtains","itemKind":"GOODS","sourceRow":375}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0375','Sofa fabric','{"subcategory":"Upholstery","itemKind":"GOODS","sourceRow":376}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0376','Upholstery leather','{"subcategory":"Upholstery","itemKind":"GOODS","sourceRow":377}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0377','Foam','{"subcategory":"Upholstery","itemKind":"GOODS","sourceRow":378}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0378','Webbing','{"subcategory":"Upholstery","itemKind":"GOODS","sourceRow":379}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0379','Cushion filling','{"subcategory":"Upholstery","itemKind":"GOODS","sourceRow":380}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0380','Carpets','{"subcategory":"Floor coverings","itemKind":"GOODS","sourceRow":381}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0381','Rugs','{"subcategory":"Floor coverings","itemKind":"GOODS","sourceRow":382}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0382','Mats','{"subcategory":"Floor coverings","itemKind":"GOODS","sourceRow":383}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0383','Runners','{"subcategory":"Floor coverings","itemKind":"GOODS","sourceRow":384}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0384','Hotel linen','{"subcategory":"Institutional textiles","itemKind":"GOODS","sourceRow":385}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0385','Hospital linen','{"subcategory":"Institutional textiles","itemKind":"GOODS","sourceRow":386}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0386','Hostel bedding','{"subcategory":"Institutional textiles","itemKind":"GOODS","sourceRow":387}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0387','Table linen','{"subcategory":"Institutional textiles","itemKind":"GOODS","sourceRow":388}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0388','Zippers','{"subcategory":"Textile accessories","itemKind":"GOODS","sourceRow":389}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0389','Buttons','{"subcategory":"Textile accessories","itemKind":"GOODS","sourceRow":390}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0390','Threads','{"subcategory":"Textile accessories","itemKind":"GOODS","sourceRow":391}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0391','Elastic','{"subcategory":"Textile accessories","itemKind":"GOODS","sourceRow":392}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0392','Hooks','{"subcategory":"Textile accessories","itemKind":"GOODS","sourceRow":393}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0393','Labels','{"subcategory":"Textile accessories","itemKind":"GOODS","sourceRow":394}'::jsonb from app.commodity_categories where code='B2B_CAT_009' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0394','T-shirts','{"subcategory":"Men''s clothing","itemKind":"GOODS","sourceRow":395}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0395','Shirts','{"subcategory":"Men''s clothing","itemKind":"GOODS","sourceRow":396}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0396','Jeans','{"subcategory":"Men''s clothing","itemKind":"GOODS","sourceRow":397}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0397','Trousers','{"subcategory":"Men''s clothing","itemKind":"GOODS","sourceRow":398}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0398','Shorts','{"subcategory":"Men''s clothing","itemKind":"GOODS","sourceRow":399}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0399','Jackets','{"subcategory":"Men''s clothing","itemKind":"GOODS","sourceRow":400}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0400','Suits','{"subcategory":"Men''s clothing","itemKind":"GOODS","sourceRow":401}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0401','Kurtis','{"subcategory":"Women''s clothing","itemKind":"GOODS","sourceRow":402}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0402','Sarees','{"subcategory":"Women''s clothing","itemKind":"GOODS","sourceRow":403}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0403','Salwar suits','{"subcategory":"Women''s clothing","itemKind":"GOODS","sourceRow":404}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0404','Dresses','{"subcategory":"Women''s clothing","itemKind":"GOODS","sourceRow":405}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0405','Tops','{"subcategory":"Women''s clothing","itemKind":"GOODS","sourceRow":406}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0406','Leggings','{"subcategory":"Women''s clothing","itemKind":"GOODS","sourceRow":407}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0407','Co-ord sets','{"subcategory":"Women''s clothing","itemKind":"GOODS","sourceRow":408}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0408','Babywear','{"subcategory":"Children''s clothing","itemKind":"GOODS","sourceRow":409}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0409','Schoolwear','{"subcategory":"Children''s clothing","itemKind":"GOODS","sourceRow":410}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0410','Casualwear','{"subcategory":"Children''s clothing","itemKind":"GOODS","sourceRow":411}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0411','Partywear','{"subcategory":"Children''s clothing","itemKind":"GOODS","sourceRow":412}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0412','Vests','{"subcategory":"Innerwear and sleepwear","itemKind":"GOODS","sourceRow":413}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0413','Underwear','{"subcategory":"Innerwear and sleepwear","itemKind":"GOODS","sourceRow":414}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0414','Bras','{"subcategory":"Innerwear and sleepwear","itemKind":"GOODS","sourceRow":415}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0415','Lingerie','{"subcategory":"Innerwear and sleepwear","itemKind":"GOODS","sourceRow":416}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0416','Pyjamas','{"subcategory":"Innerwear and sleepwear","itemKind":"GOODS","sourceRow":417}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0417','Nightwear','{"subcategory":"Innerwear and sleepwear","itemKind":"GOODS","sourceRow":418}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0418','Track pants','{"subcategory":"Sportswear","itemKind":"GOODS","sourceRow":419}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0419','Sports jerseys','{"subcategory":"Sportswear","itemKind":"GOODS","sourceRow":420}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0420','Leggings','{"subcategory":"Sportswear","itemKind":"GOODS","sourceRow":421}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0421','Compression wear','{"subcategory":"Sportswear","itemKind":"GOODS","sourceRow":422}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0422','Sports shorts','{"subcategory":"Sportswear","itemKind":"GOODS","sourceRow":423}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0423','Uniforms','{"subcategory":"Workwear","itemKind":"GOODS","sourceRow":424}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0424','Industrial overalls','{"subcategory":"Workwear","itemKind":"GOODS","sourceRow":425}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0425','Aprons','{"subcategory":"Workwear","itemKind":"GOODS","sourceRow":426}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0426','Housekeeping uniforms','{"subcategory":"Workwear","itemKind":"GOODS","sourceRow":427}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0427','Reflective jackets','{"subcategory":"Protective clothing","itemKind":"GOODS","sourceRow":428}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0428','Flame-resistant clothing','{"subcategory":"Protective clothing","itemKind":"GOODS","sourceRow":429}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0429','Chemical-resistant suits','{"subcategory":"Protective clothing","itemKind":"GOODS","sourceRow":430}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0430','Sweaters','{"subcategory":"Seasonal clothing","itemKind":"GOODS","sourceRow":431}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0431','Thermal wear','{"subcategory":"Seasonal clothing","itemKind":"GOODS","sourceRow":432}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0432','Raincoats','{"subcategory":"Seasonal clothing","itemKind":"GOODS","sourceRow":433}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0433','Winter jackets','{"subcategory":"Seasonal clothing","itemKind":"GOODS","sourceRow":434}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0434','Fabric rolls','{"subcategory":"Garment manufacturing supplies","itemKind":"GOODS","sourceRow":435}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0435','Sewing thread','{"subcategory":"Garment manufacturing supplies","itemKind":"GOODS","sourceRow":436}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0436','Buttons','{"subcategory":"Garment manufacturing supplies","itemKind":"GOODS","sourceRow":437}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0437','Zippers','{"subcategory":"Garment manufacturing supplies","itemKind":"GOODS","sourceRow":438}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0438','Labels','{"subcategory":"Garment manufacturing supplies","itemKind":"GOODS","sourceRow":439}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0439','Elastic','{"subcategory":"Garment manufacturing supplies","itemKind":"GOODS","sourceRow":440}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0440','Printed T-shirts','{"subcategory":"Custom clothing","itemKind":"GOODS","sourceRow":441}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0441','Embroidered uniforms','{"subcategory":"Custom clothing","itemKind":"GOODS","sourceRow":442}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0442','Private-label garments','{"subcategory":"Custom clothing","itemKind":"GOODS","sourceRow":443}'::jsonb from app.commodity_categories where code='B2B_CAT_010' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0443','Cleansers','{"subcategory":"Skin care","itemKind":"GOODS","sourceRow":444}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0444','Moisturizers','{"subcategory":"Skin care","itemKind":"GOODS","sourceRow":445}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0445','Sunscreens','{"subcategory":"Skin care","itemKind":"GOODS","sourceRow":446}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0446','Face masks','{"subcategory":"Skin care","itemKind":"GOODS","sourceRow":447}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0447','Serums','{"subcategory":"Skin care","itemKind":"GOODS","sourceRow":448}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0448','Shampoos','{"subcategory":"Hair care","itemKind":"GOODS","sourceRow":449}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0449','Conditioners','{"subcategory":"Hair care","itemKind":"GOODS","sourceRow":450}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0450','Hair oils','{"subcategory":"Hair care","itemKind":"GOODS","sourceRow":451}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0451','Styling gels','{"subcategory":"Hair care","itemKind":"GOODS","sourceRow":452}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0452','Hair masks','{"subcategory":"Hair care","itemKind":"GOODS","sourceRow":453}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0453','Combs','{"subcategory":"Hair tools","itemKind":"GOODS","sourceRow":454}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0454','Brushes','{"subcategory":"Hair tools","itemKind":"GOODS","sourceRow":455}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0455','Hair dryers','{"subcategory":"Hair tools","itemKind":"GOODS","sourceRow":456}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0456','Hair straighteners','{"subcategory":"Hair tools","itemKind":"GOODS","sourceRow":457}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0457','Hair clippers','{"subcategory":"Hair tools","itemKind":"GOODS","sourceRow":458}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0458','Salon scissors','{"subcategory":"Hair tools","itemKind":"GOODS","sourceRow":459}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0459','Soaps','{"subcategory":"Body care","itemKind":"GOODS","sourceRow":460}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0460','Body washes','{"subcategory":"Body care","itemKind":"GOODS","sourceRow":461}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0461','Lotions','{"subcategory":"Body care","itemKind":"GOODS","sourceRow":462}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0462','Scrubs','{"subcategory":"Body care","itemKind":"GOODS","sourceRow":463}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0463','Deodorants','{"subcategory":"Body care","itemKind":"GOODS","sourceRow":464}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0464','Toothbrushes','{"subcategory":"Oral care","itemKind":"GOODS","sourceRow":465}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0465','Toothpaste','{"subcategory":"Oral care","itemKind":"GOODS","sourceRow":466}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0466','Dental floss','{"subcategory":"Oral care","itemKind":"GOODS","sourceRow":467}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0467','Mouthwash','{"subcategory":"Oral care","itemKind":"GOODS","sourceRow":468}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0468','Foundation','{"subcategory":"Cosmetics","itemKind":"GOODS","sourceRow":469}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0469','Lipstick','{"subcategory":"Cosmetics","itemKind":"GOODS","sourceRow":470}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0470','Kajal','{"subcategory":"Cosmetics","itemKind":"GOODS","sourceRow":471}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0471','Mascara','{"subcategory":"Cosmetics","itemKind":"GOODS","sourceRow":472}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0472','Face powders','{"subcategory":"Cosmetics","itemKind":"GOODS","sourceRow":473}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0473','Makeup palettes','{"subcategory":"Cosmetics","itemKind":"GOODS","sourceRow":474}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0474','Perfumes','{"subcategory":"Fragrances","itemKind":"GOODS","sourceRow":475}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0475','Deodorants','{"subcategory":"Fragrances","itemKind":"GOODS","sourceRow":476}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0476','Attars','{"subcategory":"Fragrances","itemKind":"GOODS","sourceRow":477}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0477','Fragrance oils','{"subcategory":"Fragrances","itemKind":"GOODS","sourceRow":478}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0478','Hair colour','{"subcategory":"Salon supplies","itemKind":"GOODS","sourceRow":479}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0479','Wax','{"subcategory":"Salon supplies","itemKind":"GOODS","sourceRow":480}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0480','Salon capes','{"subcategory":"Salon supplies","itemKind":"GOODS","sourceRow":481}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0481','Gloves','{"subcategory":"Salon supplies","itemKind":"GOODS","sourceRow":482}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0482','Disposable towels','{"subcategory":"Salon supplies","itemKind":"GOODS","sourceRow":483}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0483','Salon furniture','{"subcategory":"Salon supplies","itemKind":"GOODS","sourceRow":484}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0484','Makeup brushes','{"subcategory":"Beauty accessories","itemKind":"GOODS","sourceRow":485}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0485','Makeup sponges','{"subcategory":"Beauty accessories","itemKind":"GOODS","sourceRow":486}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0486','Mirrors','{"subcategory":"Beauty accessories","itemKind":"GOODS","sourceRow":487}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0487','Cosmetic bags','{"subcategory":"Beauty accessories","itemKind":"GOODS","sourceRow":488}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0488','Nail tools','{"subcategory":"Beauty accessories","itemKind":"GOODS","sourceRow":489}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0489','Cosmetic jars','{"subcategory":"Packaging for cosmetics","itemKind":"GOODS","sourceRow":490}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0490','Lotion pumps','{"subcategory":"Packaging for cosmetics","itemKind":"GOODS","sourceRow":491}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0491','Droppers','{"subcategory":"Packaging for cosmetics","itemKind":"GOODS","sourceRow":492}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0492','Spray bottles','{"subcategory":"Packaging for cosmetics","itemKind":"GOODS","sourceRow":493}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0493','Cosmetic tubes','{"subcategory":"Packaging for cosmetics","itemKind":"GOODS","sourceRow":494}'::jsonb from app.commodity_categories where code='B2B_CAT_011' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0494','Earrings','{"subcategory":"Imitation jewellery","itemKind":"GOODS","sourceRow":495}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0495','Necklaces','{"subcategory":"Imitation jewellery","itemKind":"GOODS","sourceRow":496}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0496','Bracelets','{"subcategory":"Imitation jewellery","itemKind":"GOODS","sourceRow":497}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0497','Bangles','{"subcategory":"Imitation jewellery","itemKind":"GOODS","sourceRow":498}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0498','Rings','{"subcategory":"Imitation jewellery","itemKind":"GOODS","sourceRow":499}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0499','Kundan-style sets','{"subcategory":"Ethnic jewellery","itemKind":"GOODS","sourceRow":500}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0500','Bridal sets','{"subcategory":"Ethnic jewellery","itemKind":"GOODS","sourceRow":501}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0501','Temple-style jewellery','{"subcategory":"Ethnic jewellery","itemKind":"GOODS","sourceRow":502}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0502','Chains','{"subcategory":"Jewellery components","itemKind":"GOODS","sourceRow":503}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0503','Clasps','{"subcategory":"Jewellery components","itemKind":"GOODS","sourceRow":504}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0504','Beads','{"subcategory":"Jewellery components","itemKind":"GOODS","sourceRow":505}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0505','Jewellery findings','{"subcategory":"Jewellery components","itemKind":"GOODS","sourceRow":506}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0506','Jewellery wire','{"subcategory":"Jewellery components","itemKind":"GOODS","sourceRow":507}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0507','Settings','{"subcategory":"Jewellery components","itemKind":"GOODS","sourceRow":508}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0508','Hair clips','{"subcategory":"Hair accessories","itemKind":"GOODS","sourceRow":509}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0509','Hair bands','{"subcategory":"Hair accessories","itemKind":"GOODS","sourceRow":510}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0510','Scrunchies','{"subcategory":"Hair accessories","itemKind":"GOODS","sourceRow":511}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0511','Hair pins','{"subcategory":"Hair accessories","itemKind":"GOODS","sourceRow":512}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0512','Decorative combs','{"subcategory":"Hair accessories","itemKind":"GOODS","sourceRow":513}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0513','Belts','{"subcategory":"Fashion accessories","itemKind":"GOODS","sourceRow":514}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0514','Wallets','{"subcategory":"Fashion accessories","itemKind":"GOODS","sourceRow":515}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0515','Scarves','{"subcategory":"Fashion accessories","itemKind":"GOODS","sourceRow":516}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0516','Ties','{"subcategory":"Fashion accessories","itemKind":"GOODS","sourceRow":517}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0517','Cufflinks','{"subcategory":"Fashion accessories","itemKind":"GOODS","sourceRow":518}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0518','Suspenders','{"subcategory":"Fashion accessories","itemKind":"GOODS","sourceRow":519}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0519','Sunglasses','{"subcategory":"Eyewear accessories","itemKind":"GOODS","sourceRow":520}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0520','Eyeglass frames','{"subcategory":"Eyewear accessories","itemKind":"GOODS","sourceRow":521}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0521','Eyeglass cases','{"subcategory":"Eyewear accessories","itemKind":"GOODS","sourceRow":522}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0522','Cleaning cloths','{"subcategory":"Eyewear accessories","itemKind":"GOODS","sourceRow":523}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0523','Fashion watches','{"subcategory":"Watches","itemKind":"GOODS","sourceRow":524}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0524','Watch straps','{"subcategory":"Watches","itemKind":"GOODS","sourceRow":525}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0525','Watch boxes','{"subcategory":"Watches","itemKind":"GOODS","sourceRow":526}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0526','Replacement watch batteries','{"subcategory":"Watches","itemKind":"GOODS","sourceRow":527}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0527','Handbags','{"subcategory":"Bags","itemKind":"GOODS","sourceRow":528}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0528','Backpacks','{"subcategory":"Bags","itemKind":"GOODS","sourceRow":529}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0529','Laptop bags','{"subcategory":"Bags","itemKind":"GOODS","sourceRow":530}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0530','Travel bags','{"subcategory":"Bags","itemKind":"GOODS","sourceRow":531}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0531','Tote bags','{"subcategory":"Bags","itemKind":"GOODS","sourceRow":532}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0532','Luggage tags','{"subcategory":"Travel accessories","itemKind":"GOODS","sourceRow":533}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0533','Packing cubes','{"subcategory":"Travel accessories","itemKind":"GOODS","sourceRow":534}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0534','Passport holders','{"subcategory":"Travel accessories","itemKind":"GOODS","sourceRow":535}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0535','Travel organizers','{"subcategory":"Travel accessories","itemKind":"GOODS","sourceRow":536}'::jsonb from app.commodity_categories where code='B2B_CAT_012' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0536','Rice','{"subcategory":"Grains","itemKind":"GOODS","sourceRow":537}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0537','Wheat','{"subcategory":"Grains","itemKind":"GOODS","sourceRow":538}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0538','Maize','{"subcategory":"Grains","itemKind":"GOODS","sourceRow":539}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0539','Millet','{"subcategory":"Grains","itemKind":"GOODS","sourceRow":540}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0540','Barley','{"subcategory":"Grains","itemKind":"GOODS","sourceRow":541}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0541','Oats','{"subcategory":"Grains","itemKind":"GOODS","sourceRow":542}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0542','Toor dal','{"subcategory":"Pulses","itemKind":"GOODS","sourceRow":543}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0543','Chana dal','{"subcategory":"Pulses","itemKind":"GOODS","sourceRow":544}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0544','Moong dal','{"subcategory":"Pulses","itemKind":"GOODS","sourceRow":545}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0545','Urad dal','{"subcategory":"Pulses","itemKind":"GOODS","sourceRow":546}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0546','Masoor dal','{"subcategory":"Pulses","itemKind":"GOODS","sourceRow":547}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0547','Wheat flour','{"subcategory":"Flours","itemKind":"GOODS","sourceRow":548}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0548','Gram flour','{"subcategory":"Flours","itemKind":"GOODS","sourceRow":549}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0549','Rice flour','{"subcategory":"Flours","itemKind":"GOODS","sourceRow":550}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0550','Millet flour','{"subcategory":"Flours","itemKind":"GOODS","sourceRow":551}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0551','Turmeric','{"subcategory":"Spices","itemKind":"GOODS","sourceRow":552}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0552','Chilli powder','{"subcategory":"Spices","itemKind":"GOODS","sourceRow":553}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0553','Cumin','{"subcategory":"Spices","itemKind":"GOODS","sourceRow":554}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0554','Coriander','{"subcategory":"Spices","itemKind":"GOODS","sourceRow":555}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0555','Black pepper','{"subcategory":"Spices","itemKind":"GOODS","sourceRow":556}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0556','Cardamom','{"subcategory":"Spices","itemKind":"GOODS","sourceRow":557}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0557','Spice blends','{"subcategory":"Spices","itemKind":"GOODS","sourceRow":558}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0558','Edible oils','{"subcategory":"Cooking essentials","itemKind":"GOODS","sourceRow":559}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0559','Ghee','{"subcategory":"Cooking essentials","itemKind":"GOODS","sourceRow":560}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0560','Salt','{"subcategory":"Cooking essentials","itemKind":"GOODS","sourceRow":561}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0561','Sugar','{"subcategory":"Cooking essentials","itemKind":"GOODS","sourceRow":562}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0562','Jaggery','{"subcategory":"Cooking essentials","itemKind":"GOODS","sourceRow":563}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0563','Vinegar','{"subcategory":"Cooking essentials","itemKind":"GOODS","sourceRow":564}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0564','Biscuits','{"subcategory":"Packaged foods","itemKind":"GOODS","sourceRow":565}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0565','Snacks','{"subcategory":"Packaged foods","itemKind":"GOODS","sourceRow":566}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0566','Namkeen','{"subcategory":"Packaged foods","itemKind":"GOODS","sourceRow":567}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0567','Noodles','{"subcategory":"Packaged foods","itemKind":"GOODS","sourceRow":568}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0568','Pasta','{"subcategory":"Packaged foods","itemKind":"GOODS","sourceRow":569}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0569','Breakfast cereals','{"subcategory":"Packaged foods","itemKind":"GOODS","sourceRow":570}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0570','Tea','{"subcategory":"Beverages","itemKind":"GOODS","sourceRow":571}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0571','Coffee','{"subcategory":"Beverages","itemKind":"GOODS","sourceRow":572}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0572','Juices','{"subcategory":"Beverages","itemKind":"GOODS","sourceRow":573}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0573','Packaged water','{"subcategory":"Beverages","itemKind":"GOODS","sourceRow":574}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0574','Beverage concentrates','{"subcategory":"Beverages","itemKind":"GOODS","sourceRow":575}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0575','Milk','{"subcategory":"Dairy","itemKind":"GOODS","sourceRow":576}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0576','Paneer','{"subcategory":"Dairy","itemKind":"GOODS","sourceRow":577}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0577','Cheese','{"subcategory":"Dairy","itemKind":"GOODS","sourceRow":578}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0578','Butter','{"subcategory":"Dairy","itemKind":"GOODS","sourceRow":579}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0579','Ghee','{"subcategory":"Dairy","itemKind":"GOODS","sourceRow":580}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0580','Milk powder','{"subcategory":"Dairy","itemKind":"GOODS","sourceRow":581}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0581','Baking flour','{"subcategory":"Bakery supplies","itemKind":"GOODS","sourceRow":582}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0582','Yeast','{"subcategory":"Bakery supplies","itemKind":"GOODS","sourceRow":583}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0583','Cocoa powder','{"subcategory":"Bakery supplies","itemKind":"GOODS","sourceRow":584}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0584','Chocolate compounds','{"subcategory":"Bakery supplies","itemKind":"GOODS","sourceRow":585}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0585','Bakery premixes','{"subcategory":"Bakery supplies","itemKind":"GOODS","sourceRow":586}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0586','Frozen vegetables','{"subcategory":"Frozen and processed foods","itemKind":"GOODS","sourceRow":587}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0587','Ready-to-cook foods','{"subcategory":"Frozen and processed foods","itemKind":"GOODS","sourceRow":588}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0588','Frozen snacks','{"subcategory":"Frozen and processed foods","itemKind":"GOODS","sourceRow":589}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0589','Starches','{"subcategory":"Food ingredients","itemKind":"GOODS","sourceRow":590}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0590','Food colours','{"subcategory":"Food ingredients","itemKind":"GOODS","sourceRow":591}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0591','Permitted preservatives','{"subcategory":"Food ingredients","itemKind":"GOODS","sourceRow":592}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0592','Flavourings','{"subcategory":"Food ingredients","itemKind":"GOODS","sourceRow":593}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0593','Chocolates','{"subcategory":"Confectionery","itemKind":"GOODS","sourceRow":594}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0594','Candies','{"subcategory":"Confectionery","itemKind":"GOODS","sourceRow":595}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0595','Chewing gum','{"subcategory":"Confectionery","itemKind":"GOODS","sourceRow":596}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0596','Sweets','{"subcategory":"Confectionery","itemKind":"GOODS","sourceRow":597}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0597','Dog food','{"subcategory":"Pet food","itemKind":"GOODS","sourceRow":598}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0598','Cat food','{"subcategory":"Pet food","itemKind":"GOODS","sourceRow":599}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0599','Bird feed','{"subcategory":"Pet food","itemKind":"GOODS","sourceRow":600}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0600','Fish feed','{"subcategory":"Pet food","itemKind":"GOODS","sourceRow":601}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0601','Bulk grains','{"subcategory":"Institutional food supplies","itemKind":"GOODS","sourceRow":602}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0602','Commercial cooking ingredients','{"subcategory":"Institutional food supplies","itemKind":"GOODS","sourceRow":603}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0603','Hotel and canteen supplies','{"subcategory":"Institutional food supplies","itemKind":"GOODS","sourceRow":604}'::jsonb from app.commodity_categories where code='B2B_CAT_013' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0604','Cereal seeds','{"subcategory":"Seeds","itemKind":"GOODS","sourceRow":605}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0605','Pulse seeds','{"subcategory":"Seeds","itemKind":"GOODS","sourceRow":606}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0606','Oilseed seeds','{"subcategory":"Seeds","itemKind":"GOODS","sourceRow":607}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0607','Vegetable seeds','{"subcategory":"Seeds","itemKind":"GOODS","sourceRow":608}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0608','Fodder seeds','{"subcategory":"Seeds","itemKind":"GOODS","sourceRow":609}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0609','Urea','{"subcategory":"Fertilizers","itemKind":"GOODS","sourceRow":610}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0610','DAP','{"subcategory":"Fertilizers","itemKind":"GOODS","sourceRow":611}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0611','NPK fertilizers','{"subcategory":"Fertilizers","itemKind":"GOODS","sourceRow":612}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0612','Potash','{"subcategory":"Fertilizers","itemKind":"GOODS","sourceRow":613}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0613','Micronutrients','{"subcategory":"Fertilizers","itemKind":"GOODS","sourceRow":614}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0614','Organic fertilizers','{"subcategory":"Fertilizers","itemKind":"GOODS","sourceRow":615}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0615','Insecticides','{"subcategory":"Crop protection","itemKind":"GOODS","sourceRow":616}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0616','Fungicides','{"subcategory":"Crop protection","itemKind":"GOODS","sourceRow":617}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0617','Herbicides','{"subcategory":"Crop protection","itemKind":"GOODS","sourceRow":618}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0618','Biopesticides','{"subcategory":"Crop protection","itemKind":"GOODS","sourceRow":619}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0619','Drip lines','{"subcategory":"Irrigation","itemKind":"GOODS","sourceRow":620}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0620','Sprinklers','{"subcategory":"Irrigation","itemKind":"GOODS","sourceRow":621}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0621','Valves','{"subcategory":"Irrigation","itemKind":"GOODS","sourceRow":622}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0622','Filters','{"subcategory":"Irrigation","itemKind":"GOODS","sourceRow":623}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0623','Irrigation pumps','{"subcategory":"Irrigation","itemKind":"GOODS","sourceRow":624}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0624','Hoes','{"subcategory":"Farm tools","itemKind":"GOODS","sourceRow":625}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0625','Sickles','{"subcategory":"Farm tools","itemKind":"GOODS","sourceRow":626}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0626','Spades','{"subcategory":"Farm tools","itemKind":"GOODS","sourceRow":627}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0627','Pruning tools','{"subcategory":"Farm tools","itemKind":"GOODS","sourceRow":628}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0628','Hand cultivators','{"subcategory":"Farm tools","itemKind":"GOODS","sourceRow":629}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0629','Tractors','{"subcategory":"Agricultural machinery","itemKind":"GOODS","sourceRow":630}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0630','Rotavators','{"subcategory":"Agricultural machinery","itemKind":"GOODS","sourceRow":631}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0631','Seed drills','{"subcategory":"Agricultural machinery","itemKind":"GOODS","sourceRow":632}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0632','Threshers','{"subcategory":"Agricultural machinery","itemKind":"GOODS","sourceRow":633}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0633','Harvesters','{"subcategory":"Agricultural machinery","itemKind":"GOODS","sourceRow":634}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0634','Knapsack sprayers','{"subcategory":"Spraying equipment","itemKind":"GOODS","sourceRow":635}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0635','Power sprayers','{"subcategory":"Spraying equipment","itemKind":"GOODS","sourceRow":636}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0636','Spray nozzles','{"subcategory":"Spraying equipment","itemKind":"GOODS","sourceRow":637}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0637','Spray pumps','{"subcategory":"Spraying equipment","itemKind":"GOODS","sourceRow":638}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0638','Tarpaulins','{"subcategory":"Farm infrastructure","itemKind":"GOODS","sourceRow":639}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0639','Shade nets','{"subcategory":"Farm infrastructure","itemKind":"GOODS","sourceRow":640}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0640','Greenhouse films','{"subcategory":"Farm infrastructure","itemKind":"GOODS","sourceRow":641}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0641','Fencing','{"subcategory":"Farm infrastructure","itemKind":"GOODS","sourceRow":642}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0642','Ropes','{"subcategory":"Farm infrastructure","itemKind":"GOODS","sourceRow":643}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0643','Soil testing kits','{"subcategory":"Soil management","itemKind":"GOODS","sourceRow":644}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0644','pH meters','{"subcategory":"Soil management","itemKind":"GOODS","sourceRow":645}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0645','Soil conditioners','{"subcategory":"Soil management","itemKind":"GOODS","sourceRow":646}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0646','Compost','{"subcategory":"Soil management","itemKind":"GOODS","sourceRow":647}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0647','Grain bags','{"subcategory":"Post-harvest supplies","itemKind":"GOODS","sourceRow":648}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0648','Storage bins','{"subcategory":"Post-harvest supplies","itemKind":"GOODS","sourceRow":649}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0649','Moisture meters','{"subcategory":"Post-harvest supplies","itemKind":"GOODS","sourceRow":650}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0650','Sorting equipment','{"subcategory":"Post-harvest supplies","itemKind":"GOODS","sourceRow":651}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0651','Milking machines','{"subcategory":"Dairy farming","itemKind":"GOODS","sourceRow":652}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0652','Milk cans','{"subcategory":"Dairy farming","itemKind":"GOODS","sourceRow":653}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0653','Feeding equipment','{"subcategory":"Dairy farming","itemKind":"GOODS","sourceRow":654}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0654','Dairy hygiene supplies','{"subcategory":"Dairy farming","itemKind":"GOODS","sourceRow":655}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0655','Feeders','{"subcategory":"Poultry","itemKind":"GOODS","sourceRow":656}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0656','Drinkers','{"subcategory":"Poultry","itemKind":"GOODS","sourceRow":657}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0657','Incubators','{"subcategory":"Poultry","itemKind":"GOODS","sourceRow":658}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0658','Poultry cages','{"subcategory":"Poultry","itemKind":"GOODS","sourceRow":659}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0659','Poultry feed','{"subcategory":"Poultry","itemKind":"GOODS","sourceRow":660}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0660','Animal feed','{"subcategory":"Livestock","itemKind":"GOODS","sourceRow":661}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0661','Water troughs','{"subcategory":"Livestock","itemKind":"GOODS","sourceRow":662}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0662','Animal housing equipment','{"subcategory":"Livestock","itemKind":"GOODS","sourceRow":663}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0663','Livestock handling tools','{"subcategory":"Livestock","itemKind":"GOODS","sourceRow":664}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0664','Fish feed','{"subcategory":"Aquaculture","itemKind":"GOODS","sourceRow":665}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0665','Aerators','{"subcategory":"Aquaculture","itemKind":"GOODS","sourceRow":666}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0666','Nets','{"subcategory":"Aquaculture","itemKind":"GOODS","sourceRow":667}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0667','Pond liners','{"subcategory":"Aquaculture","itemKind":"GOODS","sourceRow":668}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0668','Water testing kits','{"subcategory":"Aquaculture","itemKind":"GOODS","sourceRow":669}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0669','Pots','{"subcategory":"Garden and nursery supplies","itemKind":"GOODS","sourceRow":670}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0670','Planters','{"subcategory":"Garden and nursery supplies","itemKind":"GOODS","sourceRow":671}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0671','Sapling trays','{"subcategory":"Garden and nursery supplies","itemKind":"GOODS","sourceRow":672}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0672','Pruning tools','{"subcategory":"Garden and nursery supplies","itemKind":"GOODS","sourceRow":673}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0673','Landscape irrigation','{"subcategory":"Garden and nursery supplies","itemKind":"GOODS","sourceRow":674}'::jsonb from app.commodity_categories where code='B2B_CAT_014' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0674','Spanners','{"subcategory":"Hand tools","itemKind":"GOODS","sourceRow":675}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0675','Screwdrivers','{"subcategory":"Hand tools","itemKind":"GOODS","sourceRow":676}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0676','Pliers','{"subcategory":"Hand tools","itemKind":"GOODS","sourceRow":677}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0677','Hammers','{"subcategory":"Hand tools","itemKind":"GOODS","sourceRow":678}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0678','Chisels','{"subcategory":"Hand tools","itemKind":"GOODS","sourceRow":679}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0679','Wrenches','{"subcategory":"Hand tools","itemKind":"GOODS","sourceRow":680}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0680','Drills','{"subcategory":"Power tools","itemKind":"GOODS","sourceRow":681}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0681','Angle grinders','{"subcategory":"Power tools","itemKind":"GOODS","sourceRow":682}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0682','Impact drivers','{"subcategory":"Power tools","itemKind":"GOODS","sourceRow":683}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0683','Sanders','{"subcategory":"Power tools","itemKind":"GOODS","sourceRow":684}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0684','Circular saws','{"subcategory":"Power tools","itemKind":"GOODS","sourceRow":685}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0685','Drill bits','{"subcategory":"Cutting tools","itemKind":"GOODS","sourceRow":686}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0686','Saw blades','{"subcategory":"Cutting tools","itemKind":"GOODS","sourceRow":687}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0687','Cutting discs','{"subcategory":"Cutting tools","itemKind":"GOODS","sourceRow":688}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0688','Milling cutters','{"subcategory":"Cutting tools","itemKind":"GOODS","sourceRow":689}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0689','Measuring tapes','{"subcategory":"Measuring tools","itemKind":"GOODS","sourceRow":690}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0690','Vernier calipers','{"subcategory":"Measuring tools","itemKind":"GOODS","sourceRow":691}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0691','Micrometers','{"subcategory":"Measuring tools","itemKind":"GOODS","sourceRow":692}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0692','Levels','{"subcategory":"Measuring tools","itemKind":"GOODS","sourceRow":693}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0693','Nuts','{"subcategory":"Fasteners","itemKind":"GOODS","sourceRow":694}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0694','Bolts','{"subcategory":"Fasteners","itemKind":"GOODS","sourceRow":695}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0695','Screws','{"subcategory":"Fasteners","itemKind":"GOODS","sourceRow":696}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0696','Washers','{"subcategory":"Fasteners","itemKind":"GOODS","sourceRow":697}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0697','Rivets','{"subcategory":"Fasteners","itemKind":"GOODS","sourceRow":698}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0698','Anchors','{"subcategory":"Fasteners","itemKind":"GOODS","sourceRow":699}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0699','Toolboxes','{"subcategory":"Workshop supplies","itemKind":"GOODS","sourceRow":700}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0700','Workbenches','{"subcategory":"Workshop supplies","itemKind":"GOODS","sourceRow":701}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0701','Tool cabinets','{"subcategory":"Workshop supplies","itemKind":"GOODS","sourceRow":702}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0702','Clamps','{"subcategory":"Workshop supplies","itemKind":"GOODS","sourceRow":703}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0703','Sandpaper','{"subcategory":"Abrasives","itemKind":"GOODS","sourceRow":704}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0704','Grinding wheels','{"subcategory":"Abrasives","itemKind":"GOODS","sourceRow":705}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0705','Polishing pads','{"subcategory":"Abrasives","itemKind":"GOODS","sourceRow":706}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0706','Welding machines','{"subcategory":"Welding tools","itemKind":"GOODS","sourceRow":707}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0707','Electrodes','{"subcategory":"Welding tools","itemKind":"GOODS","sourceRow":708}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0708','Welding torches','{"subcategory":"Welding tools","itemKind":"GOODS","sourceRow":709}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0709','Welding clamps','{"subcategory":"Welding tools","itemKind":"GOODS","sourceRow":710}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0710','Grease guns','{"subcategory":"Lubrication tools","itemKind":"GOODS","sourceRow":711}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0711','Oil dispensers','{"subcategory":"Lubrication tools","itemKind":"GOODS","sourceRow":712}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0712','Lubrication pumps','{"subcategory":"Lubrication tools","itemKind":"GOODS","sourceRow":713}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0713','Brushes','{"subcategory":"Maintenance supplies","itemKind":"GOODS","sourceRow":714}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0714','Scrapers','{"subcategory":"Maintenance supplies","itemKind":"GOODS","sourceRow":715}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0715','Cleaning tools','{"subcategory":"Maintenance supplies","itemKind":"GOODS","sourceRow":716}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0716','Replacement tool parts','{"subcategory":"Maintenance supplies","itemKind":"GOODS","sourceRow":717}'::jsonb from app.commodity_categories where code='B2B_CAT_015' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0717','CNC machines','{"subcategory":"Machine tools","itemKind":"GOODS","sourceRow":718}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0718','Lathes','{"subcategory":"Machine tools","itemKind":"GOODS","sourceRow":719}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0719','Milling machines','{"subcategory":"Machine tools","itemKind":"GOODS","sourceRow":720}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0720','Drilling machines','{"subcategory":"Machine tools","itemKind":"GOODS","sourceRow":721}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0721','Cutting machines','{"subcategory":"Material processing","itemKind":"GOODS","sourceRow":722}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0722','Grinding machines','{"subcategory":"Material processing","itemKind":"GOODS","sourceRow":723}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0723','Bending machines','{"subcategory":"Material processing","itemKind":"GOODS","sourceRow":724}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0724','Filling machines','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":725}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0725','Sealing machines','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":726}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0726','Wrapping machines','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":727}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0727','Labelling machines','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":728}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0728','Carton-packing machines','{"subcategory":"Packaging machinery","itemKind":"GOODS","sourceRow":729}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0729','Grinders','{"subcategory":"Food processing machinery","itemKind":"GOODS","sourceRow":730}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0730','Mixers','{"subcategory":"Food processing machinery","itemKind":"GOODS","sourceRow":731}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0731','Pulverizers','{"subcategory":"Food processing machinery","itemKind":"GOODS","sourceRow":732}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0732','Dryers','{"subcategory":"Food processing machinery","itemKind":"GOODS","sourceRow":733}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0733','Sorting machines','{"subcategory":"Food processing machinery","itemKind":"GOODS","sourceRow":734}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0734','Sewing machines','{"subcategory":"Textile machinery","itemKind":"GOODS","sourceRow":735}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0735','Looms','{"subcategory":"Textile machinery","itemKind":"GOODS","sourceRow":736}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0736','Knitting machines','{"subcategory":"Textile machinery","itemKind":"GOODS","sourceRow":737}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0737','Embroidery machines','{"subcategory":"Textile machinery","itemKind":"GOODS","sourceRow":738}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0738','Injection moulding machines','{"subcategory":"Plastic processing","itemKind":"GOODS","sourceRow":739}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0739','Extrusion machines','{"subcategory":"Plastic processing","itemKind":"GOODS","sourceRow":740}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0740','Blow moulders','{"subcategory":"Plastic processing","itemKind":"GOODS","sourceRow":741}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0741','Digital printers','{"subcategory":"Printing machinery","itemKind":"GOODS","sourceRow":742}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0742','Offset presses','{"subcategory":"Printing machinery","itemKind":"GOODS","sourceRow":743}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0743','Screen-printing machines','{"subcategory":"Printing machinery","itemKind":"GOODS","sourceRow":744}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0744','Pressure washers','{"subcategory":"Industrial cleaning","itemKind":"GOODS","sourceRow":745}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0745','Floor scrubbers','{"subcategory":"Industrial cleaning","itemKind":"GOODS","sourceRow":746}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0746','Industrial vacuum cleaners','{"subcategory":"Industrial cleaning","itemKind":"GOODS","sourceRow":747}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0747','PLCs','{"subcategory":"Production automation","itemKind":"GOODS","sourceRow":748}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0748','Industrial robots','{"subcategory":"Production automation","itemKind":"GOODS","sourceRow":749}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0749','Control panels','{"subcategory":"Production automation","itemKind":"GOODS","sourceRow":750}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0750','Machine vision systems','{"subcategory":"Production automation","itemKind":"GOODS","sourceRow":751}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0751','Belts','{"subcategory":"Spare parts","itemKind":"GOODS","sourceRow":752}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0752','Chains','{"subcategory":"Spare parts","itemKind":"GOODS","sourceRow":753}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0753','Couplings','{"subcategory":"Spare parts","itemKind":"GOODS","sourceRow":754}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0754','Seals','{"subcategory":"Spare parts","itemKind":"GOODS","sourceRow":755}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0755','Filters','{"subcategory":"Spare parts","itemKind":"GOODS","sourceRow":756}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0756','Replacement motors','{"subcategory":"Spare parts","itemKind":"GOODS","sourceRow":757}'::jsonb from app.commodity_categories where code='B2B_CAT_016' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0757','Ball bearings','{"subcategory":"Bearings","itemKind":"GOODS","sourceRow":758}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0758','Roller bearings','{"subcategory":"Bearings","itemKind":"GOODS","sourceRow":759}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0759','Thrust bearings','{"subcategory":"Bearings","itemKind":"GOODS","sourceRow":760}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0760','Bearing housings','{"subcategory":"Bearings","itemKind":"GOODS","sourceRow":761}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0761','Belts','{"subcategory":"Power transmission","itemKind":"GOODS","sourceRow":762}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0762','Pulleys','{"subcategory":"Power transmission","itemKind":"GOODS","sourceRow":763}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0763','Chains','{"subcategory":"Power transmission","itemKind":"GOODS","sourceRow":764}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0764','Sprockets','{"subcategory":"Power transmission","itemKind":"GOODS","sourceRow":765}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0765','Gears','{"subcategory":"Power transmission","itemKind":"GOODS","sourceRow":766}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0766','Gearboxes','{"subcategory":"Power transmission","itemKind":"GOODS","sourceRow":767}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0767','Valves','{"subcategory":"Fluid control","itemKind":"GOODS","sourceRow":768}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0768','Regulators','{"subcategory":"Fluid control","itemKind":"GOODS","sourceRow":769}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0769','Manifolds','{"subcategory":"Fluid control","itemKind":"GOODS","sourceRow":770}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0770','Pipe fittings','{"subcategory":"Fluid control","itemKind":"GOODS","sourceRow":771}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0771','Steel pipes','{"subcategory":"Pipes and tubes","itemKind":"GOODS","sourceRow":772}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0772','Stainless-steel tubes','{"subcategory":"Pipes and tubes","itemKind":"GOODS","sourceRow":773}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0773','PVC pipes','{"subcategory":"Pipes and tubes","itemKind":"GOODS","sourceRow":774}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0774','Industrial hoses','{"subcategory":"Pipes and tubes","itemKind":"GOODS","sourceRow":775}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0775','O-rings','{"subcategory":"Sealing products","itemKind":"GOODS","sourceRow":776}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0776','Gaskets','{"subcategory":"Sealing products","itemKind":"GOODS","sourceRow":777}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0777','Mechanical seals','{"subcategory":"Sealing products","itemKind":"GOODS","sourceRow":778}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0778','Packing seals','{"subcategory":"Sealing products","itemKind":"GOODS","sourceRow":779}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0779','Hydraulic pumps','{"subcategory":"Hydraulics","itemKind":"GOODS","sourceRow":780}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0780','Hydraulic cylinders','{"subcategory":"Hydraulics","itemKind":"GOODS","sourceRow":781}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0781','Hydraulic hoses','{"subcategory":"Hydraulics","itemKind":"GOODS","sourceRow":782}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0782','Hydraulic fittings','{"subcategory":"Hydraulics","itemKind":"GOODS","sourceRow":783}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0783','Hydraulic power packs','{"subcategory":"Hydraulics","itemKind":"GOODS","sourceRow":784}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0784','Air cylinders','{"subcategory":"Pneumatics","itemKind":"GOODS","sourceRow":785}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0785','Pneumatic valves','{"subcategory":"Pneumatics","itemKind":"GOODS","sourceRow":786}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0786','FRL units','{"subcategory":"Pneumatics","itemKind":"GOODS","sourceRow":787}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0787','Air tubing','{"subcategory":"Pneumatics","itemKind":"GOODS","sourceRow":788}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0788','Air compressors','{"subcategory":"Compressors","itemKind":"GOODS","sourceRow":789}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0789','Air receivers','{"subcategory":"Compressors","itemKind":"GOODS","sourceRow":790}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0790','Compressor filters','{"subcategory":"Compressors","itemKind":"GOODS","sourceRow":791}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0791','Air dryers','{"subcategory":"Compressors","itemKind":"GOODS","sourceRow":792}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0792','Centrifugal pumps','{"subcategory":"Pumps","itemKind":"GOODS","sourceRow":793}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0793','Submersible pumps','{"subcategory":"Pumps","itemKind":"GOODS","sourceRow":794}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0794','Dosing pumps','{"subcategory":"Pumps","itemKind":"GOODS","sourceRow":795}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0795','Vacuum pumps','{"subcategory":"Pumps","itemKind":"GOODS","sourceRow":796}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0796','Air filters','{"subcategory":"Industrial filtration","itemKind":"GOODS","sourceRow":797}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0797','Oil filters','{"subcategory":"Industrial filtration","itemKind":"GOODS","sourceRow":798}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0798','Dust collectors','{"subcategory":"Industrial filtration","itemKind":"GOODS","sourceRow":799}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0799','Filter cartridges','{"subcategory":"Industrial filtration","itemKind":"GOODS","sourceRow":800}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0800','Shafts','{"subcategory":"Metal components","itemKind":"GOODS","sourceRow":801}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0801','Flanges','{"subcategory":"Metal components","itemKind":"GOODS","sourceRow":802}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0802','Brackets','{"subcategory":"Metal components","itemKind":"GOODS","sourceRow":803}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0803','Machined parts','{"subcategory":"Metal components","itemKind":"GOODS","sourceRow":804}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0804','Fabricated assemblies','{"subcategory":"Metal components","itemKind":"GOODS","sourceRow":805}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0805','Cutting fluids','{"subcategory":"Workshop consumables","itemKind":"GOODS","sourceRow":806}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0806','Lubricants','{"subcategory":"Workshop consumables","itemKind":"GOODS","sourceRow":807}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0807','Welding consumables','{"subcategory":"Workshop consumables","itemKind":"GOODS","sourceRow":808}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0808','Cleaning solvents','{"subcategory":"Workshop consumables","itemKind":"GOODS","sourceRow":809}'::jsonb from app.commodity_categories where code='B2B_CAT_017' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0809','Cement','{"subcategory":"Cement and concrete","itemKind":"GOODS","sourceRow":810}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0810','Ready-mix concrete','{"subcategory":"Cement and concrete","itemKind":"GOODS","sourceRow":811}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0811','Concrete blocks','{"subcategory":"Cement and concrete","itemKind":"GOODS","sourceRow":812}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0812','Concrete admixtures','{"subcategory":"Cement and concrete","itemKind":"GOODS","sourceRow":813}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0813','TMT bars','{"subcategory":"Steel","itemKind":"GOODS","sourceRow":814}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0814','Structural steel','{"subcategory":"Steel","itemKind":"GOODS","sourceRow":815}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0815','Steel sheets','{"subcategory":"Steel","itemKind":"GOODS","sourceRow":816}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0816','Steel angles','{"subcategory":"Steel","itemKind":"GOODS","sourceRow":817}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0817','Steel channels','{"subcategory":"Steel","itemKind":"GOODS","sourceRow":818}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0818','Clay bricks','{"subcategory":"Bricks and masonry","itemKind":"GOODS","sourceRow":819}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0819','Fly-ash bricks','{"subcategory":"Bricks and masonry","itemKind":"GOODS","sourceRow":820}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0820','AAC blocks','{"subcategory":"Bricks and masonry","itemKind":"GOODS","sourceRow":821}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0821','Pavers','{"subcategory":"Bricks and masonry","itemKind":"GOODS","sourceRow":822}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0822','Sand','{"subcategory":"Aggregates","itemKind":"GOODS","sourceRow":823}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0823','Crushed stone','{"subcategory":"Aggregates","itemKind":"GOODS","sourceRow":824}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0824','Gravel','{"subcategory":"Aggregates","itemKind":"GOODS","sourceRow":825}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0825','Ceramic tiles','{"subcategory":"Tiles and flooring","itemKind":"GOODS","sourceRow":826}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0826','Vitrified tiles','{"subcategory":"Tiles and flooring","itemKind":"GOODS","sourceRow":827}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0827','Porcelain tiles','{"subcategory":"Tiles and flooring","itemKind":"GOODS","sourceRow":828}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0828','Natural stone','{"subcategory":"Tiles and flooring","itemKind":"GOODS","sourceRow":829}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0829','Metal roofing sheets','{"subcategory":"Roofing","itemKind":"GOODS","sourceRow":830}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0830','Roofing tiles','{"subcategory":"Roofing","itemKind":"GOODS","sourceRow":831}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0831','Polycarbonate sheets','{"subcategory":"Roofing","itemKind":"GOODS","sourceRow":832}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0832','Aluminium frames','{"subcategory":"Doors and windows","itemKind":"GOODS","sourceRow":833}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0833','uPVC frames','{"subcategory":"Doors and windows","itemKind":"GOODS","sourceRow":834}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0834','Wooden doors','{"subcategory":"Doors and windows","itemKind":"GOODS","sourceRow":835}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0835','Door and window hardware','{"subcategory":"Doors and windows","itemKind":"GOODS","sourceRow":836}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0836','PVC pipes','{"subcategory":"Plumbing","itemKind":"GOODS","sourceRow":837}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0837','CPVC pipes','{"subcategory":"Plumbing","itemKind":"GOODS","sourceRow":838}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0838','PPR pipes','{"subcategory":"Plumbing","itemKind":"GOODS","sourceRow":839}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0839','Taps','{"subcategory":"Plumbing","itemKind":"GOODS","sourceRow":840}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0840','Mixers','{"subcategory":"Plumbing","itemKind":"GOODS","sourceRow":841}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0841','Drains','{"subcategory":"Plumbing","itemKind":"GOODS","sourceRow":842}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0842','Waterproofing membranes','{"subcategory":"Waterproofing","itemKind":"GOODS","sourceRow":843}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0843','Waterproof coatings','{"subcategory":"Waterproofing","itemKind":"GOODS","sourceRow":844}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0844','Sealants','{"subcategory":"Waterproofing","itemKind":"GOODS","sourceRow":845}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0845','Protective chemicals','{"subcategory":"Waterproofing","itemKind":"GOODS","sourceRow":846}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0846','Interior paint','{"subcategory":"Paints and finishes","itemKind":"GOODS","sourceRow":847}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0847','Exterior paint','{"subcategory":"Paints and finishes","itemKind":"GOODS","sourceRow":848}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0848','Primers','{"subcategory":"Paints and finishes","itemKind":"GOODS","sourceRow":849}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0849','Wood coatings','{"subcategory":"Paints and finishes","itemKind":"GOODS","sourceRow":850}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0850','Wall putty','{"subcategory":"Paints and finishes","itemKind":"GOODS","sourceRow":851}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0851','Conduits','{"subcategory":"Electrical construction","itemKind":"GOODS","sourceRow":852}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0852','Switch boxes','{"subcategory":"Electrical construction","itemKind":"GOODS","sourceRow":853}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0853','Distribution boards','{"subcategory":"Electrical construction","itemKind":"GOODS","sourceRow":854}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0854','Cables','{"subcategory":"Electrical construction","itemKind":"GOODS","sourceRow":855}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0855','Thermal insulation','{"subcategory":"Insulation","itemKind":"GOODS","sourceRow":856}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0856','Acoustic panels','{"subcategory":"Insulation","itemKind":"GOODS","sourceRow":857}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0857','Insulation boards','{"subcategory":"Insulation","itemKind":"GOODS","sourceRow":858}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0858','Plywood','{"subcategory":"Boards and panels","itemKind":"GOODS","sourceRow":859}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0859','MDF','{"subcategory":"Boards and panels","itemKind":"GOODS","sourceRow":860}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0860','Gypsum boards','{"subcategory":"Boards and panels","itemKind":"GOODS","sourceRow":861}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0861','Cement boards','{"subcategory":"Boards and panels","itemKind":"GOODS","sourceRow":862}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0862','WPC panels','{"subcategory":"Boards and panels","itemKind":"GOODS","sourceRow":863}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0863','Hinges','{"subcategory":"Construction hardware","itemKind":"GOODS","sourceRow":864}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0864','Locks','{"subcategory":"Construction hardware","itemKind":"GOODS","sourceRow":865}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0865','Handles','{"subcategory":"Construction hardware","itemKind":"GOODS","sourceRow":866}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0866','Brackets','{"subcategory":"Construction hardware","itemKind":"GOODS","sourceRow":867}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0867','Scaffolding fittings','{"subcategory":"Construction hardware","itemKind":"GOODS","sourceRow":868}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0868','Safety helmets','{"subcategory":"Site safety","itemKind":"GOODS","sourceRow":869}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0869','Safety nets','{"subcategory":"Site safety","itemKind":"GOODS","sourceRow":870}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0870','Barriers','{"subcategory":"Site safety","itemKind":"GOODS","sourceRow":871}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0871','Reflective signs','{"subcategory":"Site safety","itemKind":"GOODS","sourceRow":872}'::jsonb from app.commodity_categories where code='B2B_CAT_018' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0872','Industrial acids','{"subcategory":"Industrial chemicals","itemKind":"GOODS","sourceRow":873}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0873','Industrial alkalis','{"subcategory":"Industrial chemicals","itemKind":"GOODS","sourceRow":874}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0874','Solvents','{"subcategory":"Industrial chemicals","itemKind":"GOODS","sourceRow":875}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0875','Industrial cleaning chemicals','{"subcategory":"Industrial chemicals","itemKind":"GOODS","sourceRow":876}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0876','Water treatment chemicals','{"subcategory":"Water treatment","itemKind":"GOODS","sourceRow":877}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0877','Filter media','{"subcategory":"Water treatment","itemKind":"GOODS","sourceRow":878}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0878','Dosing chemicals','{"subcategory":"Water treatment","itemKind":"GOODS","sourceRow":879}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0879','Testing reagents','{"subcategory":"Water treatment","itemKind":"GOODS","sourceRow":880}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0880','Resins','{"subcategory":"Paint chemicals","itemKind":"GOODS","sourceRow":881}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0881','Pigments','{"subcategory":"Paint chemicals","itemKind":"GOODS","sourceRow":882}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0882','Binders','{"subcategory":"Paint chemicals","itemKind":"GOODS","sourceRow":883}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0883','Paint additives','{"subcategory":"Paint chemicals","itemKind":"GOODS","sourceRow":884}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0884','Textile dyes','{"subcategory":"Dyes and pigments","itemKind":"GOODS","sourceRow":885}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0885','Printing inks','{"subcategory":"Dyes and pigments","itemKind":"GOODS","sourceRow":886}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0886','Colour pigments','{"subcategory":"Dyes and pigments","itemKind":"GOODS","sourceRow":887}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0887','Epoxy adhesives','{"subcategory":"Adhesives","itemKind":"GOODS","sourceRow":888}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0888','Industrial glue','{"subcategory":"Adhesives","itemKind":"GOODS","sourceRow":889}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0889','Hot-melt adhesives','{"subcategory":"Adhesives","itemKind":"GOODS","sourceRow":890}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0890','Silicone sealants','{"subcategory":"Sealants","itemKind":"GOODS","sourceRow":891}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0891','Polyurethane sealants','{"subcategory":"Sealants","itemKind":"GOODS","sourceRow":892}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0892','Thread sealants','{"subcategory":"Sealants","itemKind":"GOODS","sourceRow":893}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0893','Rubber additives','{"subcategory":"Rubber chemicals","itemKind":"GOODS","sourceRow":894}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0894','Curing agents','{"subcategory":"Rubber chemicals","itemKind":"GOODS","sourceRow":895}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0895','Processing aids','{"subcategory":"Rubber chemicals","itemKind":"GOODS","sourceRow":896}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0896','PVC resin','{"subcategory":"Plastic raw materials","itemKind":"GOODS","sourceRow":897}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0897','Polyethylene','{"subcategory":"Plastic raw materials","itemKind":"GOODS","sourceRow":898}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0898','Polypropylene','{"subcategory":"Plastic raw materials","itemKind":"GOODS","sourceRow":899}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0899','Engineering plastics','{"subcategory":"Plastic raw materials","itemKind":"GOODS","sourceRow":900}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0900','Laboratory reagents','{"subcategory":"Laboratory chemicals","itemKind":"GOODS","sourceRow":901}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0901','Laboratory solvents','{"subcategory":"Laboratory chemicals","itemKind":"GOODS","sourceRow":902}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0902','Analytical chemicals','{"subcategory":"Laboratory chemicals","itemKind":"GOODS","sourceRow":903}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0903','Fertilizer ingredients','{"subcategory":"Agricultural chemicals","itemKind":"GOODS","sourceRow":904}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0904','Pesticide formulations','{"subcategory":"Agricultural chemicals","itemKind":"GOODS","sourceRow":905}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0905','Crop treatment products','{"subcategory":"Agricultural chemicals","itemKind":"GOODS","sourceRow":906}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0906','Surfactants','{"subcategory":"Specialty chemicals","itemKind":"GOODS","sourceRow":907}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0907','Emulsifiers','{"subcategory":"Specialty chemicals","itemKind":"GOODS","sourceRow":908}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0908','Corrosion inhibitors','{"subcategory":"Specialty chemicals","itemKind":"GOODS","sourceRow":909}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0909','Industrial additives','{"subcategory":"Specialty chemicals","itemKind":"GOODS","sourceRow":910}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0910','Degreasers','{"subcategory":"Cleaning formulations","itemKind":"GOODS","sourceRow":911}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0911','Detergents','{"subcategory":"Cleaning formulations","itemKind":"GOODS","sourceRow":912}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0912','Descalers','{"subcategory":"Cleaning formulations","itemKind":"GOODS","sourceRow":913}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0913','Disinfectants','{"subcategory":"Cleaning formulations","itemKind":"GOODS","sourceRow":914}'::jsonb from app.commodity_categories where code='B2B_CAT_019' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0914','Pistons','{"subcategory":"Engine components","itemKind":"GOODS","sourceRow":915}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0915','Piston rings','{"subcategory":"Engine components","itemKind":"GOODS","sourceRow":916}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0916','Engine gaskets','{"subcategory":"Engine components","itemKind":"GOODS","sourceRow":917}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0917','Oil filters','{"subcategory":"Engine components","itemKind":"GOODS","sourceRow":918}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0918','Timing components','{"subcategory":"Engine components","itemKind":"GOODS","sourceRow":919}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0919','Clutch plates','{"subcategory":"Transmission","itemKind":"GOODS","sourceRow":920}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0920','Gears','{"subcategory":"Transmission","itemKind":"GOODS","sourceRow":921}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0921','Transmission parts','{"subcategory":"Transmission","itemKind":"GOODS","sourceRow":922}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0922','Drive shafts','{"subcategory":"Transmission","itemKind":"GOODS","sourceRow":923}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0923','Brake pads','{"subcategory":"Braking","itemKind":"GOODS","sourceRow":924}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0924','Brake discs','{"subcategory":"Braking","itemKind":"GOODS","sourceRow":925}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0925','Brake drums','{"subcategory":"Braking","itemKind":"GOODS","sourceRow":926}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0926','Master cylinders','{"subcategory":"Braking","itemKind":"GOODS","sourceRow":927}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0927','Shock absorbers','{"subcategory":"Suspension and steering","itemKind":"GOODS","sourceRow":928}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0928','Springs','{"subcategory":"Suspension and steering","itemKind":"GOODS","sourceRow":929}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0929','Ball joints','{"subcategory":"Suspension and steering","itemKind":"GOODS","sourceRow":930}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0930','Tie rods','{"subcategory":"Suspension and steering","itemKind":"GOODS","sourceRow":931}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0931','Vehicle batteries','{"subcategory":"Electrical","itemKind":"GOODS","sourceRow":932}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0932','Alternators','{"subcategory":"Electrical","itemKind":"GOODS","sourceRow":933}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0933','Starters','{"subcategory":"Electrical","itemKind":"GOODS","sourceRow":934}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0934','Wiring harnesses','{"subcategory":"Electrical","itemKind":"GOODS","sourceRow":935}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0935','Vehicle sensors','{"subcategory":"Electrical","itemKind":"GOODS","sourceRow":936}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0936','Radiators','{"subcategory":"Cooling","itemKind":"GOODS","sourceRow":937}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0937','Cooling fans','{"subcategory":"Cooling","itemKind":"GOODS","sourceRow":938}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0938','Thermostats','{"subcategory":"Cooling","itemKind":"GOODS","sourceRow":939}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0939','Coolant hoses','{"subcategory":"Cooling","itemKind":"GOODS","sourceRow":940}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0940','Bumpers','{"subcategory":"Body parts","itemKind":"GOODS","sourceRow":941}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0941','Mirrors','{"subcategory":"Body parts","itemKind":"GOODS","sourceRow":942}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0942','Vehicle lights','{"subcategory":"Body parts","itemKind":"GOODS","sourceRow":943}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0943','Grilles','{"subcategory":"Body parts","itemKind":"GOODS","sourceRow":944}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0944','Body panels','{"subcategory":"Body parts","itemKind":"GOODS","sourceRow":945}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0945','Tyres','{"subcategory":"Tyres and wheels","itemKind":"GOODS","sourceRow":946}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0946','Inner tubes','{"subcategory":"Tyres and wheels","itemKind":"GOODS","sourceRow":947}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0947','Rims','{"subcategory":"Tyres and wheels","itemKind":"GOODS","sourceRow":948}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0948','Wheel weights','{"subcategory":"Tyres and wheels","itemKind":"GOODS","sourceRow":949}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0949','Engine oils','{"subcategory":"Lubricants","itemKind":"GOODS","sourceRow":950}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0950','Gear oils','{"subcategory":"Lubricants","itemKind":"GOODS","sourceRow":951}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0951','Greases','{"subcategory":"Lubricants","itemKind":"GOODS","sourceRow":952}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0952','Coolant fluids','{"subcategory":"Lubricants","itemKind":"GOODS","sourceRow":953}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0953','Helmets','{"subcategory":"Two-wheeler accessories","itemKind":"GOODS","sourceRow":954}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0954','Mirrors','{"subcategory":"Two-wheeler accessories","itemKind":"GOODS","sourceRow":955}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0955','Grips','{"subcategory":"Two-wheeler accessories","itemKind":"GOODS","sourceRow":956}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0956','Seat covers','{"subcategory":"Two-wheeler accessories","itemKind":"GOODS","sourceRow":957}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0957','Luggage racks','{"subcategory":"Two-wheeler accessories","itemKind":"GOODS","sourceRow":958}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0958','Dash cameras','{"subcategory":"Vehicle electronics","itemKind":"GOODS","sourceRow":959}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0959','Parking sensors','{"subcategory":"Vehicle electronics","itemKind":"GOODS","sourceRow":960}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0960','GPS trackers','{"subcategory":"Vehicle electronics","itemKind":"GOODS","sourceRow":961}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0961','Infotainment systems','{"subcategory":"Vehicle electronics","itemKind":"GOODS","sourceRow":962}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0962','Vehicle jacks','{"subcategory":"Maintenance equipment","itemKind":"GOODS","sourceRow":963}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0963','Vehicle lifts','{"subcategory":"Maintenance equipment","itemKind":"GOODS","sourceRow":964}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0964','Tyre changers','{"subcategory":"Maintenance equipment","itemKind":"GOODS","sourceRow":965}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0965','Diagnostic scanners','{"subcategory":"Maintenance equipment","itemKind":"GOODS","sourceRow":966}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0966','Truck filters','{"subcategory":"Commercial vehicle parts","itemKind":"GOODS","sourceRow":967}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0967','Trailer components','{"subcategory":"Commercial vehicle parts","itemKind":"GOODS","sourceRow":968}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0968','Air-brake parts','{"subcategory":"Commercial vehicle parts","itemKind":"GOODS","sourceRow":969}'::jsonb from app.commodity_categories where code='B2B_CAT_020' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0969','Medical gloves','{"subcategory":"Disposable medical supplies","itemKind":"GOODS","sourceRow":970}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0970','Medical masks','{"subcategory":"Disposable medical supplies","itemKind":"GOODS","sourceRow":971}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0971','Medical gowns','{"subcategory":"Disposable medical supplies","itemKind":"GOODS","sourceRow":972}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0972','Medical caps','{"subcategory":"Disposable medical supplies","itemKind":"GOODS","sourceRow":973}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0973','Shoe covers','{"subcategory":"Disposable medical supplies","itemKind":"GOODS","sourceRow":974}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0974','Hospital beds','{"subcategory":"Patient care","itemKind":"GOODS","sourceRow":975}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0975','Wheelchairs','{"subcategory":"Patient care","itemKind":"GOODS","sourceRow":976}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0976','Walkers','{"subcategory":"Patient care","itemKind":"GOODS","sourceRow":977}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0977','Bedside tables','{"subcategory":"Patient care","itemKind":"GOODS","sourceRow":978}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0978','Blood pressure monitors','{"subcategory":"Diagnostic equipment","itemKind":"GOODS","sourceRow":979}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0979','Thermometers','{"subcategory":"Diagnostic equipment","itemKind":"GOODS","sourceRow":980}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0980','Pulse oximeters','{"subcategory":"Diagnostic equipment","itemKind":"GOODS","sourceRow":981}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0981','Centrifuges','{"subcategory":"Laboratory equipment","itemKind":"GOODS","sourceRow":982}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0982','Microscopes','{"subcategory":"Laboratory equipment","itemKind":"GOODS","sourceRow":983}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0983','Pipettes','{"subcategory":"Laboratory equipment","itemKind":"GOODS","sourceRow":984}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0984','Sample racks','{"subcategory":"Laboratory equipment","itemKind":"GOODS","sourceRow":985}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0985','Syringes','{"subcategory":"Medical disposables","itemKind":"GOODS","sourceRow":986}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0986','Specimen containers','{"subcategory":"Medical disposables","itemKind":"GOODS","sourceRow":987}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0987','Medical tubing','{"subcategory":"Medical disposables","itemKind":"GOODS","sourceRow":988}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0988','Surgical instruments','{"subcategory":"Surgical equipment","itemKind":"GOODS","sourceRow":989}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0989','Instrument trays','{"subcategory":"Surgical equipment","itemKind":"GOODS","sourceRow":990}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0990','Sterilization supplies','{"subcategory":"Surgical equipment","itemKind":"GOODS","sourceRow":991}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0991','Examination tables','{"subcategory":"Hospital furniture","itemKind":"GOODS","sourceRow":992}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0992','Treatment trolleys','{"subcategory":"Hospital furniture","itemKind":"GOODS","sourceRow":993}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0993','Medical cabinets','{"subcategory":"Hospital furniture","itemKind":"GOODS","sourceRow":994}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0994','Ultrasound equipment','{"subcategory":"Imaging equipment","itemKind":"GOODS","sourceRow":995}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0995','X-ray systems','{"subcategory":"Imaging equipment","itemKind":"GOODS","sourceRow":996}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0996','Imaging accessories','{"subcategory":"Imaging equipment","itemKind":"GOODS","sourceRow":997}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0997','Dental instruments','{"subcategory":"Dental supplies","itemKind":"GOODS","sourceRow":998}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0998','Dental consumables','{"subcategory":"Dental supplies","itemKind":"GOODS","sourceRow":999}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_0999','Dental chairs','{"subcategory":"Dental supplies","itemKind":"GOODS","sourceRow":1000}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1000','Dental sterilizers','{"subcategory":"Dental supplies","itemKind":"GOODS","sourceRow":1001}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1001','Braces','{"subcategory":"Rehabilitation","itemKind":"GOODS","sourceRow":1002}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1002','Supports','{"subcategory":"Rehabilitation","itemKind":"GOODS","sourceRow":1003}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1003','Mobility aids','{"subcategory":"Rehabilitation","itemKind":"GOODS","sourceRow":1004}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1004','Therapy equipment','{"subcategory":"Rehabilitation","itemKind":"GOODS","sourceRow":1005}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1005','Medical waste containers','{"subcategory":"Hospital operations","itemKind":"GOODS","sourceRow":1006}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1006','Hospital linen','{"subcategory":"Hospital operations","itemKind":"GOODS","sourceRow":1007}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1007','Hospital cleaning products','{"subcategory":"Hospital operations","itemKind":"GOODS","sourceRow":1008}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1008','Medical storage systems','{"subcategory":"Hospital operations","itemKind":"GOODS","sourceRow":1009}'::jsonb from app.commodity_categories where code='B2B_CAT_021' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1009','Prescription drug products','{"subcategory":"Prescription medicines","itemKind":"GOODS","sourceRow":1010}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1010','Generic medicine formulations','{"subcategory":"Prescription medicines","itemKind":"GOODS","sourceRow":1011}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1011','Approved non-prescription medicines','{"subcategory":"Over-the-counter medicines","itemKind":"GOODS","sourceRow":1012}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1012','Specialised nutritional products','{"subcategory":"Medical nutrition","itemKind":"GOODS","sourceRow":1013}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1013','Clinical nutrition supplies','{"subcategory":"Medical nutrition","itemKind":"GOODS","sourceRow":1014}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1014','Bandages','{"subcategory":"Healthcare consumables","itemKind":"GOODS","sourceRow":1015}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1015','Dressings','{"subcategory":"Healthcare consumables","itemKind":"GOODS","sourceRow":1016}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1016','First-aid supplies','{"subcategory":"Healthcare consumables","itemKind":"GOODS","sourceRow":1017}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1017','Nebulisers','{"subcategory":"Medical equipment","itemKind":"GOODS","sourceRow":1018}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1018','Glucose meters','{"subcategory":"Medical equipment","itemKind":"GOODS","sourceRow":1019}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1019','Monitoring equipment','{"subcategory":"Medical equipment","itemKind":"GOODS","sourceRow":1020}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1020','Active pharmaceutical ingredients','{"subcategory":"Pharmaceutical raw materials","itemKind":"GOODS","sourceRow":1021}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1021','Pharmaceutical excipients','{"subcategory":"Pharmaceutical raw materials","itemKind":"GOODS","sourceRow":1022}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1022','Medicine racks','{"subcategory":"Pharmacy storage","itemKind":"GOODS","sourceRow":1023}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1023','Cold-chain equipment','{"subcategory":"Pharmacy storage","itemKind":"GOODS","sourceRow":1024}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1024','Temperature monitors','{"subcategory":"Pharmacy storage","itemKind":"GOODS","sourceRow":1025}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1025','Blister packs','{"subcategory":"Packaging","itemKind":"GOODS","sourceRow":1026}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1026','Medicine bottles','{"subcategory":"Packaging","itemKind":"GOODS","sourceRow":1027}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1027','Pharmaceutical labels','{"subcategory":"Packaging","itemKind":"GOODS","sourceRow":1028}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1028','Licensed Ayurvedic formulations','{"subcategory":"Traditional medicine","itemKind":"GOODS","sourceRow":1029}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1029','Licensed traditional medicine formulations','{"subcategory":"Traditional medicine","itemKind":"GOODS","sourceRow":1030}'::jsonb from app.commodity_categories where code='B2B_CAT_022' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1030','Beakers','{"subcategory":"Glassware","itemKind":"GOODS","sourceRow":1031}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1031','Flasks','{"subcategory":"Glassware","itemKind":"GOODS","sourceRow":1032}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1032','Measuring cylinders','{"subcategory":"Glassware","itemKind":"GOODS","sourceRow":1033}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1033','Test tubes','{"subcategory":"Glassware","itemKind":"GOODS","sourceRow":1034}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1034','Pipettes','{"subcategory":"Liquid handling","itemKind":"GOODS","sourceRow":1035}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1035','Burettes','{"subcategory":"Liquid handling","itemKind":"GOODS","sourceRow":1036}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1036','Dispensers','{"subcategory":"Liquid handling","itemKind":"GOODS","sourceRow":1037}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1037','Micropipettes','{"subcategory":"Liquid handling","itemKind":"GOODS","sourceRow":1038}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1038','Balances','{"subcategory":"Measurement","itemKind":"GOODS","sourceRow":1039}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1039','pH meters','{"subcategory":"Measurement","itemKind":"GOODS","sourceRow":1040}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1040','Conductivity meters','{"subcategory":"Measurement","itemKind":"GOODS","sourceRow":1041}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1041','Laboratory thermometers','{"subcategory":"Measurement","itemKind":"GOODS","sourceRow":1042}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1042','Spectrometers','{"subcategory":"Testing instruments","itemKind":"GOODS","sourceRow":1043}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1043','Moisture analysers','{"subcategory":"Testing instruments","itemKind":"GOODS","sourceRow":1044}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1044','Hardness testers','{"subcategory":"Testing instruments","itemKind":"GOODS","sourceRow":1045}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1045','Centrifuges','{"subcategory":"Sample preparation","itemKind":"GOODS","sourceRow":1046}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1046','Mixers','{"subcategory":"Sample preparation","itemKind":"GOODS","sourceRow":1047}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1047','Homogenisers','{"subcategory":"Sample preparation","itemKind":"GOODS","sourceRow":1048}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1048','Grinders','{"subcategory":"Sample preparation","itemKind":"GOODS","sourceRow":1049}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1049','Microscopes','{"subcategory":"Microscopy","itemKind":"GOODS","sourceRow":1050}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1050','Microscope slides','{"subcategory":"Microscopy","itemKind":"GOODS","sourceRow":1051}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1051','Cover slips','{"subcategory":"Microscopy","itemKind":"GOODS","sourceRow":1052}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1052','Microscope lenses','{"subcategory":"Microscopy","itemKind":"GOODS","sourceRow":1053}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1053','Vials','{"subcategory":"Laboratory consumables","itemKind":"GOODS","sourceRow":1054}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1054','Tubes','{"subcategory":"Laboratory consumables","itemKind":"GOODS","sourceRow":1055}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1055','Filters','{"subcategory":"Laboratory consumables","itemKind":"GOODS","sourceRow":1056}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1056','Laboratory gloves','{"subcategory":"Laboratory consumables","itemKind":"GOODS","sourceRow":1057}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1057','Sample containers','{"subcategory":"Laboratory consumables","itemKind":"GOODS","sourceRow":1058}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1058','Water testing kits','{"subcategory":"Environmental testing","itemKind":"GOODS","sourceRow":1059}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1059','Air monitors','{"subcategory":"Environmental testing","itemKind":"GOODS","sourceRow":1060}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1060','Soil testing instruments','{"subcategory":"Environmental testing","itemKind":"GOODS","sourceRow":1061}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1061','Reference standards','{"subcategory":"Calibration","itemKind":"GOODS","sourceRow":1062}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1062','Calibration weights','{"subcategory":"Calibration","itemKind":"GOODS","sourceRow":1063}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1063','Certified instruments','{"subcategory":"Calibration","itemKind":"GOODS","sourceRow":1064}'::jsonb from app.commodity_categories where code='B2B_CAT_023' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1064','Safety helmets','{"subcategory":"Head protection","itemKind":"GOODS","sourceRow":1065}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1065','Bump caps','{"subcategory":"Head protection","itemKind":"GOODS","sourceRow":1066}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1066','Helmet accessories','{"subcategory":"Head protection","itemKind":"GOODS","sourceRow":1067}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1067','Safety glasses','{"subcategory":"Eye and face protection","itemKind":"GOODS","sourceRow":1068}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1068','Safety goggles','{"subcategory":"Eye and face protection","itemKind":"GOODS","sourceRow":1069}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1069','Face shields','{"subcategory":"Eye and face protection","itemKind":"GOODS","sourceRow":1070}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1070','Welding masks','{"subcategory":"Eye and face protection","itemKind":"GOODS","sourceRow":1071}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1071','Earplugs','{"subcategory":"Hearing protection","itemKind":"GOODS","sourceRow":1072}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1072','Earmuffs','{"subcategory":"Hearing protection","itemKind":"GOODS","sourceRow":1073}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1073','Nitrile gloves','{"subcategory":"Hand protection","itemKind":"GOODS","sourceRow":1074}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1074','Cut-resistant gloves','{"subcategory":"Hand protection","itemKind":"GOODS","sourceRow":1075}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1075','Welding gloves','{"subcategory":"Hand protection","itemKind":"GOODS","sourceRow":1076}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1076','Safety shoes','{"subcategory":"Foot protection","itemKind":"GOODS","sourceRow":1077}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1077','Gumboots','{"subcategory":"Foot protection","itemKind":"GOODS","sourceRow":1078}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1078','Protective footwear','{"subcategory":"Foot protection","itemKind":"GOODS","sourceRow":1079}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1079','Dust masks','{"subcategory":"Respiratory protection","itemKind":"GOODS","sourceRow":1080}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1080','Respirators','{"subcategory":"Respiratory protection","itemKind":"GOODS","sourceRow":1081}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1081','Replacement filters','{"subcategory":"Respiratory protection","itemKind":"GOODS","sourceRow":1082}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1082','Safety harnesses','{"subcategory":"Fall protection","itemKind":"GOODS","sourceRow":1083}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1083','Lifelines','{"subcategory":"Fall protection","itemKind":"GOODS","sourceRow":1084}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1084','Lanyards','{"subcategory":"Fall protection","itemKind":"GOODS","sourceRow":1085}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1085','Fire extinguishers','{"subcategory":"Fire safety","itemKind":"GOODS","sourceRow":1086}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1086','Fire blankets','{"subcategory":"Fire safety","itemKind":"GOODS","sourceRow":1087}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1087','Fire alarms','{"subcategory":"Fire safety","itemKind":"GOODS","sourceRow":1088}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1088','Fire hoses','{"subcategory":"Fire safety","itemKind":"GOODS","sourceRow":1089}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1089','Traffic cones','{"subcategory":"Road and site safety","itemKind":"GOODS","sourceRow":1090}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1090','Barricades','{"subcategory":"Road and site safety","itemKind":"GOODS","sourceRow":1091}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1091','Reflective vests','{"subcategory":"Road and site safety","itemKind":"GOODS","sourceRow":1092}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1092','Warning signs','{"subcategory":"Road and site safety","itemKind":"GOODS","sourceRow":1093}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1093','First-aid kits','{"subcategory":"Emergency supplies","itemKind":"GOODS","sourceRow":1094}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1094','Emergency lights','{"subcategory":"Emergency supplies","itemKind":"GOODS","sourceRow":1095}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1095','Evacuation equipment','{"subcategory":"Emergency supplies","itemKind":"GOODS","sourceRow":1096}'::jsonb from app.commodity_categories where code='B2B_CAT_024' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1096','Pens','{"subcategory":"Writing supplies","itemKind":"GOODS","sourceRow":1097}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1097','Pencils','{"subcategory":"Writing supplies","itemKind":"GOODS","sourceRow":1098}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1098','Markers','{"subcategory":"Writing supplies","itemKind":"GOODS","sourceRow":1099}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1099','Highlighters','{"subcategory":"Writing supplies","itemKind":"GOODS","sourceRow":1100}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1100','Notebooks','{"subcategory":"Paper products","itemKind":"GOODS","sourceRow":1101}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1101','Registers','{"subcategory":"Paper products","itemKind":"GOODS","sourceRow":1102}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1102','Printer paper','{"subcategory":"Paper products","itemKind":"GOODS","sourceRow":1103}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1103','Envelopes','{"subcategory":"Paper products","itemKind":"GOODS","sourceRow":1104}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1104','Folders','{"subcategory":"Filing","itemKind":"GOODS","sourceRow":1105}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1105','Binders','{"subcategory":"Filing","itemKind":"GOODS","sourceRow":1106}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1106','Document sleeves','{"subcategory":"Filing","itemKind":"GOODS","sourceRow":1107}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1107','Archive boxes','{"subcategory":"Filing","itemKind":"GOODS","sourceRow":1108}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1108','Staplers','{"subcategory":"Desk accessories","itemKind":"GOODS","sourceRow":1109}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1109','Hole punches','{"subcategory":"Desk accessories","itemKind":"GOODS","sourceRow":1110}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1110','Tape dispensers','{"subcategory":"Desk accessories","itemKind":"GOODS","sourceRow":1111}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1111','Desk organizers','{"subcategory":"Desk accessories","itemKind":"GOODS","sourceRow":1112}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1112','Toner cartridges','{"subcategory":"Printing supplies","itemKind":"GOODS","sourceRow":1113}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1113','Ink cartridges','{"subcategory":"Printing supplies","itemKind":"GOODS","sourceRow":1114}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1114','Printer labels','{"subcategory":"Printing supplies","itemKind":"GOODS","sourceRow":1115}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1115','Printer ribbons','{"subcategory":"Printing supplies","itemKind":"GOODS","sourceRow":1116}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1116','Paper shredders','{"subcategory":"Office equipment","itemKind":"GOODS","sourceRow":1117}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1117','Laminators','{"subcategory":"Office equipment","itemKind":"GOODS","sourceRow":1118}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1118','Binding machines','{"subcategory":"Office equipment","itemKind":"GOODS","sourceRow":1119}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1119','Calculators','{"subcategory":"Office equipment","itemKind":"GOODS","sourceRow":1120}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1120','Geometry boxes','{"subcategory":"School supplies","itemKind":"GOODS","sourceRow":1121}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1121','Art supplies','{"subcategory":"School supplies","itemKind":"GOODS","sourceRow":1122}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1122','School bags','{"subcategory":"School supplies","itemKind":"GOODS","sourceRow":1123}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1123','Whiteboards','{"subcategory":"Presentation","itemKind":"GOODS","sourceRow":1124}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1124','Whiteboard markers','{"subcategory":"Presentation","itemKind":"GOODS","sourceRow":1125}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1125','Projectors','{"subcategory":"Presentation","itemKind":"GOODS","sourceRow":1126}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1126','Display boards','{"subcategory":"Presentation","itemKind":"GOODS","sourceRow":1127}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1127','ID cards','{"subcategory":"Corporate supplies","itemKind":"GOODS","sourceRow":1128}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1128','Lanyards','{"subcategory":"Corporate supplies","itemKind":"GOODS","sourceRow":1129}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1129','Branded stationery','{"subcategory":"Corporate supplies","itemKind":"GOODS","sourceRow":1130}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1130','Promotional gifts','{"subcategory":"Corporate supplies","itemKind":"GOODS","sourceRow":1131}'::jsonb from app.commodity_categories where code='B2B_CAT_025' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1131','Mugs','{"subcategory":"Corporate gifts","itemKind":"GOODS","sourceRow":1132}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1132','Pens','{"subcategory":"Corporate gifts","itemKind":"GOODS","sourceRow":1133}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1133','Diaries','{"subcategory":"Corporate gifts","itemKind":"GOODS","sourceRow":1134}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1134','Awards','{"subcategory":"Corporate gifts","itemKind":"GOODS","sourceRow":1135}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1135','Branded merchandise','{"subcategory":"Corporate gifts","itemKind":"GOODS","sourceRow":1136}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1136','Decorative lights','{"subcategory":"Festival products","itemKind":"GOODS","sourceRow":1137}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1137','Festival ornaments','{"subcategory":"Festival products","itemKind":"GOODS","sourceRow":1138}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1138','Gift packaging','{"subcategory":"Festival products","itemKind":"GOODS","sourceRow":1139}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1139','Wooden crafts','{"subcategory":"Handicrafts","itemKind":"GOODS","sourceRow":1140}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1140','Metal crafts','{"subcategory":"Handicrafts","itemKind":"GOODS","sourceRow":1141}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1141','Pottery','{"subcategory":"Handicrafts","itemKind":"GOODS","sourceRow":1142}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1142','Handloom products','{"subcategory":"Handicrafts","itemKind":"GOODS","sourceRow":1143}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1143','Wall art','{"subcategory":"Home décor","itemKind":"GOODS","sourceRow":1144}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1144','Sculptures','{"subcategory":"Home décor","itemKind":"GOODS","sourceRow":1145}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1145','Decorative trays','{"subcategory":"Home décor","itemKind":"GOODS","sourceRow":1146}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1146','Figurines','{"subcategory":"Home décor","itemKind":"GOODS","sourceRow":1147}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1147','Artificial bouquets','{"subcategory":"Artificial flowers","itemKind":"GOODS","sourceRow":1148}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1148','Artificial garlands','{"subcategory":"Artificial flowers","itemKind":"GOODS","sourceRow":1149}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1149','Floral arrangements','{"subcategory":"Artificial flowers","itemKind":"GOODS","sourceRow":1150}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1150','Banners','{"subcategory":"Event supplies","itemKind":"GOODS","sourceRow":1151}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1151','Table décor','{"subcategory":"Event supplies","itemKind":"GOODS","sourceRow":1152}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1152','Event backdrops','{"subcategory":"Event supplies","itemKind":"GOODS","sourceRow":1153}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1153','Display stands','{"subcategory":"Event supplies","itemKind":"GOODS","sourceRow":1154}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1154','Beads','{"subcategory":"Craft materials","itemKind":"GOODS","sourceRow":1155}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1155','Craft paints','{"subcategory":"Craft materials","itemKind":"GOODS","sourceRow":1156}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1156','Craft paper','{"subcategory":"Craft materials","itemKind":"GOODS","sourceRow":1157}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1157','Ribbons','{"subcategory":"Craft materials","itemKind":"GOODS","sourceRow":1158}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1158','Craft glue','{"subcategory":"Craft materials","itemKind":"GOODS","sourceRow":1159}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1159','Craft tools','{"subcategory":"Craft materials","itemKind":"GOODS","sourceRow":1160}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1160','Engraved gifts','{"subcategory":"Personalised products","itemKind":"GOODS","sourceRow":1161}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1161','Printed merchandise','{"subcategory":"Personalised products","itemKind":"GOODS","sourceRow":1162}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1162','Customised trophies','{"subcategory":"Personalised products","itemKind":"GOODS","sourceRow":1163}'::jsonb from app.commodity_categories where code='B2B_CAT_026' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1163','Footballs','{"subcategory":"Team sports","itemKind":"GOODS","sourceRow":1164}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1164','Cricket bats','{"subcategory":"Team sports","itemKind":"GOODS","sourceRow":1165}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1165','Cricket balls','{"subcategory":"Team sports","itemKind":"GOODS","sourceRow":1166}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1166','Stumps','{"subcategory":"Team sports","itemKind":"GOODS","sourceRow":1167}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1167','Sports jerseys','{"subcategory":"Team sports","itemKind":"GOODS","sourceRow":1168}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1168','Badminton rackets','{"subcategory":"Racket sports","itemKind":"GOODS","sourceRow":1169}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1169','Shuttlecocks','{"subcategory":"Racket sports","itemKind":"GOODS","sourceRow":1170}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1170','Tennis balls','{"subcategory":"Racket sports","itemKind":"GOODS","sourceRow":1171}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1171','Table tennis equipment','{"subcategory":"Racket sports","itemKind":"GOODS","sourceRow":1172}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1172','Dumbbells','{"subcategory":"Fitness","itemKind":"GOODS","sourceRow":1173}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1173','Resistance bands','{"subcategory":"Fitness","itemKind":"GOODS","sourceRow":1174}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1174','Yoga mats','{"subcategory":"Fitness","itemKind":"GOODS","sourceRow":1175}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1175','Weight benches','{"subcategory":"Fitness","itemKind":"GOODS","sourceRow":1176}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1176','Treadmills','{"subcategory":"Gym equipment","itemKind":"GOODS","sourceRow":1177}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1177','Exercise bikes','{"subcategory":"Gym equipment","itemKind":"GOODS","sourceRow":1178}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1178','Weight machines','{"subcategory":"Gym equipment","itemKind":"GOODS","sourceRow":1179}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1179','Camping tents','{"subcategory":"Outdoor recreation","itemKind":"GOODS","sourceRow":1180}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1180','Trekking poles','{"subcategory":"Outdoor recreation","itemKind":"GOODS","sourceRow":1181}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1181','Sleeping bags','{"subcategory":"Outdoor recreation","itemKind":"GOODS","sourceRow":1182}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1182','Bicycle helmets','{"subcategory":"Cycling","itemKind":"GOODS","sourceRow":1183}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1183','Bicycle pumps','{"subcategory":"Cycling","itemKind":"GOODS","sourceRow":1184}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1184','Bicycle lights','{"subcategory":"Cycling","itemKind":"GOODS","sourceRow":1185}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1185','Bicycle locks','{"subcategory":"Cycling","itemKind":"GOODS","sourceRow":1186}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1186','Repair kits','{"subcategory":"Cycling","itemKind":"GOODS","sourceRow":1187}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1187','Educational toys','{"subcategory":"Toys","itemKind":"GOODS","sourceRow":1188}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1188','Building blocks','{"subcategory":"Toys","itemKind":"GOODS","sourceRow":1189}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1189','Dolls','{"subcategory":"Toys","itemKind":"GOODS","sourceRow":1190}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1190','Puzzles','{"subcategory":"Toys","itemKind":"GOODS","sourceRow":1191}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1191','Remote-controlled toys','{"subcategory":"Electronic toys","itemKind":"GOODS","sourceRow":1192}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1192','Battery-operated toys','{"subcategory":"Electronic toys","itemKind":"GOODS","sourceRow":1193}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1193','Slides','{"subcategory":"Playground equipment","itemKind":"GOODS","sourceRow":1194}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1194','Swings','{"subcategory":"Playground equipment","itemKind":"GOODS","sourceRow":1195}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1195','Climbing frames','{"subcategory":"Playground equipment","itemKind":"GOODS","sourceRow":1196}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1196','Sports gloves','{"subcategory":"Sports accessories","itemKind":"GOODS","sourceRow":1197}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1197','Protective guards','{"subcategory":"Sports accessories","itemKind":"GOODS","sourceRow":1198}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1198','Training cones','{"subcategory":"Sports accessories","itemKind":"GOODS","sourceRow":1199}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1199','Sports nets','{"subcategory":"Sports accessories","itemKind":"GOODS","sourceRow":1200}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1200','Whistles','{"subcategory":"Sports accessories","itemKind":"GOODS","sourceRow":1201}'::jsonb from app.commodity_categories where code='B2B_CAT_027' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1201','Tote bags','{"subcategory":"Everyday bags","itemKind":"GOODS","sourceRow":1202}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1202','Handbags','{"subcategory":"Everyday bags","itemKind":"GOODS","sourceRow":1203}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1203','Sling bags','{"subcategory":"Everyday bags","itemKind":"GOODS","sourceRow":1204}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1204','Laptop bags','{"subcategory":"Business bags","itemKind":"GOODS","sourceRow":1205}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1205','Briefcases','{"subcategory":"Business bags","itemKind":"GOODS","sourceRow":1206}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1206','Document bags','{"subcategory":"Business bags","itemKind":"GOODS","sourceRow":1207}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1207','Suitcases','{"subcategory":"Travel","itemKind":"GOODS","sourceRow":1208}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1208','Duffel bags','{"subcategory":"Travel","itemKind":"GOODS","sourceRow":1209}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1209','Backpacks','{"subcategory":"Travel","itemKind":"GOODS","sourceRow":1210}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1210','Travel organisers','{"subcategory":"Travel","itemKind":"GOODS","sourceRow":1211}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1211','School backpacks','{"subcategory":"School bags","itemKind":"GOODS","sourceRow":1212}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1212','Lunch bags','{"subcategory":"School bags","itemKind":"GOODS","sourceRow":1213}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1213','Pencil cases','{"subcategory":"School bags","itemKind":"GOODS","sourceRow":1214}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1214','Tool bags','{"subcategory":"Industrial bags","itemKind":"GOODS","sourceRow":1215}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1215','Equipment cases','{"subcategory":"Industrial bags","itemKind":"GOODS","sourceRow":1216}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1216','Protective carrying bags','{"subcategory":"Industrial bags","itemKind":"GOODS","sourceRow":1217}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1217','Wallets','{"subcategory":"Leather goods","itemKind":"GOODS","sourceRow":1218}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1218','Belts','{"subcategory":"Leather goods","itemKind":"GOODS","sourceRow":1219}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1219','Cardholders','{"subcategory":"Leather goods","itemKind":"GOODS","sourceRow":1220}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1220','Purses','{"subcategory":"Leather goods","itemKind":"GOODS","sourceRow":1221}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1221','Shopping bags','{"subcategory":"Packaging bags","itemKind":"GOODS","sourceRow":1222}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1222','Reusable bags','{"subcategory":"Packaging bags","itemKind":"GOODS","sourceRow":1223}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1223','Drawstring bags','{"subcategory":"Packaging bags","itemKind":"GOODS","sourceRow":1224}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1224','Zippers','{"subcategory":"Bag components","itemKind":"GOODS","sourceRow":1225}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1225','Buckles','{"subcategory":"Bag components","itemKind":"GOODS","sourceRow":1226}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1226','Straps','{"subcategory":"Bag components","itemKind":"GOODS","sourceRow":1227}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1227','Handles','{"subcategory":"Bag components","itemKind":"GOODS","sourceRow":1228}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1228','Hooks','{"subcategory":"Bag components","itemKind":"GOODS","sourceRow":1229}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1229','Lining materials','{"subcategory":"Bag components","itemKind":"GOODS","sourceRow":1230}'::jsonb from app.commodity_categories where code='B2B_CAT_028' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1230','Solar panels','{"subcategory":"Solar generation","itemKind":"GOODS","sourceRow":1231}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1231','Mounting rails','{"subcategory":"Solar generation","itemKind":"GOODS","sourceRow":1232}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1232','Solar junction boxes','{"subcategory":"Solar generation","itemKind":"GOODS","sourceRow":1233}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1233','Grid-tied inverters','{"subcategory":"Solar conversion","itemKind":"GOODS","sourceRow":1234}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1234','Hybrid inverters','{"subcategory":"Solar conversion","itemKind":"GOODS","sourceRow":1235}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1235','Off-grid inverters','{"subcategory":"Solar conversion","itemKind":"GOODS","sourceRow":1236}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1236','Energy storage batteries','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":1237}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1237','Battery management systems','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":1238}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1238','Battery enclosures','{"subcategory":"Storage","itemKind":"GOODS","sourceRow":1239}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1239','DC cables','{"subcategory":"Solar installation","itemKind":"GOODS","sourceRow":1240}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1240','Solar connectors','{"subcategory":"Solar installation","itemKind":"GOODS","sourceRow":1241}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1241','Solar fuses','{"subcategory":"Solar installation","itemKind":"GOODS","sourceRow":1242}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1242','Solar isolators','{"subcategory":"Solar installation","itemKind":"GOODS","sourceRow":1243}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1243','Solar streetlights','{"subcategory":"Solar lighting","itemKind":"GOODS","sourceRow":1244}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1244','Solar garden lights','{"subcategory":"Solar lighting","itemKind":"GOODS","sourceRow":1245}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1245','Solar floodlights','{"subcategory":"Solar lighting","itemKind":"GOODS","sourceRow":1246}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1246','Smart meters','{"subcategory":"Energy monitoring","itemKind":"GOODS","sourceRow":1247}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1247','Energy meters','{"subcategory":"Energy monitoring","itemKind":"GOODS","sourceRow":1248}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1248','Monitoring gateways','{"subcategory":"Energy monitoring","itemKind":"GOODS","sourceRow":1249}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1249','Small wind turbines','{"subcategory":"Wind equipment","itemKind":"GOODS","sourceRow":1250}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1250','Wind controllers','{"subcategory":"Wind equipment","itemKind":"GOODS","sourceRow":1251}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1251','Wind turbine components','{"subcategory":"Wind equipment","itemKind":"GOODS","sourceRow":1252}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1252','LED lighting','{"subcategory":"Energy efficiency","itemKind":"GOODS","sourceRow":1253}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1253','Efficient motors','{"subcategory":"Energy efficiency","itemKind":"GOODS","sourceRow":1254}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1254','Power factor correction equipment','{"subcategory":"Energy efficiency","itemKind":"GOODS","sourceRow":1255}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1255','Electric vehicle chargers','{"subcategory":"Charging infrastructure","itemKind":"GOODS","sourceRow":1256}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1256','Charging cables','{"subcategory":"Charging infrastructure","itemKind":"GOODS","sourceRow":1257}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1257','Charging connectors','{"subcategory":"Charging infrastructure","itemKind":"GOODS","sourceRow":1258}'::jsonb from app.commodity_categories where code='B2B_CAT_029' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1258','Servers','{"subcategory":"IT infrastructure","itemKind":"GOODS","sourceRow":1259}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1259','Server racks','{"subcategory":"IT infrastructure","itemKind":"GOODS","sourceRow":1260}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1260','Storage systems','{"subcategory":"IT infrastructure","itemKind":"GOODS","sourceRow":1261}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1261','Network cabinets','{"subcategory":"IT infrastructure","itemKind":"GOODS","sourceRow":1262}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1262','Routers','{"subcategory":"Networking equipment","itemKind":"GOODS","sourceRow":1263}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1263','Network switches','{"subcategory":"Networking equipment","itemKind":"GOODS","sourceRow":1264}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1264','Access points','{"subcategory":"Networking equipment","itemKind":"GOODS","sourceRow":1265}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1265','Optical transceivers','{"subcategory":"Networking equipment","itemKind":"GOODS","sourceRow":1266}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1266','Ethernet cables','{"subcategory":"Cabling","itemKind":"GOODS","sourceRow":1267}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1267','Fibre-optic cables','{"subcategory":"Cabling","itemKind":"GOODS","sourceRow":1268}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1268','Patch panels','{"subcategory":"Cabling","itemKind":"GOODS","sourceRow":1269}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1269','Hardware security keys','{"subcategory":"Cybersecurity hardware","itemKind":"GOODS","sourceRow":1270}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1270','Network security appliances','{"subcategory":"Cybersecurity hardware","itemKind":"GOODS","sourceRow":1271}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1271','CCTV cameras','{"subcategory":"Physical security","itemKind":"GOODS","sourceRow":1272}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1272','DVRs','{"subcategory":"Physical security","itemKind":"GOODS","sourceRow":1273}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1273','NVRs','{"subcategory":"Physical security","itemKind":"GOODS","sourceRow":1274}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1274','Access control systems','{"subcategory":"Physical security","itemKind":"GOODS","sourceRow":1275}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1275','Card readers','{"subcategory":"Access control","itemKind":"GOODS","sourceRow":1276}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1276','Biometric terminals','{"subcategory":"Access control","itemKind":"GOODS","sourceRow":1277}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1277','Smart locks','{"subcategory":"Access control","itemKind":"GOODS","sourceRow":1278}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1278','Intrusion sensors','{"subcategory":"Alarm systems","itemKind":"GOODS","sourceRow":1279}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1279','Sirens','{"subcategory":"Alarm systems","itemKind":"GOODS","sourceRow":1280}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1280','Alarm panels','{"subcategory":"Alarm systems","itemKind":"GOODS","sourceRow":1281}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1281','Smoke detectors','{"subcategory":"Fire detection","itemKind":"GOODS","sourceRow":1282}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1282','Heat detectors','{"subcategory":"Fire detection","itemKind":"GOODS","sourceRow":1283}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1283','Fire alarm control panels','{"subcategory":"Fire detection","itemKind":"GOODS","sourceRow":1284}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1284','UPS systems','{"subcategory":"Power protection","itemKind":"GOODS","sourceRow":1285}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1285','Rack PDUs','{"subcategory":"Power protection","itemKind":"GOODS","sourceRow":1286}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1286','Surge protectors','{"subcategory":"Power protection","itemKind":"GOODS","sourceRow":1287}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1287','Cable ties','{"subcategory":"Installation accessories","itemKind":"GOODS","sourceRow":1288}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1288','Connectors','{"subcategory":"Installation accessories","itemKind":"GOODS","sourceRow":1289}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1289','Enclosures','{"subcategory":"Installation accessories","itemKind":"GOODS","sourceRow":1290}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1290','Mounting brackets','{"subcategory":"Installation accessories","itemKind":"GOODS","sourceRow":1291}'::jsonb from app.commodity_categories where code='B2B_CAT_030' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1291','Copier paper','{"subcategory":"Paper grades","itemKind":"GOODS","sourceRow":1292}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1292','Kraft paper','{"subcategory":"Paper grades","itemKind":"GOODS","sourceRow":1293}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1293','Coated paper','{"subcategory":"Paper grades","itemKind":"GOODS","sourceRow":1294}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1294','Tissue paper','{"subcategory":"Paper grades","itemKind":"GOODS","sourceRow":1295}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1295','Duplex board','{"subcategory":"Paperboard","itemKind":"GOODS","sourceRow":1296}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1296','Corrugated board','{"subcategory":"Paperboard","itemKind":"GOODS","sourceRow":1297}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1297','Folding carton board','{"subcategory":"Paperboard","itemKind":"GOODS","sourceRow":1298}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1298','Printing inks','{"subcategory":"Printing consumables","itemKind":"GOODS","sourceRow":1299}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1299','Toners','{"subcategory":"Printing consumables","itemKind":"GOODS","sourceRow":1300}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1300','Printing plates','{"subcategory":"Printing consumables","itemKind":"GOODS","sourceRow":1301}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1301','Printing solvents','{"subcategory":"Printing consumables","itemKind":"GOODS","sourceRow":1302}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1302','Thermal labels','{"subcategory":"Labels and stickers","itemKind":"GOODS","sourceRow":1303}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1303','Barcode labels','{"subcategory":"Labels and stickers","itemKind":"GOODS","sourceRow":1304}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1304','Self-adhesive labels','{"subcategory":"Labels and stickers","itemKind":"GOODS","sourceRow":1305}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1305','Brochures','{"subcategory":"Commercial printing","itemKind":"GOODS","sourceRow":1306}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1306','Catalogues','{"subcategory":"Commercial printing","itemKind":"GOODS","sourceRow":1307}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1307','Business cards','{"subcategory":"Commercial printing","itemKind":"GOODS","sourceRow":1308}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1308','Printed packaging','{"subcategory":"Commercial printing","itemKind":"GOODS","sourceRow":1309}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1309','Binding covers','{"subcategory":"Binding","itemKind":"GOODS","sourceRow":1310}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1310','Binding spirals','{"subcategory":"Binding","itemKind":"GOODS","sourceRow":1311}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1311','Binding adhesives','{"subcategory":"Binding","itemKind":"GOODS","sourceRow":1312}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1312','Laminating film','{"subcategory":"Binding","itemKind":"GOODS","sourceRow":1313}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1313','Toilet rolls','{"subcategory":"Tissue and hygiene paper","itemKind":"GOODS","sourceRow":1314}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1314','Facial tissues','{"subcategory":"Tissue and hygiene paper","itemKind":"GOODS","sourceRow":1315}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1315','Paper towels','{"subcategory":"Tissue and hygiene paper","itemKind":"GOODS","sourceRow":1316}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1316','Napkins','{"subcategory":"Tissue and hygiene paper","itemKind":"GOODS","sourceRow":1317}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1317','Bookbinding materials','{"subcategory":"Publishing supplies","itemKind":"GOODS","sourceRow":1318}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1318','Book covers','{"subcategory":"Publishing supplies","itemKind":"GOODS","sourceRow":1319}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1319','Archival supplies','{"subcategory":"Publishing supplies","itemKind":"GOODS","sourceRow":1320}'::jsonb from app.commodity_categories where code='B2B_CAT_031' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1320','PET resin','{"subcategory":"Plastic raw materials","itemKind":"GOODS","sourceRow":1321}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1321','PVC resin','{"subcategory":"Plastic raw materials","itemKind":"GOODS","sourceRow":1322}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1322','HDPE resin','{"subcategory":"Plastic raw materials","itemKind":"GOODS","sourceRow":1323}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1323','LDPE resin','{"subcategory":"Plastic raw materials","itemKind":"GOODS","sourceRow":1324}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1324','Polypropylene resin','{"subcategory":"Plastic raw materials","itemKind":"GOODS","sourceRow":1325}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1325','ABS resin','{"subcategory":"Plastic raw materials","itemKind":"GOODS","sourceRow":1326}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1326','Plastic bottles','{"subcategory":"Plastic packaging","itemKind":"GOODS","sourceRow":1327}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1327','Plastic caps','{"subcategory":"Plastic packaging","itemKind":"GOODS","sourceRow":1328}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1328','Plastic containers','{"subcategory":"Plastic packaging","itemKind":"GOODS","sourceRow":1329}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1329','Plastic drums','{"subcategory":"Plastic packaging","itemKind":"GOODS","sourceRow":1330}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1330','Plastic crates','{"subcategory":"Plastic packaging","itemKind":"GOODS","sourceRow":1331}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1331','Acrylic sheets','{"subcategory":"Plastic sheets and boards","itemKind":"GOODS","sourceRow":1332}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1332','PVC sheets','{"subcategory":"Plastic sheets and boards","itemKind":"GOODS","sourceRow":1333}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1333','Polycarbonate sheets','{"subcategory":"Plastic sheets and boards","itemKind":"GOODS","sourceRow":1334}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1334','Injection-moulded components','{"subcategory":"Moulded products","itemKind":"GOODS","sourceRow":1335}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1335','Household plastic parts','{"subcategory":"Moulded products","itemKind":"GOODS","sourceRow":1336}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1336','Rubber sheets','{"subcategory":"Industrial rubber","itemKind":"GOODS","sourceRow":1337}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1337','Rubber seals','{"subcategory":"Industrial rubber","itemKind":"GOODS","sourceRow":1338}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1338','Rubber gaskets','{"subcategory":"Industrial rubber","itemKind":"GOODS","sourceRow":1339}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1339','Vibration pads','{"subcategory":"Industrial rubber","itemKind":"GOODS","sourceRow":1340}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1340','Flexible hoses','{"subcategory":"Hoses and tubing","itemKind":"GOODS","sourceRow":1341}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1341','Silicone tubing','{"subcategory":"Hoses and tubing","itemKind":"GOODS","sourceRow":1342}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1342','Reinforced hoses','{"subcategory":"Hoses and tubing","itemKind":"GOODS","sourceRow":1343}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1343','Rubber bushes','{"subcategory":"Rubber components","itemKind":"GOODS","sourceRow":1344}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1344','Rubber mounts','{"subcategory":"Rubber components","itemKind":"GOODS","sourceRow":1345}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1345','O-rings','{"subcategory":"Rubber components","itemKind":"GOODS","sourceRow":1346}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1346','Conveyor belts','{"subcategory":"Rubber components","itemKind":"GOODS","sourceRow":1347}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1347','Recycled polymer pellets','{"subcategory":"Recycled materials","itemKind":"GOODS","sourceRow":1348}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1348','Reclaimed rubber','{"subcategory":"Recycled materials","itemKind":"GOODS","sourceRow":1349}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1349','Reprocessed plastic','{"subcategory":"Recycled materials","itemKind":"GOODS","sourceRow":1350}'::jsonb from app.commodity_categories where code='B2B_CAT_032' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1350','Carbon steel','{"subcategory":"Ferrous metals","itemKind":"GOODS","sourceRow":1351}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1351','Stainless steel','{"subcategory":"Ferrous metals","itemKind":"GOODS","sourceRow":1352}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1352','Cast iron','{"subcategory":"Ferrous metals","itemKind":"GOODS","sourceRow":1353}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1353','Aluminium','{"subcategory":"Non-ferrous metals","itemKind":"GOODS","sourceRow":1354}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1354','Copper','{"subcategory":"Non-ferrous metals","itemKind":"GOODS","sourceRow":1355}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1355','Brass','{"subcategory":"Non-ferrous metals","itemKind":"GOODS","sourceRow":1356}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1356','Zinc','{"subcategory":"Non-ferrous metals","itemKind":"GOODS","sourceRow":1357}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1357','Lead','{"subcategory":"Non-ferrous metals","itemKind":"GOODS","sourceRow":1358}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1358','Metal sheets','{"subcategory":"Metal forms","itemKind":"GOODS","sourceRow":1359}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1359','Metal plates','{"subcategory":"Metal forms","itemKind":"GOODS","sourceRow":1360}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1360','Metal rods','{"subcategory":"Metal forms","itemKind":"GOODS","sourceRow":1361}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1361','Metal bars','{"subcategory":"Metal forms","itemKind":"GOODS","sourceRow":1362}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1362','Metal pipes','{"subcategory":"Metal forms","itemKind":"GOODS","sourceRow":1363}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1363','Metal coils','{"subcategory":"Metal forms","itemKind":"GOODS","sourceRow":1364}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1364','Metal brackets','{"subcategory":"Metal fabrication","itemKind":"GOODS","sourceRow":1365}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1365','Metal frames','{"subcategory":"Metal fabrication","itemKind":"GOODS","sourceRow":1366}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1366','Metal enclosures','{"subcategory":"Metal fabrication","itemKind":"GOODS","sourceRow":1367}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1367','Custom-fabricated components','{"subcategory":"Metal fabrication","itemKind":"GOODS","sourceRow":1368}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1368','Silica','{"subcategory":"Minerals","itemKind":"GOODS","sourceRow":1369}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1369','Limestone','{"subcategory":"Minerals","itemKind":"GOODS","sourceRow":1370}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1370','Gypsum','{"subcategory":"Minerals","itemKind":"GOODS","sourceRow":1371}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1371','Industrial mineral powders','{"subcategory":"Minerals","itemKind":"GOODS","sourceRow":1372}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1372','Casting sand','{"subcategory":"Foundry materials","itemKind":"GOODS","sourceRow":1373}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1373','Moulding materials','{"subcategory":"Foundry materials","itemKind":"GOODS","sourceRow":1374}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1374','Foundry additives','{"subcategory":"Foundry materials","itemKind":"GOODS","sourceRow":1375}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1375','Plating chemicals','{"subcategory":"Metal finishing","itemKind":"GOODS","sourceRow":1376}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1376','Polishing compounds','{"subcategory":"Metal finishing","itemKind":"GOODS","sourceRow":1377}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1377','Surface-treatment supplies','{"subcategory":"Metal finishing","itemKind":"GOODS","sourceRow":1378}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1378','Sorted metal scrap','{"subcategory":"Scrap and recycling","itemKind":"GOODS","sourceRow":1379}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1379','Recoverable industrial materials','{"subcategory":"Scrap and recycling","itemKind":"GOODS","sourceRow":1380}'::jsonb from app.commodity_categories where code='B2B_CAT_033' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1380','RO systems','{"subcategory":"Water treatment","itemKind":"GOODS","sourceRow":1381}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1381','Water filters','{"subcategory":"Water treatment","itemKind":"GOODS","sourceRow":1382}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1382','Membranes','{"subcategory":"Water treatment","itemKind":"GOODS","sourceRow":1383}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1383','UV water systems','{"subcategory":"Water treatment","itemKind":"GOODS","sourceRow":1384}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1384','Booster pumps','{"subcategory":"Pumps and distribution","itemKind":"GOODS","sourceRow":1385}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1385','Water tanks','{"subcategory":"Pumps and distribution","itemKind":"GOODS","sourceRow":1386}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1386','Pressure controllers','{"subcategory":"Pumps and distribution","itemKind":"GOODS","sourceRow":1387}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1387','Treatment plant components','{"subcategory":"Wastewater treatment","itemKind":"GOODS","sourceRow":1388}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1388','Aerators','{"subcategory":"Wastewater treatment","itemKind":"GOODS","sourceRow":1389}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1389','Dosing systems','{"subcategory":"Wastewater treatment","itemKind":"GOODS","sourceRow":1390}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1390','Toilets','{"subcategory":"Plumbing and sanitation","itemKind":"GOODS","sourceRow":1391}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1391','Wash basins','{"subcategory":"Plumbing and sanitation","itemKind":"GOODS","sourceRow":1392}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1392','Faucets','{"subcategory":"Plumbing and sanitation","itemKind":"GOODS","sourceRow":1393}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1393','Drains','{"subcategory":"Plumbing and sanitation","itemKind":"GOODS","sourceRow":1394}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1394','Bathroom fittings','{"subcategory":"Plumbing and sanitation","itemKind":"GOODS","sourceRow":1395}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1395','Waste bins','{"subcategory":"Waste management","itemKind":"GOODS","sourceRow":1396}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1396','Waste segregation containers','{"subcategory":"Waste management","itemKind":"GOODS","sourceRow":1397}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1397','Waste compactors','{"subcategory":"Waste management","itemKind":"GOODS","sourceRow":1398}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1398','Air purifiers','{"subcategory":"Air quality","itemKind":"GOODS","sourceRow":1399}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1399','Industrial ventilation systems','{"subcategory":"Air quality","itemKind":"GOODS","sourceRow":1400}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1400','Dust collectors','{"subcategory":"Air quality","itemKind":"GOODS","sourceRow":1401}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1401','Water quality meters','{"subcategory":"Environmental monitoring","itemKind":"GOODS","sourceRow":1402}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1402','Particulate monitors','{"subcategory":"Environmental monitoring","itemKind":"GOODS","sourceRow":1403}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1403','Gas detectors','{"subcategory":"Environmental monitoring","itemKind":"GOODS","sourceRow":1404}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1404','Gutters','{"subcategory":"Rainwater management","itemKind":"GOODS","sourceRow":1405}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1405','Rainwater filters','{"subcategory":"Rainwater management","itemKind":"GOODS","sourceRow":1406}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1406','Collection tanks','{"subcategory":"Rainwater management","itemKind":"GOODS","sourceRow":1407}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1407','Floor scrubbers','{"subcategory":"Industrial cleaning","itemKind":"GOODS","sourceRow":1408}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1408','Vacuum systems','{"subcategory":"Industrial cleaning","itemKind":"GOODS","sourceRow":1409}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1409','Pressure washers','{"subcategory":"Industrial cleaning","itemKind":"GOODS","sourceRow":1410}'::jsonb from app.commodity_categories where code='B2B_CAT_034' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1410','Dry pet food','{"subcategory":"Pet food","itemKind":"GOODS","sourceRow":1411}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1411','Wet pet food','{"subcategory":"Pet food","itemKind":"GOODS","sourceRow":1412}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1412','Pet treats','{"subcategory":"Pet food","itemKind":"GOODS","sourceRow":1413}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1413','Collars','{"subcategory":"Pet accessories","itemKind":"GOODS","sourceRow":1414}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1414','Leashes','{"subcategory":"Pet accessories","itemKind":"GOODS","sourceRow":1415}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1415','Harnesses','{"subcategory":"Pet accessories","itemKind":"GOODS","sourceRow":1416}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1416','Pet carriers','{"subcategory":"Pet accessories","itemKind":"GOODS","sourceRow":1417}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1417','Grooming brushes','{"subcategory":"Pet hygiene","itemKind":"GOODS","sourceRow":1418}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1418','Pet shampoos','{"subcategory":"Pet hygiene","itemKind":"GOODS","sourceRow":1419}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1419','Cat litter','{"subcategory":"Pet hygiene","itemKind":"GOODS","sourceRow":1420}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1420','Pet waste bags','{"subcategory":"Pet hygiene","itemKind":"GOODS","sourceRow":1421}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1421','Pet beds','{"subcategory":"Pet furniture","itemKind":"GOODS","sourceRow":1422}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1422','Cages','{"subcategory":"Pet furniture","itemKind":"GOODS","sourceRow":1423}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1423','Kennels','{"subcategory":"Pet furniture","itemKind":"GOODS","sourceRow":1424}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1424','Scratching posts','{"subcategory":"Pet furniture","itemKind":"GOODS","sourceRow":1425}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1425','Animal examination tools','{"subcategory":"Veterinary equipment","itemKind":"GOODS","sourceRow":1426}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1426','Animal scales','{"subcategory":"Veterinary equipment","itemKind":"GOODS","sourceRow":1427}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1427','Veterinary medical supplies','{"subcategory":"Veterinary equipment","itemKind":"GOODS","sourceRow":1428}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1428','Animal feeders','{"subcategory":"Livestock accessories","itemKind":"GOODS","sourceRow":1429}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1429','Animal drinkers','{"subcategory":"Livestock accessories","itemKind":"GOODS","sourceRow":1430}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1430','Identification tags','{"subcategory":"Livestock accessories","itemKind":"GOODS","sourceRow":1431}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1431','Handling equipment','{"subcategory":"Livestock accessories","itemKind":"GOODS","sourceRow":1432}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1432','Poultry cages','{"subcategory":"Animal housing","itemKind":"GOODS","sourceRow":1433}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1433','Kennel panels','{"subcategory":"Animal housing","itemKind":"GOODS","sourceRow":1434}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1434','Animal fencing','{"subcategory":"Animal housing","itemKind":"GOODS","sourceRow":1435}'::jsonb from app.commodity_categories where code='B2B_CAT_035' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1435','PLCs','{"subcategory":"Control systems","itemKind":"GOODS","sourceRow":1436}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1436','HMIs','{"subcategory":"Control systems","itemKind":"GOODS","sourceRow":1437}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1437','Industrial controllers','{"subcategory":"Control systems","itemKind":"GOODS","sourceRow":1438}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1438','Proximity sensors','{"subcategory":"Sensors","itemKind":"GOODS","sourceRow":1439}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1439','Temperature sensors','{"subcategory":"Sensors","itemKind":"GOODS","sourceRow":1440}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1440','Pressure sensors','{"subcategory":"Sensors","itemKind":"GOODS","sourceRow":1441}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1441','Flow sensors','{"subcategory":"Sensors","itemKind":"GOODS","sourceRow":1442}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1442','Servo motors','{"subcategory":"Motion control","itemKind":"GOODS","sourceRow":1443}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1443','Stepper motors','{"subcategory":"Motion control","itemKind":"GOODS","sourceRow":1444}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1444','Motor drives','{"subcategory":"Motion control","itemKind":"GOODS","sourceRow":1445}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1445','Industrial robots','{"subcategory":"Robotics","itemKind":"GOODS","sourceRow":1446}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1446','Robotic grippers','{"subcategory":"Robotics","itemKind":"GOODS","sourceRow":1447}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1447','Robot end effectors','{"subcategory":"Robotics","itemKind":"GOODS","sourceRow":1448}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1448','Industrial cameras','{"subcategory":"Machine vision","itemKind":"GOODS","sourceRow":1449}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1449','Inspection systems','{"subcategory":"Machine vision","itemKind":"GOODS","sourceRow":1450}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1450','Vision sensors','{"subcategory":"Machine vision","itemKind":"GOODS","sourceRow":1451}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1451','Flow meters','{"subcategory":"Process instrumentation","itemKind":"GOODS","sourceRow":1452}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1452','Pressure transmitters','{"subcategory":"Process instrumentation","itemKind":"GOODS","sourceRow":1453}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1453','Level sensors','{"subcategory":"Process instrumentation","itemKind":"GOODS","sourceRow":1454}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1454','Contactors','{"subcategory":"Electrical control","itemKind":"GOODS","sourceRow":1455}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1455','Relays','{"subcategory":"Electrical control","itemKind":"GOODS","sourceRow":1456}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1456','Control panels','{"subcategory":"Electrical control","itemKind":"GOODS","sourceRow":1457}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1457','Terminal blocks','{"subcategory":"Electrical control","itemKind":"GOODS","sourceRow":1458}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1458','Industrial Ethernet equipment','{"subcategory":"Automation communications","itemKind":"GOODS","sourceRow":1459}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1459','Fieldbus components','{"subcategory":"Automation communications","itemKind":"GOODS","sourceRow":1460}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1460','Industrial gateways','{"subcategory":"Automation communications","itemKind":"GOODS","sourceRow":1461}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1461','Replacement sensors','{"subcategory":"Maintenance","itemKind":"GOODS","sourceRow":1462}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1462','Industrial cables','{"subcategory":"Maintenance","itemKind":"GOODS","sourceRow":1463}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1463','Connectors','{"subcategory":"Maintenance","itemKind":"GOODS","sourceRow":1464}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1464','Control components','{"subcategory":"Maintenance","itemKind":"GOODS","sourceRow":1465}'::jsonb from app.commodity_categories where code='B2B_CAT_036' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1465','Road freight','{"subcategory":"Logistics and transport","itemKind":"SERVICE","sourceRow":1466}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1466','Parcel delivery','{"subcategory":"Logistics and transport","itemKind":"SERVICE","sourceRow":1467}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1467','Full-truckload transport','{"subcategory":"Logistics and transport","itemKind":"SERVICE","sourceRow":1468}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1468','Warehousing','{"subcategory":"Logistics and transport","itemKind":"SERVICE","sourceRow":1469}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1469','Fulfilment','{"subcategory":"Logistics and transport","itemKind":"SERVICE","sourceRow":1470}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1470','Cold-chain logistics','{"subcategory":"Logistics and transport","itemKind":"SERVICE","sourceRow":1471}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1471','Packaging services','{"subcategory":"Logistics and transport","itemKind":"SERVICE","sourceRow":1472}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1472','Palletisation','{"subcategory":"Logistics and transport","itemKind":"SERVICE","sourceRow":1473}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1473','Freight forwarding','{"subcategory":"Logistics and transport","itemKind":"SERVICE","sourceRow":1474}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1474','Customs brokerage','{"subcategory":"Logistics and transport","itemKind":"SERVICE","sourceRow":1475}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1475','Export documentation','{"subcategory":"Logistics and transport","itemKind":"SERVICE","sourceRow":1476}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1476','Accounting','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1477}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1477','Auditing','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1478}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1478','Tax compliance','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1479}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1479','Legal services','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1480}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1480','Company registration','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1481}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1481','Recruitment','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1482}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1482','Payroll','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1483}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1483','Staffing','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1484}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1484','Market research','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1485}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1485','Advertising','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1486}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1486','Digital marketing','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1487}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1487','Website development','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1488}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1488','Software development','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1489}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1489','IT support','{"subcategory":"Business and professional services","itemKind":"SERVICE","sourceRow":1490}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1490','Machine repair','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1491}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1491','Preventive maintenance','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1492}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1492','Installation','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1493}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1493','Commissioning','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1494}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1494','Equipment rental','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1495}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1495','Equipment leasing','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1496}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1496','Calibration','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1497}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1497','Inspection','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1498}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1498','Certification','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1499}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1499','Fabrication','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1500}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1500','Machining','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1501}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1501','Contract manufacturing','{"subcategory":"Industrial and technical services","itemKind":"SERVICE","sourceRow":1502}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1502','Hotel supply services','{"subcategory":"Commercial and institutional services","itemKind":"SERVICE","sourceRow":1503}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1503','School supply services','{"subcategory":"Commercial and institutional services","itemKind":"SERVICE","sourceRow":1504}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1504','College and laboratory supply services','{"subcategory":"Commercial and institutional services","itemKind":"SERVICE","sourceRow":1505}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1505','Hospital operations supply','{"subcategory":"Commercial and institutional services","itemKind":"SERVICE","sourceRow":1506}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1506','Office cleaning','{"subcategory":"Commercial and institutional services","itemKind":"SERVICE","sourceRow":1507}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1507','Building maintenance','{"subcategory":"Commercial and institutional services","itemKind":"SERVICE","sourceRow":1508}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1508','Uniform supply','{"subcategory":"Commercial and institutional services","itemKind":"SERVICE","sourceRow":1509}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
insert into app.commodities (category_id,code,name,specification_schema)
select id,'B2B_ITEM_1509','Employee safety supply','{"subcategory":"Commercial and institutional services","itemKind":"SERVICE","sourceRow":1510}'::jsonb from app.commodity_categories where code='B2B_CAT_037' on conflict (code) do nothing;
