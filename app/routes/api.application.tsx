import { json, type ActionFunctionArgs } from "@remix-run/node";
import { createApplication } from "~/models/applications.server";
import { getAllTiers } from "~/models/tiers.server";

/**
 * API endpoint for wholesale application submissions
 * 
 * POST /api/application
 * Content-Type: application/json
 * 
 * {
 *   "email": "business@example.com",
 *   "company_name": "ABC Company",
 *   "contact_name": "John Doe",
 *   "phone": "+1234567890",
 *   "business_type": "retailer",
 *   "tax_id": "123-45-6789",
 *   "expected_monthly_volume": "5000_10000",
 *   "message": "We're interested in wholesale pricing",
 *   "requested_tier": "gold"
 * }
 */
export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const body = await request.json();
    
    // Validation
    if (!body.email || !body.company_name || !body.contact_name) {
      return json({ 
        error: "Missing required fields: email, company_name, contact_name" 
      }, { status: 400 });
    }

    // Find requested tier by slug if provided
    let requestedTierId: number | undefined;
    if (body.requested_tier) {
      const tiers = getAllTiers();
      const tier = tiers.find(t => 
        t.slug === body.requested_tier || 
        t.name.toLowerCase() === body.requested_tier.toLowerCase()
      );
      requestedTierId = tier?.id;
    }

    const application = createApplication({
      customer_id: body.customer_id,
      email: body.email,
      company_name: body.company_name,
      contact_name: body.contact_name,
      phone: body.phone,
      business_type: body.business_type,
      tax_id: body.tax_id,
      expected_monthly_volume: body.expected_monthly_volume,
      message: body.message,
      requested_tier_id: requestedTierId,
    });

    return json({
      success: true,
      message: "Application submitted successfully",
      application_id: application.id,
    });
  } catch (error) {
    console.error("Application submission error:", error);
    return json({ 
      error: "Failed to process application" 
    }, { status: 500 });
  }
}

// GET endpoint to check application status
export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const email = url.searchParams.get("email");

  if (!email) {
    return json({ error: "Email parameter required" }, { status: 400 });
  }

  // In production, implement proper lookup
  return json({
    message: "Check application status by email",
    note: "Implement status lookup in production"
  });
}

// Export for type checking (optional)
import type { LoaderFunctionArgs } from "@remix-run/node";
