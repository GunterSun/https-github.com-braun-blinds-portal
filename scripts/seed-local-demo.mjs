#!/usr/bin/env node
/**
 * Seeds the local Miniflare D1 SQLite database with realistic Braun International LLC
 * demo/operational data across all core ERP modules (catalog, fabrics, hardware,
 * customers, orders, quotes, billing, manufacturing drawings, factory work orders,
 * DHL freight, installations, fulfillment, and aftercare).
 *
 * Safe to re-run (uses INSERT OR IGNORE / ON CONFLICT). Local dev only.
 */
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function durableObjectNamespaceIdFromName(uniqueKey, name) {
  const key = crypto.createHash("sha256").update(uniqueKey).digest();
  const nameHmac = crypto.createHmac("sha256", key).update(name).digest().subarray(0, 16);
  const hmac = crypto.createHmac("sha256", key).update(nameHmac).digest().subarray(0, 16);
  return Buffer.concat([nameHmac, hmac]).toString("hex");
}

const d1Dir = ".wrangler/state/v3/d1/miniflare-D1DatabaseObject";
const dbFile = path.join(
  d1Dir,
  `${durableObjectNamespaceIdFromName("miniflare-D1DatabaseObject", "00000000-0000-4000-8000-000000000000")}.sqlite`,
);

if (!fs.existsSync(dbFile)) {
  console.error("Local D1 SQLite file not found:", dbFile);
  process.exit(1);
}

const hex = (bytes) => Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");

async function hashPassword(password) {
  const salt = crypto.webcrypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.webcrypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.webcrypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 },
    key,
    256,
  );
  return { hash: hex(new Uint8Array(derived)), salt: hex(salt) };
}

function runSql(sql) {
  execFileSync("sqlite3", [dbFile], { input: sql, stdio: ["pipe", "pipe", "inherit"] });
}

const esc = (v) => `'${String(v ?? "").replace(/'/g, "''")}'`;

