import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, "..", "data", "wholesale.db");

// Ensure data directory exists
import fs from "fs";
const dataDir = path.join(__dirname, "..", "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);

// Enable WAL mode for better concurrent access
db.pragma("journal_mode = WAL");

// Initialize schema
db.exec(`
  -- Wholesale Tiers (Bronze, Silver, Gold, etc.)
  CREATE TABLE IF NOT EXISTS tiers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    discount_type TEXT NOT NULL CHECK(discount_type IN ('percentage', 'fixed')),
    discount_value REAL NOT NULL DEFAULT 0,
    min_order_total REAL DEFAULT 0,
    description TEXT,
    sort_order INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  -- Product-specific MOQ settings
  CREATE TABLE IF NOT EXISTS product_moq (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id TEXT NOT NULL,
    variant_id TEXT,
    min_quantity INTEGER NOT NULL DEFAULT 1,
    tier_id INTEGER,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (tier_id) REFERENCES tiers(id) ON DELETE CASCADE
  );

  -- Product-specific tier pricing overrides
  CREATE TABLE IF NOT EXISTS product_tier_pricing (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id TEXT NOT NULL,
    variant_id TEXT,
    tier_id INTEGER NOT NULL,
    discount_type TEXT NOT NULL CHECK(discount_type IN ('percentage', 'fixed')),
    discount_value REAL NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (tier_id) REFERENCES tiers(id) ON DELETE CASCADE,
    UNIQUE(product_id, variant_id, tier_id)
  );

  -- Customer tier assignments (cached from Shopify tags)
  CREATE TABLE IF NOT EXISTS customer_tiers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id TEXT NOT NULL UNIQUE,
    tier_id INTEGER NOT NULL,
    approved_at TEXT DEFAULT (datetime('now')),
    approved_by TEXT,
    notes TEXT,
    FOREIGN KEY (tier_id) REFERENCES tiers(id) ON DELETE CASCADE
  );

  -- Wholesale applications
  CREATE TABLE IF NOT EXISTS wholesale_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id TEXT,
    email TEXT NOT NULL,
    company_name TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    phone TEXT,
    business_type TEXT,
    tax_id TEXT,
    expected_monthly_volume TEXT,
    message TEXT,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
    requested_tier_id INTEGER,
    approved_tier_id INTEGER,
    reviewed_by TEXT,
    reviewed_at TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (requested_tier_id) REFERENCES tiers(id),
    FOREIGN KEY (approved_tier_id) REFERENCES tiers(id)
  );

  -- Quick order templates
  CREATE TABLE IF NOT EXISTS quick_order_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    customer_id TEXT,
    items TEXT NOT NULL, -- JSON array of {sku, variant_id, default_qty}
    is_global INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  -- Create indexes
  CREATE INDEX IF NOT EXISTS idx_customer_tiers_customer ON customer_tiers(customer_id);
  CREATE INDEX IF NOT EXISTS idx_product_moq_product ON product_moq(product_id);
  CREATE INDEX IF NOT EXISTS idx_product_tier_pricing_product ON product_tier_pricing(product_id);
  CREATE INDEX IF NOT EXISTS idx_wholesale_applications_status ON wholesale_applications(status);
`);

// Insert default tiers if none exist
const tierCount = db.prepare("SELECT COUNT(*) as count FROM tiers").get() as { count: number };
if (tierCount.count === 0) {
  const insertTier = db.prepare(`
    INSERT INTO tiers (name, slug, discount_type, discount_value, min_order_total, description, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  
  insertTier.run("Bronze", "bronze", "percentage", 10, 100, "Entry-level wholesale tier - 10% off", 1);
  insertTier.run("Silver", "silver", "percentage", 15, 500, "Mid-level wholesale tier - 15% off", 2);
  insertTier.run("Gold", "gold", "percentage", 20, 1000, "Premium wholesale tier - 20% off", 3);
}

export default db;

// Type definitions
export interface Tier {
  id: number;
  name: string;
  slug: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  min_order_total: number;
  description: string | null;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface ProductMOQ {
  id: number;
  product_id: string;
  variant_id: string | null;
  min_quantity: number;
  tier_id: number | null;
  created_at: string;
}

export interface ProductTierPricing {
  id: number;
  product_id: string;
  variant_id: string | null;
  tier_id: number;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  created_at: string;
}

export interface CustomerTier {
  id: number;
  customer_id: string;
  tier_id: number;
  approved_at: string;
  approved_by: string | null;
  notes: string | null;
}

export interface WholesaleApplication {
  id: number;
  customer_id: string | null;
  email: string;
  company_name: string;
  contact_name: string;
  phone: string | null;
  business_type: string | null;
  tax_id: string | null;
  expected_monthly_volume: string | null;
  message: string | null;
  status: "pending" | "approved" | "rejected";
  requested_tier_id: number | null;
  approved_tier_id: number | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}
