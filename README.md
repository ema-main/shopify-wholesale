# Shopify Wholesale B2B App

A Shopify app for wholesale/B2B pricing with tiered discounts, minimum order quantities, and customer management.

## Features

- **Customer Tiers** — Bronze, Silver, Gold wholesale levels with different discount rates
- **Tiered Pricing** — Percentage or fixed-amount discounts per tier
- **Minimum Order Quantities** — Set MOQ per product, variant, or tier
- **Product-Specific Pricing** — Override tier discounts for specific products
- **Wholesale Application Form** — Let customers apply for wholesale access
- **Quick Order Form** — Bulk add items to cart by SKU + quantity

## Tech Stack

- **Remix** — React-based framework (Shopify's preferred app framework)
- **Polaris** — Shopify's design system for admin UI
- **SQLite** — Local database with WAL mode (via better-sqlite3)
- **TypeScript** — Type-safe development

## Getting Started

### Prerequisites

- Node.js 20+
- npm or pnpm

### Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at http://localhost:5173

### Database

The app uses SQLite for local data storage. The database is automatically created at `data/wholesale.db` with WAL mode enabled for better concurrent access.

Default tiers are seeded on first run:
- **Bronze** — 10% off, $100 min order
- **Silver** — 15% off, $500 min order
- **Gold** — 20% off, $1,000 min order

## Routes

### Admin UI

| Route | Description |
|-------|-------------|
| `/` | Dashboard with overview stats |
| `/tiers` | Manage wholesale tiers (create, edit, delete) |
| `/customers` | Assign customers to tiers |
| `/applications` | Review wholesale applications |
| `/moq` | Set MOQ and product-specific pricing |
| `/quick-order` | Bulk order form for wholesale customers |
| `/apply` | Public wholesale application form |

### API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/pricing` | Get wholesale pricing for products |
| `POST /api/application` | Submit wholesale application |

## API Usage

### Get Wholesale Pricing

```bash
GET /api/pricing?customer_tags=wholesale-gold&products=123&price=99.99

Response:
{
  "isWholesale": true,
  "tier": {
    "name": "Gold",
    "discount_type": "percentage",
    "discount_value": 20
  },
  "pricing": {
    "original_price": 99.99,
    "wholesale_price": 79.99,
    "savings": 20.00,
    "savings_percent": 20
  },
  "moq": 1,
  "min_order_total": 1000
}
```

### Submit Wholesale Application

```bash
POST /api/application
Content-Type: application/json

{
  "email": "business@example.com",
  "company_name": "ABC Company",
  "contact_name": "John Doe",
  "business_type": "retailer",
  "requested_tier": "gold"
}
```

## Customer Tags

The app uses Shopify customer tags to identify wholesale tiers:

- `wholesale-bronze` — Bronze tier
- `wholesale-silver` — Silver tier
- `wholesale-gold` — Gold tier

When a customer is assigned to a tier in the app, they should also be tagged in Shopify (manual or via API integration).

## Shopify Integration

For production deployment, you'll need to:

1. **Create a Shopify App** in the Partner Dashboard
2. **Configure OAuth** with appropriate scopes
3. **Implement Customer Tagging** via Admin API when assigning tiers
4. **Theme Integration** to show wholesale prices on storefront
5. **Cart Validation** to enforce MOQ and min order totals

### Required Shopify Scopes

- `read_products` — Fetch product data
- `write_products` — Update product metafields (optional)
- `read_customers` — Access customer data and tags
- `write_customers` — Update customer tags and metafields

## Database Schema

### tiers
Wholesale tier definitions with discount type/value and min order totals.

### customer_tiers
Customer-to-tier assignments with approval tracking.

### wholesale_applications
Pending and processed wholesale applications.

### product_moq
Minimum order quantity rules per product/variant/tier.

### product_tier_pricing
Product-specific discount overrides by tier.

## Development

```bash
# Run development server
npm run dev

# Type check
npm run typecheck

# Build for production
npm run build

# Start production server
npm start
```

## License

MIT