async function main() {
  const pw = await hashPassword("Braun2026!");
  const now = new Date().toISOString();
  const tomorrow = new Date(Date.now() + 86400_000).toISOString();
  const tomorrowEnd = new Date(Date.now() + 86400_000 + 3 * 3600_000).toISOString();
  const nextWeek = new Date(Date.now() + 5 * 86400_000).toISOString();
  const nextWeekEnd = new Date(Date.now() + 5 * 86400_000 + 4 * 3600_000).toISOString();
  const validUntil = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
  const dueDate = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);

  const sql = `
BEGIN TRANSACTION;

-- 1. Staff & Role Accounts (all use Braun2026! in local dev)
INSERT OR IGNORE INTO app_users (id, email, username, password_hash, password_salt, display_name, phone, role, status, preferred_locale) VALUES
  (1, 'admin@braunblinds.local', 'admin', ${esc(pw.hash)}, ${esc(pw.salt)}, 'Gunther Sun (Owner)', '909-555-0100', 'owner', 'active', 'zh-CN'),
  (2, 'sales@braunblinds.local', 'sales', ${esc(pw.hash)}, ${esc(pw.salt)}, 'Emily Chen (Sales)', '909-555-0102', 'sales', 'active', 'zh-CN'),
  (3, 'installer@braunblinds.local', 'installer', ${esc(pw.hash)}, ${esc(pw.salt)}, 'Mike Ramirez (SoCal Installer)', '626-555-0188', 'installer', 'active', 'en'),
  (4, 'factory@braunblinds.local', 'factory', ${esc(pw.hash)}, ${esc(pw.salt)}, 'Guangzhou Zhenp Factory QC', '+86-138-0013-8000', 'factory', 'active', 'zh-CN'),
  (5, 'client@braunblinds.local', 'client', ${esc(pw.hash)}, ${esc(pw.salt)}, 'Lily Wang (Client Portal Demo)', '949-555-0199', 'customer', 'active', 'en');
UPDATE app_users SET customer_id = 1 WHERE id = 5;

-- 2. Product Categories (aligned 100% with the 6 Storefront categories)
INSERT OR IGNORE INTO product_categories (id, code, name_en, name_zh, status, sort_order) VALUES
  (1, 'DRAPERY', 'Custom Drapery', '高端布艺窗帘', 'active', 1),
  (2, 'ROMAN', 'Z-Series Roman Shades', 'Z 系列罗马帘', 'active', 2),
  (3, 'ROLLER', 'Roller Shades', '阳光与遮光卷帘', 'active', 3),
  (4, 'ZEBRA', 'Zebra Dual-Sheer Shades', '双层调光斑马帘', 'active', 4),
  (5, 'HONEYCOMB', 'Honeycomb Cellular Shades', '隔热降噪蜂巢帘', 'active', 5),
  (6, 'CORNICE', 'Rods, Hardware & Cornice', '高定艺术杆与窗帘盒', 'active', 6);

-- 3. Catalog Products (12 active SKUs)
INSERT OR IGNORE INTO catalog_products (id, category_id, sku, product_type, name_en, name_zh, description_en, description_zh, status, default_uom, taxable, created_by) VALUES
  (1, 1, 'BRN-DRP-RP01', 'drapery', 'Ripplefold Custom Drapery', 'S 型蛇形波浪布艺帘', 'Architectural S-fold drapery with memory-trained pleats and optional sheer layer.', '美式高端蛇形波浪帘，标配高温定型记忆褶，可选双层布+纱。', 'active', 'panel', 1, 1),
  (2, 1, 'BRN-DRP-PP02', 'drapery', 'Double Pinch Pleat Drapery', '双捏褶美式法式窗帘', 'Tailored 2.2x fullness pinch pleat drapery with weighted hem.', '2.2 倍打褶高定布帘，配加重铅线与精品静音轨。', 'active', 'panel', 1, 1),
  (3, 2, 'BRN-ZRM-SQ01', 'roman_shade', 'Z-Series Square Roman Shade', 'Z 系列方盒无绳罗马帘', 'Flat-fold cordless Roman shade with aluminum cassette valance.', '平整现代折叠罗马帘，标配铝合金方盒上梁与安全无绳。', 'active', 'each', 1, 1),
  (4, 2, 'BRN-ZRM-MF02', 'roman_shade', 'Z-Series MF Dual-Layer Roman', 'Z 系列 MF 日夜双层罗马帘', 'Day-and-night dual fabric Roman shade with AOK rechargeable motor option.', '日夜双层调光罗马帘，可选奥科静音锂电电机。', 'active', 'each', 1, 1),
  (5, 3, 'BRN-RLR-SOL01', 'roller_shade', 'JL Solar Screen Roller Shade (5%)', 'JL 系列 5% 透景阳光卷帘', 'Glare-reducing commercial & residential solar screen roller shade.', '隔热防眩光阳光面料卷帘，保留窗外景观。', 'active', 'each', 1, 1),
  (6, 3, 'BRN-RLR-BO02', 'roller_shade', 'JL Total Blackout Roller Shade', 'JL 系列 100% 全遮光卷帘', 'True bedroom blackout roller shade with optional light-block side channels.', '卧室专用全遮光卷帘，可选遮光侧槽。', 'active', 'each', 1, 1),
  (7, 4, 'BRN-ZBR-FWB01', 'zebra_shade', 'FWB Dual-Sheer Zebra Shade', 'FWB 双层调光斑马帘', 'Alternating sheer and woven fabric bands for effortless light control.', '纱布交替双层调光斑马帘，配同色包布圆弧罩壳。', 'active', 'each', 1, 1),
  (8, 4, 'BRN-ZBR-MFB02', 'zebra_shade', 'MFB 75% Dimout Zebra Shade', 'MFB 75% 遮光重磅斑马帘', 'Heavier linen-look zebra weave for bedrooms and west-facing windows.', '重磅亚麻质感高遮光斑马帘，适合西晒与卧室。', 'active', 'each', 1, 1),
  (9, 5, 'BRN-HNY-TDBU01', 'honeycomb_shade', '38mm TDBU Cordless Honeycomb', '38mm 上下开合无绳蜂巢帘', 'Top-down/bottom-up thermal insulating cellular shade for maximum privacy.', '上下双向开合无绳蜂巢帘，隔热降噪且保护隐私。', 'active', 'each', 1, 1),
  (10, 5, 'BRN-HNY-BO02', 'honeycomb_shade', '45mm Blackout Motorized Cellular', '45mm 全遮光电动蜂巢帘', 'Foil-lined cellular pockets for extreme SoCal summer heat insulation.', '内置铝箔全遮光蜂巢帘，强效阻隔南加州夏季烈日。', 'active', 'each', 1, 1),
  (11, 6, 'BRN-CRN-UPH01', 'cornice', 'Upholstered Fabric Cornice Box', '高定实木包布窗帘盒', 'Custom-built padded wood cornice box hiding all drapery/shade hardware.', '手工实木框架+海绵包布窗帘盒，完美遮挡轨道与电机。', 'active', 'each', 1, 1),
  (12, 6, 'BRN-HRD-ROD01', 'hardware', 'Brushed Brass Architectural Rod Set', '拉丝古铜高定艺术罗马杆套装', '1-1/8 inch heavy-wall solid metal rod with designer finials & rings.', '加厚金属艺术杆配静音环与装饰堵头。', 'active', 'set', 1, 1);

-- 4. Real Braun Fabrics + Versions (using verified real swatch photos!)
INSERT OR IGNORE INTO fabrics (id, sku, status, current_version_id, created_by) VALUES
  (1, 'BZM22', 'active', 1, 1),
  (2, 'BTM06', 'active', 2, 1),
  (3, 'BSM01', 'active', 3, 1),
  (4, 'BMF18', 'active', 4, 1),
  (5, 'JL2606', 'active', 5, 1),
  (6, 'JL2601', 'active', 6, 1),
  (7, 'JL2610', 'active', 7, 1),
  (8, 'FWB06', 'active', 8, 1),
  (9, 'SSL09', 'active', 9, 1),
  (10, 'MFB06', 'active', 10, 1),
  (11, 'SSB01', 'active', 11, 1),
  (12, 'LJYM02', 'active', 12, 1);

INSERT OR IGNORE INTO fabric_versions (id, fabric_id, version, name_en, name_zh, collection, brand, supplier, description, color, pattern, composition, weight_gsm, usable_width_sixteenths, direction, railroadable, opacity_class, recommended_families_json, swatch_url, supplier_cost, selling_price_reference, currency, effective_from, created_by) VALUES
  (1, 1, 1, 'BZM22 Oatmeal Blackout Linen', 'BZM22 燕麦全遮光亚麻', 'Z-Series Roman', 'Braun', 'Guangzhou Zhenp', 'Heavyweight linen-blend blackout fabric ideal for drapery & Roman shades.', 'Oatmeal', 'Textured Solid', '100% Polyester Linen-Look', 360, 1760, 'up_the_roll', 1, 'blackout', '["drapery","roman_shade"]', '/z-roman/fabric_images/swatches/BZM22.jpg', 14.5, 42.0, 'USD', '2026-01-01', 1),
  (2, 2, 1, 'BTM06 Belgian Warm Ivory Linen', 'BTM06 比利时暖象牙亚麻', 'Z-Series Roman', 'Braun', 'Guangzhou Zhenp', 'Soft light-filtering natural linen weave.', 'Warm Ivory', 'Woven Linen', '30% Linen 70% Poly', 280, 1760, 'up_the_roll', 1, 'light_filtering', '["drapery","roman_shade"]', '/z-roman/fabric_images/swatches/BTM06.jpg', 12.0, 36.0, 'USD', '2026-01-01', 1),
  (3, 3, 1, 'BSM01 Pure Snow Voile Sheer', 'BSM01 纯白微透梦幻纱', 'Z-Series Roman', 'Braun', 'Guangzhou Zhenp', 'Airy architectural sheer for daytime light diffusion.', 'Snow White', 'Sheer Voile', '100% Polyester', 140, 1888, 'up_the_roll', 1, 'sheer', '["drapery","roman_shade"]', '/z-roman/fabric_images/swatches/BSM01.jpg', 8.5, 28.0, 'USD', '2026-01-01', 1),
  (4, 4, 1, 'BMF18 Charcoal Architectural Slate', 'BMF18 炭灰建筑感全遮光', 'Z-Series Roman', 'Braun', 'Guangzhou Zhenp', 'Deep charcoal blackout woven fabric for modern bedrooms & media rooms.', 'Charcoal', 'Fine Twill', '100% Polyester', 380, 1760, 'up_the_roll', 1, 'blackout', '["drapery","roman_shade"]', '/z-roman/fabric_images/swatches/BMF18.jpg', 15.0, 44.0, 'USD', '2026-01-01', 1),
  (5, 5, 1, 'JL2606 Warm Linen Roller', 'JL2606 暖亚麻色卷帘面料', 'JL Roller', 'Braun', 'Guangzhou Zhenp', 'Neutral warm linen textured roller fabric.', 'Warm Linen', 'Solid', '100% Polyester', 290, 1888, 'up_the_roll', 0, 'light_filtering', '["roller_shade"]', '/media/fabrics/JL2606.jpg', 10.5, 32.0, 'USD', '2026-01-01', 1),
  (6, 6, 1, 'JL2601 Pure White Roller', 'JL2601 纯白简约卷帘面料', 'JL Roller', 'Braun', 'Guangzhou Zhenp', 'Crisp architectural white roller shade cloth.', 'Pure White', 'Solid', '100% Polyester', 285, 1888, 'up_the_roll', 0, 'light_filtering', '["roller_shade"]', '/media/fabrics/JL2601.jpg', 10.0, 30.0, 'USD', '2026-01-01', 1),
  (7, 7, 1, 'JL2610 Charcoal Blackout Roller', 'JL2610 炭灰全遮光卷帘面料', 'JL Roller', 'Braun', 'Guangzhou Zhenp', '100% blackout foam-backed roller fabric.', 'Charcoal', 'Solid', '100% Polyester + Acrylic Back', 410, 1888, 'up_the_roll', 0, 'blackout', '["roller_shade"]', '/media/fabrics/JL2610.jpg', 13.0, 38.0, 'USD', '2026-01-01', 1),
  (8, 8, 1, 'FWB06 Warm Taupe Zebra', 'FWB06 暖灰褐双层斑马帘', 'FWB Zebra', 'Braun', 'Guangzhou Zhenp', 'Alternating sheer and textured warm taupe zebra fabric.', 'Warm Taupe', 'Dual Band', '100% Polyester', 210, 1888, 'up_the_roll', 0, 'light_filtering', '["zebra_shade"]', '/media/fabrics/FWB06.jpg', 11.5, 35.0, 'USD', '2026-01-01', 1),
  (9, 9, 1, 'SSL09 Mocha Dimout Zebra', 'SSL09 摩卡棕高遮光斑马帘', 'SSL Zebra', 'Braun', 'Guangzhou Zhenp', 'High-privacy dimout zebra shade with warm mocha bands.', 'Mocha', 'Dual Band', '100% Polyester', 240, 1888, 'up_the_roll', 0, 'dimout', '["zebra_shade"]', '/media/fabrics/SSL09.jpg', 12.5, 39.0, 'USD', '2026-01-01', 1),
  (10, 10, 1, 'MFB06 Linen-Weave 75% Zebra', 'MFB06 亚麻质感75%遮光斑马', 'MFB Zebra', 'Braun', 'Guangzhou Zhenp', 'Signature 75% dimout linen-look zebra series.', 'Sand Linen', 'Dual Band', '100% Polyester', 260, 1888, 'up_the_roll', 0, 'dimout', '["zebra_shade"]', '/media/fabrics/MFB06.jpg', 13.5, 41.0, 'USD', '2026-01-01', 1),
  (11, 11, 1, 'SSB01 Pure Ivory Zebra', 'SSB01 象牙白双层斑马帘', 'SSB Zebra', 'Braun', 'Guangzhou Zhenp', 'Clean bright white/ivory dual-sheer zebra fabric.', 'Ivory', 'Dual Band', '100% Polyester', 215, 1888, 'up_the_roll', 0, 'light_filtering', '["zebra_shade"]', '/media/fabrics/SSB01.jpg', 11.0, 34.0, 'USD', '2026-01-01', 1),
  (12, 12, 1, 'LJYM02 Natural Oat Roman Weave', 'LJYM02 天然燕麦罗马帘亚麻', 'LJYM Series', 'Braun', 'Guangzhou Zhenp', 'Organic textured weave tailored for luxury Roman shades.', 'Natural Oat', 'Textured Solid', '40% Linen 60% Poly', 310, 1760, 'up_the_roll', 1, 'light_filtering', '["roman_shade","drapery"]', '/z-roman/fabric_images/swatches/LJYM02.jpg', 13.0, 39.0, 'USD', '2026-01-01', 1);

-- 5. Hardware & Motors Library
INSERT OR IGNORE INTO hardware_parts (id, sku, category, status, current_version_id, created_by) VALUES
  (1, 'AOK-AM25-BAT', 'motor', 'active', 1, 1),
  (2, 'NOVO-N28-MATTER', 'motor', 'active', 2, 1),
  (3, 'BRN-RIPPLE-TRK', 'track', 'active', 3, 1),
  (4, 'BRN-DOUBLE-ROD', 'rod', 'active', 4, 1),
  (5, 'AOK-AC520-HUB', 'controller', 'active', 5, 1),
  (6, 'BRN-SOLAR-5V', 'accessory', 'active', 6, 1);

INSERT OR IGNORE INTO hardware_versions (id, hardware_part_id, version, name_en, name_zh, brand, supplier, finish_color, capacity, clearance_sixteenths, unit, installation_notes, motor_protocol, voltage, control_compatibility_json, product_compatibility_json, supplier_cost, sales_reference_price, currency, effective_from, lead_time_days, created_by) VALUES
  (1, 1, 1, 'AOK AM25 Rechargeable Quiet Motor', '奥科 AM25 静音锂电卷帘/罗马帘电机', 'AOK', 'AOK China', 'White', 15, 32, 'each', 'Fits 38mm tube; USB-C rechargeable 6 months per charge.', 'RF 433MHz', '12V DC', '["remote","app","alexa"]', '["roller_shade","zebra_shade","roman_shade"]', 42, 145, 'USD', '2026-01-01', 7, 1),
  (2, 2, 1, 'NOVO N28 Matter/Apple Home Motor', '诺沃 N28 Matter 苹果智能电机', 'NOVO', 'NOVO Smart', 'White', 18, 32, 'each', 'Native Apple HomeKit / Alexa / Google Home via Matter-over-Thread.', 'Matter/Thread', '12V DC', '["homekit","alexa","google","remote"]', '["roller_shade","zebra_shade","honeycomb_shade"]', 58, 195, 'USD', '2026-01-01', 10, 1),
  (3, 3, 1, 'Braun Heavy-Duty Ripplefold Track', 'Braun 重型静音蛇形波浪轨道', 'Braun', 'Guangzhou Zhenp', 'Matte White', 45, 24, 'ft', 'Ceiling or wall mount; 80% fullness snap carriers included.', 'Manual / Motorized', 'N/A', '["wand","motorized"]', '["drapery"]', 8, 28, 'USD', '2026-01-01', 5, 1),
  (4, 4, 1, 'Architectural Double Rod Set (1-1/8")', '高定双层艺术罗马杆套装', 'Braun', 'Guangzhou Zhenp', 'Brushed Brass', 40, 48, 'set', 'Includes double projection brackets & quiet rings.', 'Manual', 'N/A', '["wand","cordless"]', '["drapery"]', 32, 120, 'USD', '2026-01-01', 7, 1),
  (5, 5, 1, 'AOK AC520-02 Smart Wi-Fi Bridge', '奥科 AC520-02 智能小黑盒网关', 'AOK', 'AOK China', 'Matte Black', 30, 0, 'each', 'Controls up to 30 RF shades via Alexa, Google & Tuya app.', 'Wi-Fi + RF 433MHz', '5V USB', '["alexa","google","app"]', '["roller_shade","zebra_shade","roman_shade","drapery"]', 22, 85, 'USD', '2026-01-01', 3, 1),
  (6, 6, 1, 'Solar Charging Panel (5V USB-C)', '免插电太阳能充电板', 'AOK', 'AOK China', 'Black/White', 5, 8, 'each', 'Mounts behind headrail facing glass; eliminates recharging.', 'Solar DC', '5V DC', '["motorized"]', '["roller_shade","zebra_shade","roman_shade","honeycomb_shade"]', 14, 55, 'USD', '2026-01-01', 3, 1);

-- 6. Realistic SoCal B2B & B2C Customers
INSERT OR IGNORE INTO customer_sequences (id, last_number, updated_at) VALUES (1, 6, ${esc(now)});
INSERT OR IGNORE INTO customers (id, customer_number, customer_type, display_name, legal_name, company_name, contact_name, email, phone, discount_percent, default_discount_value, payment_terms, preferred_language, status, source) VALUES
  (1, 'CUS-000001', 'designer', 'Arcadia Design Studio', 'Arcadia Interior Design LLC', 'Arcadia Design Studio', 'Lily Wang', 'lily@arcadiadesign.com', '626-555-0142', 20, 20, '50_deposit', 'zh-CN', 'active', 'referral'),
  (2, 'CUS-000002', 'wholesale', 'OC Custom Window Dealers', 'Orange County Shades Corp', 'OC Custom Window Dealers', 'David Park', 'orders@occustomshades.com', '949-555-0183', 30, 30, 'net_15', 'en', 'active', 'trade_portal'),
  (3, 'CUS-000003', 'retail', 'Claremont Residence (Chen Family)', 'Michael Chen', 'Claremont Residence', 'Michael Chen', 'mchen.claremont@gmail.com', '909-555-0167', 0, 0, '50_deposit', 'zh-CN', 'active', 'website'),
  (4, 'CUS-000004', 'contractor', 'Newport Coast Custom Builders', 'Newport Coast Builders Inc', 'Newport Coast Custom Builders', 'Sarah Jenkins', 'sarah@newportbuilders.com', '949-555-0124', 25, 25, '50_deposit', 'en', 'active', 'trade_portal'),
  (5, 'CUS-000005', 'retail', 'Irvine Great Park Residence', 'Jessica Lin', 'Great Park Home', 'Jessica Lin', 'jessica.lin@irvinehome.net', '714-555-0191', 0, 0, '50_deposit', 'zh-CN', 'active', 'website'),
  (6, 'CUS-000006', 'commercial', 'Pasadena Boutique Hotel Group', 'Pasadena Hospitality LLC', 'Pasadena Boutique Hotel', 'Robert Alvarez', 'ralvarez@pasadenahotel.com', '626-555-0155', 22, 22, 'net_30', 'en', 'active', 'referral');

INSERT OR IGNORE INTO customer_contacts (id, customer_id, name, title, phone_raw, phone_normalized, email_raw, email_normalized, preferred_channel, is_primary) VALUES
  (1, 1, 'Lily Wang', 'Principal Designer', '626-555-0142', '6265550142', 'lily@arcadiadesign.com', 'lily@arcadiadesign.com', 'wechat', 1),
  (2, 2, 'David Park', 'Purchasing Manager', '949-555-0183', '9495550183', 'orders@occustomshades.com', 'orders@occustomshades.com', 'email', 1),
  (3, 3, 'Michael Chen', 'Homeowner', '909-555-0167', '9095550167', 'mchen.claremont@gmail.com', 'mchen.claremont@gmail.com', 'sms', 1),
  (4, 4, 'Sarah Jenkins', 'Project Director', '949-555-0124', '9495550124', 'sarah@newportbuilders.com', 'sarah@newportbuilders.com', 'email', 1),
  (5, 5, 'Jessica Lin', 'Homeowner', '714-555-0191', '7145550191', 'jessica.lin@irvinehome.net', 'jessica.lin@irvinehome.net', 'wechat', 1),
  (6, 6, 'Robert Alvarez', 'Facilities VP', '626-555-0155', '6265550155', 'ralvarez@pasadenahotel.com', 'ralvarez@pasadenahotel.com', 'email', 1);

-- 7. Live Unified Orders & Detailed Line Items (full lifecycle)
INSERT OR IGNORE INTO order_sequences (id, last_number, updated_at) VALUES (1, 10006, ${esc(now)});
INSERT OR IGNORE INTO orders (id, order_number, external_prefix, customer_id, project_name, project_address, sales_user_id, status, payment_status, currency, subtotal, discount_amount, tax_amount, installation_fee, shipping_charge, grand_total, amount_paid, balance_due, confirmed_at, created_at, updated_at) VALUES
  (1, '10001', 'SO', 1, 'LILY CLAREMONT VILLA', '1420 N Indian Hill Blvd, Claremont, CA 91711', 2, 'in_production', 'partial', 'USD', 6840.00, 1368.00, 424.08, 450.00, 180.00, 6526.08, 3500.00, 3026.08, ${esc(now)}, ${esc(now)}, ${esc(now)}),
  (2, '10002', 'WH', 2, 'IRVINE MODEL HOMES LOT 8', '8850 Great Park Blvd, Irvine, CA 92618', 2, 'shipped', 'partial', 'USD', 9450.00, 2835.00, 0.00, 0.00, 240.00, 6855.00, 3427.50, 3427.50, ${esc(now)}, ${esc(now)}, ${esc(now)}),
  (3, '10003', 'SO', 3, 'CHEN MASTER & LIVING', '642 W Foothill Blvd, Claremont, CA 91711', 2, 'installation_scheduled', 'paid', 'USD', 4280.00, 0.00, 331.70, 380.00, 120.00, 5111.70, 5111.70, 0.00, ${esc(now)}, ${esc(now)}, ${esc(now)}),
  (4, '10004', 'WH', 4, 'NEWPORT COAST OCEANVIEW', '21 Pelican Hill Rd, Newport Coast, CA 92657', 2, 'quoted', 'unpaid', 'USD', 12600.00, 3150.00, 0.00, 850.00, 320.00, 10620.00, 0.00, 10620.00, NULL, ${esc(now)}, ${esc(now)}),
  (5, '10005', 'SO', 5, 'LIN FAMILY SUNROOM', '104 Canopy Way, Irvine, CA 92618', 2, 'draft', 'unpaid', 'USD', 2960.00, 0.00, 229.40, 260.00, 95.00, 3544.40, 0.00, 3544.40, NULL, ${esc(now)}, ${esc(now)}),
  (6, '10006', 'CM', 6, 'PASADENA LOBBY & SUITES', '300 E Colorado Blvd, Pasadena, CA 91101', 2, 'confirmed', 'partial', 'USD', 15800.00, 3476.00, 955.11, 1200.00, 420.00, 14899.11, 7500.00, 7399.11, ${esc(now)}, ${esc(now)}, ${esc(now)});

INSERT OR IGNORE INTO order_items (id, order_id, source_calculator, product_type, style, fabric_code, width, height, width_sixteenths, height_sixteenths, width_source_value, height_source_value, source_unit, quantity, mount_type, control_type, lining, unit_price, line_total, cost_estimate_usd, notes, sort_order) VALUES
  (1, 1, 'Braun', 'Custom Drapery', 'Ripplefold + Sheer Two-Layer', 'BZM22', 144, 108, 2304, 1728, '144', '108', 'in', 2, 'Outside', 'Motorized AOK', 'Blackout Linen', 1820.00, 3640.00, 1180.00, 'Living Room Great Window — include Alexa Hub', 1),
  (2, 1, 'Braun', 'Z-Series Roman Shade', 'Square Cordless', 'BTM06', 48.5, 64.25, 776, 1028, '48 1/2', '64 1/4', 'in', 4, 'Inside', 'Cordless', 'Privacy Liner', 800.00, 3200.00, 960.00, 'Bay Window 4-panel match seam', 2),
  (3, 2, 'Braun', 'Zebra Dual-Sheer Shade', 'MFB 75% Dimout Cassette', 'MFB06', 72, 84, 1152, 1344, '72', '84', 'in', 6, 'Inside', 'Motorized NOVO Matter', '75% Dimout', 925.00, 5550.00, 1920.00, 'Master & Loft — white cassette', 1),
  (4, 2, 'Braun', 'Roller Shade', 'JL Solar 5% Openness', 'JL2606', 96, 84, 1536, 1344, '96', '84', 'in', 5, 'Inside', 'Cordless', 'Light Filtering', 780.00, 3900.00, 1150.00, 'Model Home Living & Kitchen', 2),
  (5, 3, 'Braun', 'Honeycomb Cellular Shade', '38mm TDBU Cordless', 'BSM01', 60, 72, 960, 1152, '60', '72', 'in', 4, 'Inside', 'Cordless TDBU', 'Thermal Cell', 620.00, 2480.00, 780.00, 'Upstairs Bedrooms', 1),
  (6, 3, 'Braun', 'Custom Drapery', 'Double Pinch Pleat', 'BMF18', 110, 96, 1760, 1536, '110', '96', 'in', 1, 'Outside', 'Manual Wand', '100% Blackout', 1800.00, 1800.00, 610.00, 'Master Bedroom Slider', 2),
  (7, 4, 'Braun', 'Custom Drapery', 'Ripplefold Motorized', 'BTM06', 180, 120, 2880, 1920, '180', '120', 'in', 3, 'Outside', 'Motorized AOK', 'Blackout Liner', 2800.00, 8400.00, 2750.00, 'Oceanview Glass Wall', 1),
  (8, 4, 'Braun', 'Z-Series Roman Shade', 'MF Dual-Layer Motorized', 'LJYM02', 54, 78, 864, 1248, '54', '78', 'in', 4, 'Inside', 'Motorized AOK', 'Dual Sheer+BO', 1050.00, 4200.00, 1380.00, 'Dining Alcove', 2),
  (9, 5, 'Braun', 'Zebra Dual-Sheer Shade', 'FWB Dual-Sheer', 'FWB06', 64, 72, 1024, 1152, '64', '72', 'in', 4, 'Inside', 'Cordless', 'Light Filtering', 740.00, 2960.00, 920.00, 'Sunroom — verify clear pull handles', 1),
  (10, 6, 'Braun', 'Roller Shade', 'JL Blackout Commercial', 'JL2610', 84, 96, 1344, 1536, '84', '96', 'in', 16, 'Inside', 'Motorized NOVO', '100% Blackout', 987.50, 15800.00, 5200.00, 'Suites 201-216 — fire retardant cert', 1);

-- 8. Measurement -> Design -> QA -> Handoff -> Quotes -> Billing -> Manufacturing -> Factory Work Orders
INSERT OR IGNORE INTO measure_properties (id, customer_id, name, address, created_by) VALUES
  (1, 1, 'LILY CLAREMONT VILLA', '1420 N Indian Hill Blvd, Claremont, CA 91711', 1),
  (2, 2, 'IRVINE MODEL HOMES LOT 8', '8850 Great Park Blvd, Irvine, CA 92618', 1),
  (3, 4, 'NEWPORT COAST OCEANVIEW', '21 Pelican Hill Rd, Newport Coast, CA 92657', 1);

INSERT OR IGNORE INTO measure_rooms (id, property_id, name, sort_order) VALUES
  (1, 1, 'Living Room', 1),
  (2, 1, 'Bay Dining', 2),
  (3, 2, 'Master Loft', 1),
  (4, 3, 'Oceanview Great Room', 1);

INSERT OR IGNORE INTO measure_windows (id, property_id, room_id, code, notes) VALUES
  (1, 1, 1, 'W-101', 'Main slider 144x108 OM motorized drapery'),
  (2, 1, 2, 'W-102', 'Bay window 48 1/2 x 64 1/4 IM Z-Series Roman'),
  (3, 2, 3, 'W-201', 'Loft zebra shade 72 x 84 IM MFB06'),
  (4, 3, 4, 'W-301', 'Glass wall 180 x 120 OM ripplefold drapery');

INSERT OR IGNORE INTO measurement_versions (id, window_id, version, product_type, mount_type, control_side, status, notes, created_by) VALUES
  (1, 1, 1, 'drapery', 'outside', 'right', 'approved', 'Verified laser 3-point measure, ceiling clearance 4.5 in', 1),
  (2, 2, 1, 'roman_shade', 'inside', 'left', 'approved', 'Depth 2.75 in OK for inside mount square cassette', 1),
  (3, 3, 1, 'zebra_shade', 'inside', 'right', 'approved', 'Depth 3.0 in OK for motorized MFB cassette', 1),
  (4, 4, 1, 'drapery', 'outside', 'right', 'approved', 'High ceiling 120 in, reinforced wall brackets', 1);

INSERT OR IGNORE INTO design_versions (id, window_id, version, measurement_version_id, fabric_version_ids_json, hardware_part_ids_json, combination_type, configuration_json, status, created_by) VALUES
  (1, 1, 1, 1, '[1,3]', '[1,3,5]', 'two_layer_drapery', '{"style":"Ripplefold","lining":"Blackout","motor":"AOK-AM25-BAT"}', 'approved', 1),
  (2, 2, 1, 2, '[2]', '[3]', 'z_series_roman', '{"style":"Square Cordless","fabric":"BTM06"}', 'approved', 1),
  (3, 3, 1, 3, '[10]', '[2]', 'zebra_motorized', '{"style":"MFB 75% Dimout","motor":"NOVO-N28-MATTER"}', 'approved', 1),
  (4, 4, 1, 4, '[2]', '[1,3]', 'drapery_motorized', '{"style":"Ripplefold","fabric":"BTM06"}', 'approved', 1);

INSERT OR IGNORE INTO measure_qa_runs (id, property_id, status, error_count, warning_count, review_count, created_by) VALUES
  (1, 1, 'passed', 0, 0, 0, 1),
  (2, 2, 'passed', 0, 0, 0, 1),
  (3, 3, 'passed', 0, 1, 0, 1);

INSERT OR IGNORE INTO workflow_handoffs (id, window_id, measurement_version_id, design_version_id, qa_run_id, revision, source_hash, source_snapshot_json, idempotency_key, status, created_by) VALUES
  (1, 1, 1, 1, 1, 1, ${esc(sha256('handoff-1'))}, '{"property":{"id":1,"customerId":1,"name":"LILY CLAREMONT VILLA","address":"1420 N Indian Hill Blvd, Claremont, CA 91711"},"window":{"id":1,"code":"W-101","room":"Living Room","product":"Custom Drapery BZM22","width":144,"height":108}}', 'seed-handoff-0001', 'issued', 1),
  (2, 3, 3, 3, 2, 1, ${esc(sha256('handoff-2'))}, '{"property":{"id":2,"customerId":2,"name":"IRVINE MODEL HOMES LOT 8","address":"8850 Great Park Blvd, Irvine, CA 92618"},"window":{"id":3,"code":"W-201","room":"Master Loft","product":"MFB06 Zebra Shade","width":72,"height":84}}', 'seed-handoff-0002', 'issued', 1),
  (3, 4, 4, 4, 3, 1, ${esc(sha256('handoff-3'))}, '{"property":{"id":3,"customerId":4,"name":"NEWPORT COAST OCEANVIEW","address":"21 Pelican Hill Rd, Newport Coast, CA 92657"},"window":{"id":4,"code":"W-301","room":"Oceanview Great Room","product":"Ripplefold Drapery BTM06","width":180,"height":120}}', 'seed-handoff-0003', 'prepared', 1);

INSERT OR IGNORE INTO customer_quote_versions (id, quote_number, version, customer_id, property_id, handoff_id, status, currency, subtotal, discount_amount, tax_amount, installation_fee, shipping_fee, deposit_required, total, terms, valid_until, rendering_urls_json, options_json, selected_option_ids_json, source_snapshot_json, document_sha256, created_by, signed_at) VALUES
  (1, 'Q-00001', 1, 1, 1, 1, 'signed', 'USD', 6840.00, 1368.00, 424.08, 450.00, 180.00, 3500.00, 6526.08, '50% deposit to start Guangzhou production; 50% balance due upon SoCal installation.', ${esc(validUntil)}, '[]', '[{"id":"opt-hub","labelEn":"Add AOK Smart Wi-Fi Hub","labelZh":"加配奥科智能小黑盒网关","priceDelta":85}]', '[]', '{"property":{"id":1,"customerId":1,"name":"LILY CLAREMONT VILLA"}}', ${esc(sha256('quote-1'))}, 1, ${esc(now)}),
  (2, 'Q-00002', 1, 2, 2, 2, 'signed', 'USD', 9450.00, 2835.00, 0.00, 0.00, 240.00, 3427.50, 6855.00, 'Wholesale Trade Net-15 terms; DHL Express air freight direct to Ontario CA warehouse.', ${esc(validUntil)}, '[]', '[]', '[]', '{"property":{"id":2,"customerId":2,"name":"IRVINE MODEL HOMES LOT 8"}}', ${esc(sha256('quote-2'))}, 1, ${esc(now)}),
  (3, 'Q-00003', 1, 4, 3, 3, 'issued', 'USD', 12600.00, 3150.00, 0.00, 850.00, 320.00, 5310.00, 10620.00, 'Builder Trade Quote — valid 30 days. Includes 5-year motor warranty.', ${esc(validUntil)}, '[]', '[{"id":"opt-solar","labelEn":"Add Solar Panels (4x)","labelZh":"加配太阳能充电板(4套)","priceDelta":220}]', '[]', '{"property":{"id":3,"customerId":4,"name":"NEWPORT COAST OCEANVIEW"}}', ${esc(sha256('quote-3'))}, 1, NULL);

INSERT OR IGNORE INTO customer_quote_shipping (id, quote_version_id, amount, currency, label_zh, label_en, created_at) VALUES
  (1, 1, 180.00, 'USD', 'DHL 空运直达', 'DHL Express Air', ${esc(now)}),
  (2, 2, 240.00, 'USD', 'DHL 空运直达', 'DHL Express Air', ${esc(now)}),
  (3, 3, 320.00, 'USD', '海运拼箱', 'Ocean Freight', ${esc(now)});

-- 9. Billing Invoices & Transactions + Legacy Invoice List
INSERT OR IGNORE INTO customer_billing_invoices (id, invoice_number, quote_version_id, customer_id, property_id, version, currency, total, deposit_required, due_date, status, customer_snapshot_json, document_sha256, created_by, issued_at) VALUES
  (1, 'I-00001-1', 1, 1, 1, 1, 'USD', 6526.08, 3500.00, ${esc(dueDate)}, 'partially_paid', '{"quoteNumber":"Q-00001","customer":"Arcadia Design Studio","project":"LILY CLAREMONT VILLA"}', ${esc(sha256('inv-1'))}, 1, ${esc(now)}),
  (2, 'I-00002-1', 2, 2, 2, 1, 'USD', 6855.00, 3427.50, ${esc(dueDate)}, 'partially_paid', '{"quoteNumber":"Q-00002","customer":"OC Custom Window Dealers","project":"IRVINE MODEL HOMES LOT 8"}', ${esc(sha256('inv-2'))}, 1, ${esc(now)});

INSERT OR IGNORE INTO customer_billing_transactions (id, invoice_id, transaction_type, status, amount, currency, provider, provider_transaction_id, idempotency_key, receipt_number, occurred_at) VALUES
  (1, 1, 'credit', 'posted', 3500.00, 'USD', 'authorized_manual', 'ZELLE-20261120-001', 'seed-tx-0001', 'R-1-SEED001', ${esc(now)}),
  (2, 2, 'credit', 'posted', 3427.50, 'USD', 'authorized_manual', 'CHASE-WIRE-20261122', 'seed-tx-0002', 'R-2-SEED002', ${esc(now)});

INSERT OR IGNORE INTO customer_orders (id, order_number, customer_email, project_name, items_json, retail_total, wholesale_total, discount_percent, status, invoice_number, confirmed_at, payment_status, amount_paid, payment_currency) VALUES
  (1, '10001', 'lily@arcadiadesign.com', 'LILY CLAREMONT VILLA', '[{"room":"Living Room","product":"Drapery BZM22","qty":2}]', 6840.00, 6526.08, 20, 'confirmed', 'INV-2026-10001', ${esc(now)}, 'partial', 3500.00, 'usd'),
  (2, '10002', 'orders@occustomshades.com', 'IRVINE MODEL HOMES LOT 8', '[{"room":"Master Loft","product":"MFB06 Zebra","qty":6}]', 9450.00, 6855.00, 30, 'confirmed', 'INV-2026-10002', ${esc(now)}, 'partial', 3427.50, 'usd'),
  (3, '10003', 'mchen.claremont@gmail.com', 'CHEN MASTER & LIVING', '[{"room":"Bedrooms","product":"Honeycomb TDBU","qty":4}]', 5111.70, 5111.70, 0, 'confirmed', 'INV-2026-10003', ${esc(now)}, 'paid', 5111.70, 'usd');

-- 10. Approved Manufacturing Drawings + Guangzhou Factory Work Orders + DHL Freight
INSERT OR IGNORE INTO manufacturing_drawings (id, window_id, measurement_version_id, version, status, source_snapshot_json, production_json, document_sha256, created_by, approved_by, approved_at) VALUES
  (1, 1, 1, 1, 'approved', '{"orderNumber":"10001","project":"LILY CLAREMONT VILLA","window":"W-101"}', '{"product":"Ripplefold Drapery + Sheer","fabric":"BZM22 + BSM01","widthIn":144,"heightIn":108,"motor":"AOK-AM25-BAT","notesZh":"双层蛇形帘配静音轨，含奥科电机与小黑盒"}', ${esc(sha256('drw-1'))}, 1, 1, ${esc(now)}),
  (2, 2, 2, 1, 'approved', '{"orderNumber":"10001","project":"LILY CLAREMONT VILLA","window":"W-102"}', '{"product":"Z-Series Square Roman","fabric":"BTM06","widthIn":48.5,"heightIn":64.25,"notesZh":"4套飘窗对花无绳罗马帘，务必附透明下拉手柄"}', ${esc(sha256('drw-2'))}, 1, 1, ${esc(now)}),
  (3, 3, 3, 1, 'approved', '{"orderNumber":"10002","project":"IRVINE MODEL HOMES LOT 8","window":"W-201"}', '{"product":"MFB06 Zebra Motorized","fabric":"MFB06","widthIn":72,"heightIn":84,"motor":"NOVO-N28-MATTER","notesZh":"6套斑马帘配白色包布罩壳与NOVO Matter电机"}', ${esc(sha256('drw-3'))}, 1, 1, ${esc(now)});

INSERT OR IGNORE INTO manufacturing_factory_assignments (id, drawing_id, factory_name, factory_code, scope_json, status, notes, created_by) VALUES
  (1, 1, 'Guangzhou Zhenp Window Factory', 'GZ-ZHENP', '{"items":["drapery","track","motor"]}', 'assigned', 'Priority air freight for Claremont install', 1),
  (2, 2, 'Guangzhou Zhenp Window Factory', 'GZ-ZHENP', '{"items":["z_roman"]}', 'assigned', 'Check cordless pull handles before sealing carton', 1),
  (3, 3, 'Guangzhou Jin Shades Factory', 'GZ-JIN', '{"items":["zebra","novo_motor"]}', 'assigned', 'Shipped via DHL Express 6 cartons', 1);

INSERT OR IGNORE INTO factory_work_orders (id, assignment_id, drawing_id, window_id, measurement_version_id, drawing_version, drawing_sha256, factory_name, factory_code, factory_order_number, status, expected_completion_at, notes, created_by) VALUES
  (1, 1, 1, 1, 1, 1, ${esc(sha256('drw-1'))}, 'Guangzhou Zhenp Window Factory', 'GZ-ZHENP', 'GZ-2026-1126-A', 'in_production', ${esc(nextWeek.slice(0, 10))}, 'LILY CLAREMONT — Drapery sewing & steaming in progress', 1),
  (2, 2, 2, 2, 2, 1, ${esc(sha256('drw-2'))}, 'Guangzhou Zhenp Window Factory', 'GZ-ZHENP', 'GZ-2026-1126-B', 'qc', ${esc(tomorrow.slice(0, 10))}, 'LILY CLAREMONT — Z-Series Roman QC check (verify handles)', 1),
  (3, 3, 3, 3, 3, 1, ${esc(sha256('drw-3'))}, 'Guangzhou Jin Shades Factory', 'GZ-JIN', 'JIN-2026-1118-08', 'shipped', ${esc(now.slice(0, 10))}, 'IRVINE LOT 8 — Dispatched DHL Express to Ontario CA', 1);

INSERT OR IGNORE INTO factory_work_order_freight (id, work_order_id, carrier, tracking_number, currency, amount_cents, status, shipped_at, notes, created_by) VALUES
  (1, 3, 'DHL Express', '3849102948', 'USD', 24000, 'in_transit', ${esc(now)}, '6 cartons · LAX Customs cleared, ETA Ontario warehouse tomorrow', 1),
  (2, 1, 'DHL Express', 'PENDING-GZ-10001', 'USD', 18000, 'planned', NULL, 'Scheduled air dispatch after QC sign-off', 1);

-- 11. SoCal Installation Jobs
INSERT OR IGNORE INTO installation_jobs (id, order_id, status, scheduled_start, scheduled_end, timezone, address_snapshot, contact_snapshot, instructions, balance_due_snapshot, job_type, version, idempotency_key, created_by, updated_by) VALUES
  (1, 3, 'assigned', ${esc(tomorrow)}, ${esc(tomorrowEnd)}, 'America/Los_Angeles', '642 W Foothill Blvd, Claremont, CA 91711', '{"name":"Michael Chen","phone":"909-555-0167","email":"mchen.claremont@gmail.com"}', '4x 38mm TDBU Honeycomb + 1x Master Pinch Pleat Drapery. Balance paid in full.', 0.00, 'initial', 1, 'seed-install-job-0001', 1, 1),
  (2, 1, 'scheduled', ${esc(nextWeek)}, ${esc(nextWeekEnd)}, 'America/Los_Angeles', '1420 N Indian Hill Blvd, Claremont, CA 91711', '{"name":"Lily Wang","phone":"626-555-0142","email":"lily@arcadiadesign.com"}', 'Bring 10ft ladder & laser level. Collect $3,026.08 balance on completion.', 3026.08, 'initial', 1, 'seed-install-job-0002', 1, 1);

INSERT OR IGNORE INTO installation_assignments (id, installation_job_id, installer_user_id, role) VALUES
  (1, 1, 3, 'lead'),
  (2, 2, 3, 'lead');

-- 12. Fulfillment & Aftercare Service Cases
INSERT OR IGNORE INTO customer_fulfillments (id, property_id, customer_id, reference, mode, status, carrier, tracking_number, tracking_url, shipped_at, warehouse_instructions, authorized_pickup_person, created_by) VALUES
  (1, 2, 2, 'FUL-2026-10002', 'shipping', 'in_transit', 'DHL Express', '3849102948', 'https://www.dhl.com/us-en/home/tracking.html?tracking-id=3849102948', ${esc(now)}, 'Deliver to Ontario CA warehouse Bay 3', 'David Park', 1),
  (2, 1, 1, 'FUL-2026-10001', 'warehouse_pickup', 'preparing', 'Ontario Warehouse', '', '', NULL, '1355 S Vintage Ave, Ontario, CA 91761 · Mon-Fri 9:30AM-5:00PM', 'Lily Wang', 1);

INSERT OR IGNORE INTO customer_service_cases (id, property_id, room_id, window_id, customer_user_id, category, description, status, customer_resolution, idempotency_key) VALUES
  (1, 1, 2, 2, 5, 'missing_part', 'Requesting 2 extra clear cordless pull-down handles for Bay Window Roman shades.', 'in_progress', '2 replacement clear handles packed at Ontario warehouse for next delivery.', 'seed-service-case-0001');

INSERT OR IGNORE INTO customer_property_access (id, user_id, customer_id, property_id, access_role, status, granted_by) VALUES
  (1, 5, 1, 1, 'homeowner', 'active', 1);

COMMIT;
`;

  runSql(sql);

  const summary = execFileSync(
    "sqlite3",
    [
      dbFile,
      `SELECT 'app_users: ' || count(*) FROM app_users
       UNION ALL SELECT 'product_categories: ' || count(*) FROM product_categories
       UNION ALL SELECT 'catalog_products: ' || count(*) FROM catalog_products
       UNION ALL SELECT 'fabrics: ' || count(*) FROM fabrics
       UNION ALL SELECT 'hardware_parts: ' || count(*) FROM hardware_parts
       UNION ALL SELECT 'customers: ' || count(*) FROM customers
       UNION ALL SELECT 'orders: ' || count(*) FROM orders
       UNION ALL SELECT 'order_items: ' || count(*) FROM order_items
       UNION ALL SELECT 'customer_quote_versions: ' || count(*) FROM customer_quote_versions
       UNION ALL SELECT 'customer_billing_invoices: ' || count(*) FROM customer_billing_invoices
       UNION ALL SELECT 'factory_work_orders: ' || count(*) FROM factory_work_orders
       UNION ALL SELECT 'installation_jobs: ' || count(*) FROM installation_jobs
       UNION ALL SELECT 'customer_fulfillments: ' || count(*) FROM customer_fulfillments
       UNION ALL SELECT 'customer_service_cases: ' || count(*) FROM customer_service_cases;`,
    ],
    { encoding: "utf8" },
  );
  console.log("Local D1 Seed Summary:\n" + summary.trim());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

