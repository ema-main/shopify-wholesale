import db, { type ProductMOQ, type ProductTierPricing } from "~/db.server";

export type { ProductMOQ, ProductTierPricing };

// Minimum Order Quantity management

export function getProductMOQ(productId: string, variantId?: string, tierId?: number): ProductMOQ | undefined {
  // First try to find tier-specific MOQ
  if (tierId) {
    const tierMoq = db.prepare(`
      SELECT * FROM product_moq 
      WHERE product_id = ? AND (variant_id = ? OR variant_id IS NULL) AND tier_id = ?
      ORDER BY variant_id DESC NULLS LAST
      LIMIT 1
    `).get(productId, variantId ?? null, tierId) as ProductMOQ | undefined;
    if (tierMoq) return tierMoq;
  }

  // Fall back to general product MOQ
  return db.prepare(`
    SELECT * FROM product_moq 
    WHERE product_id = ? AND (variant_id = ? OR variant_id IS NULL) AND tier_id IS NULL
    ORDER BY variant_id DESC NULLS LAST
    LIMIT 1
  `).get(productId, variantId ?? null) as ProductMOQ | undefined;
}

export function setProductMOQ(
  productId: string, 
  minQuantity: number, 
  variantId?: string, 
  tierId?: number
): ProductMOQ {
  // Delete existing MOQ for this combination
  db.prepare(`
    DELETE FROM product_moq 
    WHERE product_id = ? AND variant_id IS ? AND tier_id IS ?
  `).run(productId, variantId ?? null, tierId ?? null);

  const result = db.prepare(`
    INSERT INTO product_moq (product_id, variant_id, min_quantity, tier_id)
    VALUES (?, ?, ?, ?)
  `).run(productId, variantId ?? null, minQuantity, tierId ?? null);

  return db.prepare("SELECT * FROM product_moq WHERE id = ?").get(result.lastInsertRowid) as ProductMOQ;
}

export function deleteProductMOQ(id: number): boolean {
  const result = db.prepare("DELETE FROM product_moq WHERE id = ?").run(id);
  return result.changes > 0;
}

export function getAllProductMOQs(): ProductMOQ[] {
  return db.prepare("SELECT * FROM product_moq ORDER BY product_id, variant_id").all() as ProductMOQ[];
}

// Product-specific tier pricing overrides

export function getProductTierPricing(
  productId: string, 
  tierId: number, 
  variantId?: string
): ProductTierPricing | undefined {
  return db.prepare(`
    SELECT * FROM product_tier_pricing 
    WHERE product_id = ? AND tier_id = ? AND (variant_id = ? OR variant_id IS NULL)
    ORDER BY variant_id DESC NULLS LAST
    LIMIT 1
  `).get(productId, tierId, variantId ?? null) as ProductTierPricing | undefined;
}

export function setProductTierPricing(
  productId: string,
  tierId: number,
  discountType: "percentage" | "fixed",
  discountValue: number,
  variantId?: string
): ProductTierPricing {
  // Use INSERT OR REPLACE
  db.prepare(`
    INSERT OR REPLACE INTO product_tier_pricing (product_id, variant_id, tier_id, discount_type, discount_value)
    VALUES (?, ?, ?, ?, ?)
  `).run(productId, variantId ?? null, tierId, discountType, discountValue);

  return getProductTierPricing(productId, tierId, variantId)!;
}

export function deleteProductTierPricing(id: number): boolean {
  const result = db.prepare("DELETE FROM product_tier_pricing WHERE id = ?").run(id);
  return result.changes > 0;
}

export function getAllProductTierPricing(): ProductTierPricing[] {
  return db.prepare(`
    SELECT * FROM product_tier_pricing ORDER BY product_id, tier_id
  `).all() as ProductTierPricing[];
}

// Calculate final price for a product considering tier-specific overrides
export function calculateProductPrice(
  originalPrice: number,
  productId: string,
  tierId: number,
  tierDiscountType: "percentage" | "fixed",
  tierDiscountValue: number,
  variantId?: string
): { price: number; discountSource: "product" | "tier" } {
  // Check for product-specific pricing first
  const productPricing = getProductTierPricing(productId, tierId, variantId);
  
  if (productPricing) {
    if (productPricing.discount_type === "percentage") {
      return {
        price: originalPrice * (1 - productPricing.discount_value / 100),
        discountSource: "product"
      };
    } else {
      return {
        price: Math.max(0, originalPrice - productPricing.discount_value),
        discountSource: "product"
      };
    }
  }

  // Fall back to tier-level discount
  if (tierDiscountType === "percentage") {
    return {
      price: originalPrice * (1 - tierDiscountValue / 100),
      discountSource: "tier"
    };
  } else {
    return {
      price: Math.max(0, originalPrice - tierDiscountValue),
      discountSource: "tier"
    };
  }
}
