import { json, type LoaderFunctionArgs } from "@remix-run/node";
import { getTierFromTag, calculateTierPrice } from "~/models/tiers.server";
import { calculateProductPrice, getProductMOQ } from "~/models/moq.server";

/**
 * API endpoint to get wholesale pricing for products
 * 
 * Usage:
 * GET /api/pricing?customer_tags=wholesale-gold&products=123,456,789
 * 
 * Returns discounted prices for wholesale customers based on their tier tag
 */
export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const customerTags = url.searchParams.get("customer_tags")?.split(",") || [];
  const productIds = url.searchParams.get("products")?.split(",") || [];
  const variantId = url.searchParams.get("variant_id");
  const originalPrice = parseFloat(url.searchParams.get("price") || "0");

  // Find wholesale tier from customer tags
  let tier = null;
  for (const tag of customerTags) {
    if (tag.startsWith("wholesale-")) {
      tier = getTierFromTag(tag);
      if (tier) break;
    }
  }

  if (!tier) {
    return json({
      isWholesale: false,
      tier: null,
      message: "No wholesale tier found for customer"
    });
  }

  // If specific product pricing is requested
  if (productIds.length > 0 && originalPrice > 0) {
    const productId = productIds[0];
    const { price, discountSource } = calculateProductPrice(
      originalPrice,
      productId,
      tier.id,
      tier.discount_type,
      tier.discount_value,
      variantId || undefined
    );

    const moq = getProductMOQ(productId, variantId || undefined, tier.id);

    return json({
      isWholesale: true,
      tier: {
        id: tier.id,
        name: tier.name,
        slug: tier.slug,
        discount_type: tier.discount_type,
        discount_value: tier.discount_value,
      },
      pricing: {
        original_price: originalPrice,
        wholesale_price: Math.round(price * 100) / 100,
        discount_source: discountSource,
        savings: Math.round((originalPrice - price) * 100) / 100,
        savings_percent: Math.round((1 - price / originalPrice) * 100),
      },
      moq: moq ? moq.min_quantity : 1,
      min_order_total: tier.min_order_total,
    });
  }

  // Return tier info only
  return json({
    isWholesale: true,
    tier: {
      id: tier.id,
      name: tier.name,
      slug: tier.slug,
      discount_type: tier.discount_type,
      discount_value: tier.discount_value,
      min_order_total: tier.min_order_total,
    },
    message: "Wholesale pricing available"
  });
}
