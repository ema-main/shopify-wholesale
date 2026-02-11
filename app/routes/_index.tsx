import { json, type LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData, Link } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  Text,
  BlockStack,
  InlineGrid,
  Box,
  Badge,
  Icon,
  InlineStack,
} from "@shopify/polaris";
import {
  PersonIcon,
  DiscountIcon,
  OrderIcon,
  FormsIcon,
} from "@shopify/polaris-icons";
import { getAllTiers } from "~/models/tiers.server";
import { countPendingApplications } from "~/models/applications.server";
import { countCustomersByTier } from "~/models/customers.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const tiers = getAllTiers();
  const pendingApplications = countPendingApplications();
  const customerCounts = tiers.reduce((acc, tier) => {
    acc[tier.id] = countCustomersByTier(tier.id);
    return acc;
  }, {} as Record<number, number>);

  return json({ tiers, pendingApplications, customerCounts });
}

export default function Index() {
  const { tiers, pendingApplications, customerCounts } = useLoaderData<typeof loader>();
  const totalWholesaleCustomers = Object.values(customerCounts).reduce((a, b) => a + b, 0);

  return (
    <Page title="Wholesale B2B Dashboard">
      <Layout>
        <Layout.Section>
          <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
            <Card>
              <BlockStack gap="200">
                <InlineStack align="space-between">
                  <Text as="h2" variant="headingMd">Wholesale Tiers</Text>
                  <Icon source={DiscountIcon} tone="base" />
                </InlineStack>
                <Text as="p" variant="headingLg">{tiers.length}</Text>
                <Link to="/tiers">
                  <Text as="span" variant="bodySm" tone="subdued">Manage tiers →</Text>
                </Link>
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="200">
                <InlineStack align="space-between">
                  <Text as="h2" variant="headingMd">Wholesale Customers</Text>
                  <Icon source={PersonIcon} tone="base" />
                </InlineStack>
                <Text as="p" variant="headingLg">{totalWholesaleCustomers}</Text>
                <Link to="/customers">
                  <Text as="span" variant="bodySm" tone="subdued">View customers →</Text>
                </Link>
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="200">
                <InlineStack align="space-between">
                  <Text as="h2" variant="headingMd">Pending Applications</Text>
                  <Icon source={FormsIcon} tone="base" />
                </InlineStack>
                <InlineStack gap="200" blockAlign="center">
                  <Text as="p" variant="headingLg">{pendingApplications}</Text>
                  {pendingApplications > 0 && <Badge tone="attention">Needs review</Badge>}
                </InlineStack>
                <Link to="/applications">
                  <Text as="span" variant="bodySm" tone="subdued">Review applications →</Text>
                </Link>
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="200">
                <InlineStack align="space-between">
                  <Text as="h2" variant="headingMd">Quick Order</Text>
                  <Icon source={OrderIcon} tone="base" />
                </InlineStack>
                <Text as="p" variant="bodyMd" tone="subdued">Bulk ordering tool</Text>
                <Link to="/quick-order">
                  <Text as="span" variant="bodySm" tone="subdued">Open quick order →</Text>
                </Link>
              </BlockStack>
            </Card>
          </InlineGrid>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">Tier Overview</Text>
              <InlineGrid columns={{ xs: 1, md: 3 }} gap="400">
                {tiers.map((tier) => (
                  <Box
                    key={tier.id}
                    padding="400"
                    background="bg-surface-secondary"
                    borderRadius="200"
                  >
                    <BlockStack gap="200">
                      <InlineStack align="space-between">
                        <Text as="h3" variant="headingMd">{tier.name}</Text>
                        <Badge tone={
                          tier.slug === "gold" ? "success" :
                          tier.slug === "silver" ? "info" : "warning"
                        }>
                          {tier.discount_type === "percentage" 
                            ? `${tier.discount_value}% off`
                            : `$${tier.discount_value} off`
                          }
                        </Badge>
                      </InlineStack>
                      <Text as="p" variant="bodySm" tone="subdued">
                        {tier.description || "No description"}
                      </Text>
                      <Text as="p" variant="bodySm">
                        Min. order: ${tier.min_order_total}
                      </Text>
                      <Text as="p" variant="bodySm">
                        {customerCounts[tier.id] || 0} customers
                      </Text>
                    </BlockStack>
                  </Box>
                ))}
              </InlineGrid>
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">How it works</Text>
              <Text as="p" variant="bodyMd">
                1. <strong>Tiers</strong> — Define wholesale pricing levels (Bronze, Silver, Gold) with discount percentages or fixed amounts.
              </Text>
              <Text as="p" variant="bodyMd">
                2. <strong>Tag Customers</strong> — Assign customers to tiers. They get tagged with <code>wholesale-bronze</code>, <code>wholesale-silver</code>, or <code>wholesale-gold</code>.
              </Text>
              <Text as="p" variant="bodyMd">
                3. <strong>Applications</strong> — Customers can apply for wholesale access through the application form.
              </Text>
              <Text as="p" variant="bodyMd">
                4. <strong>MOQ</strong> — Set minimum order quantities per product or globally per tier.
              </Text>
              <Text as="p" variant="bodyMd">
                5. <strong>Quick Order</strong> — Wholesale customers can bulk-add items using SKU + quantity.
              </Text>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
