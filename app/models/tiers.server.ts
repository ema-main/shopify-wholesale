import db, { type Tier } from "~/db.server";

export type { Tier };

export function getAllTiers(): Tier[] {
  return db.prepare(`
    SELECT * FROM tiers 
    WHERE is_active = 1 
    ORDER BY sort_order ASC
  `).all() as Tier[];
}

export function getTierById(id: number): Tier | undefined {
  return db.prepare("SELECT * FROM tiers WHERE id = ?").get(id) as Tier | undefined;
}

export function getTierBySlug(slug: string): Tier | undefined {
  return db.prepare("SELECT * FROM tiers WHERE slug = ?").get(slug) as Tier | undefined;
}

export function createTier(tier: {
  name: string;
  slug: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  min_order_total?: number;
  description?: string;
  sort_order?: number;
}): Tier {
  const result = db.prepare(`
    INSERT INTO tiers (name, slug, discount_type, discount_value, min_order_total, description, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    tier.name,
    tier.slug,
    tier.discount_type,
    tier.discount_value,
    tier.min_order_total ?? 0,
    tier.description ?? null,
    tier.sort_order ?? 0
  );
  
  return getTierById(result.lastInsertRowid as number)!;
}

export function updateTier(id: number, updates: Partial<Omit<Tier, "id" | "created_at">>): Tier | undefined {
  const current = getTierById(id);
  if (!current) return undefined;

  const fields: string[] = [];
  const values: unknown[] = [];

  if (updates.name !== undefined) { fields.push("name = ?"); values.push(updates.name); }
  if (updates.slug !== undefined) { fields.push("slug = ?"); values.push(updates.slug); }
  if (updates.discount_type !== undefined) { fields.push("discount_type = ?"); values.push(updates.discount_type); }
  if (updates.discount_value !== undefined) { fields.push("discount_value = ?"); values.push(updates.discount_value); }
  if (updates.min_order_total !== undefined) { fields.push("min_order_total = ?"); values.push(updates.min_order_total); }
  if (updates.description !== undefined) { fields.push("description = ?"); values.push(updates.description); }
  if (updates.sort_order !== undefined) { fields.push("sort_order = ?"); values.push(updates.sort_order); }
  if (updates.is_active !== undefined) { fields.push("is_active = ?"); values.push(updates.is_active); }

  if (fields.length === 0) return current;

  fields.push("updated_at = datetime('now')");
  values.push(id);

  db.prepare(`UPDATE tiers SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  
  return getTierById(id);
}

export function deleteTier(id: number): boolean {
  const result = db.prepare("DELETE FROM tiers WHERE id = ?").run(id);
  return result.changes > 0;
}

// Calculate discounted price based on tier
export function calculateTierPrice(originalPrice: number, tier: Tier): number {
  if (tier.discount_type === "percentage") {
    return originalPrice * (1 - tier.discount_value / 100);
  } else {
    return Math.max(0, originalPrice - tier.discount_value);
  }
}

// Get tier for customer tag (e.g., "wholesale-gold" -> Gold tier)
export function getTierFromTag(tag: string): Tier | undefined {
  const slug = tag.replace(/^wholesale-/, "").toLowerCase();
  return getTierBySlug(slug);
}

// Generate Shopify customer tag for tier
export function getTierTag(tier: Tier): string {
  return `wholesale-${tier.slug}`;
}
