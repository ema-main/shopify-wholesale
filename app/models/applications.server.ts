import db, { type WholesaleApplication, type Tier } from "~/db.server";
import { getTierById } from "./tiers.server";
import { assignCustomerToTier } from "./customers.server";

export interface ApplicationWithTier extends WholesaleApplication {
  requested_tier?: Tier;
  approved_tier?: Tier;
}

export function getApplicationById(id: number): ApplicationWithTier | undefined {
  const app = db.prepare("SELECT * FROM wholesale_applications WHERE id = ?").get(id) as WholesaleApplication | undefined;
  if (!app) return undefined;

  return {
    ...app,
    requested_tier: app.requested_tier_id ? getTierById(app.requested_tier_id) : undefined,
    approved_tier: app.approved_tier_id ? getTierById(app.approved_tier_id) : undefined,
  };
}

export function getApplicationsByStatus(status: WholesaleApplication["status"]): ApplicationWithTier[] {
  const apps = db.prepare(`
    SELECT * FROM wholesale_applications 
    WHERE status = ? 
    ORDER BY created_at DESC
  `).all(status) as WholesaleApplication[];

  return apps.map(app => ({
    ...app,
    requested_tier: app.requested_tier_id ? getTierById(app.requested_tier_id) : undefined,
    approved_tier: app.approved_tier_id ? getTierById(app.approved_tier_id) : undefined,
  }));
}

export function getAllApplications(): ApplicationWithTier[] {
  const apps = db.prepare(`
    SELECT * FROM wholesale_applications ORDER BY created_at DESC
  `).all() as WholesaleApplication[];

  return apps.map(app => ({
    ...app,
    requested_tier: app.requested_tier_id ? getTierById(app.requested_tier_id) : undefined,
    approved_tier: app.approved_tier_id ? getTierById(app.approved_tier_id) : undefined,
  }));
}

export function createApplication(data: {
  customer_id?: string;
  email: string;
  company_name: string;
  contact_name: string;
  phone?: string;
  business_type?: string;
  tax_id?: string;
  expected_monthly_volume?: string;
  message?: string;
  requested_tier_id?: number;
}): WholesaleApplication {
  const result = db.prepare(`
    INSERT INTO wholesale_applications 
    (customer_id, email, company_name, contact_name, phone, business_type, tax_id, expected_monthly_volume, message, requested_tier_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    data.customer_id ?? null,
    data.email,
    data.company_name,
    data.contact_name,
    data.phone ?? null,
    data.business_type ?? null,
    data.tax_id ?? null,
    data.expected_monthly_volume ?? null,
    data.message ?? null,
    data.requested_tier_id ?? null
  );

  return getApplicationById(result.lastInsertRowid as number)!;
}

export function approveApplication(
  id: number, 
  tierId: number, 
  reviewedBy: string,
  customerId?: string
): ApplicationWithTier | undefined {
  const app = getApplicationById(id);
  if (!app) return undefined;

  // Update application status
  db.prepare(`
    UPDATE wholesale_applications 
    SET status = 'approved', 
        approved_tier_id = ?, 
        reviewed_by = ?, 
        reviewed_at = datetime('now'),
        customer_id = COALESCE(?, customer_id)
    WHERE id = ?
  `).run(tierId, reviewedBy, customerId ?? null, id);

  // If we have a customer ID, assign them to the tier
  const finalCustomerId = customerId ?? app.customer_id;
  if (finalCustomerId) {
    assignCustomerToTier(finalCustomerId, tierId, reviewedBy, `Approved from application #${id}`);
  }

  return getApplicationById(id);
}

export function rejectApplication(id: number, reviewedBy: string): ApplicationWithTier | undefined {
  db.prepare(`
    UPDATE wholesale_applications 
    SET status = 'rejected', 
        reviewed_by = ?, 
        reviewed_at = datetime('now')
    WHERE id = ?
  `).run(reviewedBy, id);

  return getApplicationById(id);
}

export function countPendingApplications(): number {
  const result = db.prepare("SELECT COUNT(*) as count FROM wholesale_applications WHERE status = 'pending'").get() as { count: number };
  return result.count;
}
