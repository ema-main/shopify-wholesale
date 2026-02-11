import db, { type CustomerTier, type Tier } from "~/db.server";
import { getTierById } from "./tiers.server";

export interface CustomerWithTier extends CustomerTier {
  tier?: Tier;
}

export function getCustomerTier(customerId: string): CustomerWithTier | undefined {
  const customerTier = db.prepare(`
    SELECT * FROM customer_tiers WHERE customer_id = ?
  `).get(customerId) as CustomerTier | undefined;

  if (!customerTier) return undefined;

  const tier = getTierById(customerTier.tier_id);
  return { ...customerTier, tier };
}

export function getAllCustomerTiers(): CustomerWithTier[] {
  const customers = db.prepare(`
    SELECT ct.*, t.name as tier_name, t.slug as tier_slug
    FROM customer_tiers ct
    JOIN tiers t ON ct.tier_id = t.id
    ORDER BY ct.approved_at DESC
  `).all() as (CustomerTier & { tier_name: string; tier_slug: string })[];

  return customers.map(c => ({
    ...c,
    tier: getTierById(c.tier_id)
  }));
}

export function assignCustomerToTier(
  customerId: string, 
  tierId: number, 
  approvedBy?: string,
  notes?: string
): CustomerTier {
  // Use INSERT OR REPLACE to handle existing assignments
  db.prepare(`
    INSERT OR REPLACE INTO customer_tiers (customer_id, tier_id, approved_by, notes, approved_at)
    VALUES (?, ?, ?, ?, datetime('now'))
  `).run(customerId, tierId, approvedBy ?? null, notes ?? null);

  return getCustomerTier(customerId)!;
}

export function removeCustomerFromTier(customerId: string): boolean {
  const result = db.prepare("DELETE FROM customer_tiers WHERE customer_id = ?").run(customerId);
  return result.changes > 0;
}

export function getCustomersByTier(tierId: number): CustomerTier[] {
  return db.prepare(`
    SELECT * FROM customer_tiers WHERE tier_id = ? ORDER BY approved_at DESC
  `).all(tierId) as CustomerTier[];
}

export function countCustomersByTier(tierId: number): number {
  const result = db.prepare("SELECT COUNT(*) as count FROM customer_tiers WHERE tier_id = ?").get(tierId) as { count: number };
  return result.count;
}
