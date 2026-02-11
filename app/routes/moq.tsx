import { json, type ActionFunctionArgs, type LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData, useSubmit, useNavigation } from "@remix-run/react";
import { useState, useCallback } from "react";
import {
  Page,
  Layout,
  Card,
  DataTable,
  Button,
  Modal,
  FormLayout,
  TextField,
  Select,
  Text,
  InlineStack,
  BlockStack,
  Banner,
  EmptyState,
  Tabs,
} from "@shopify/polaris";
import { getAllTiers, type Tier } from "~/models/tiers.server";
import { 
  getAllProductMOQs, 
  setProductMOQ, 
  deleteProductMOQ,
  getAllProductTierPricing,
  setProductTierPricing,
  deleteProductTierPricing,
  type ProductMOQ,
  type ProductTierPricing
} from "~/models/moq.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const tiers = getAllTiers();
  const moqs = getAllProductMOQs();
  const pricings = getAllProductTierPricing();
  return json({ tiers, moqs, pricings });
}

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "create_moq") {
    const productId = formData.get("product_id") as string;
    const variantId = formData.get("variant_id") as string || undefined;
    const minQuantity = parseInt(formData.get("min_quantity") as string);
    const tierId = formData.get("tier_id") as string;

    setProductMOQ(productId, minQuantity, variantId, tierId ? parseInt(tierId) : undefined);
    return json({ success: true, message: "MOQ created" });
  }

  if (intent === "delete_moq") {
    const id = parseInt(formData.get("id") as string);
    deleteProductMOQ(id);
    return json({ success: true, message: "MOQ deleted" });
  }

  if (intent === "create_pricing") {
    const productId = formData.get("product_id") as string;
    const variantId = formData.get("variant_id") as string || undefined;
    const tierId = parseInt(formData.get("tier_id") as string);
    const discountType = formData.get("discount_type") as "percentage" | "fixed";
    const discountValue = parseFloat(formData.get("discount_value") as string);

    setProductTierPricing(productId, tierId, discountType, discountValue, variantId);
    return json({ success: true, message: "Product pricing created" });
  }

  if (intent === "delete_pricing") {
    const id = parseInt(formData.get("id") as string);
    deleteProductTierPricing(id);
    return json({ success: true, message: "Product pricing deleted" });
  }

  return json({ success: false, message: "Unknown action" }, { status: 400 });
}

export default function MOQ() {
  const { tiers, moqs, pricings } = useLoaderData<typeof loader>();
  const submit = useSubmit();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const [selectedTab, setSelectedTab] = useState(0);
  const [moqModalOpen, setMoqModalOpen] = useState(false);
  const [pricingModalOpen, setPricingModalOpen] = useState(false);

  const [moqForm, setMoqForm] = useState({
    product_id: "",
    variant_id: "",
    min_quantity: "1",
    tier_id: "",
  });

  const [pricingForm, setPricingForm] = useState({
    product_id: "",
    variant_id: "",
    tier_id: tiers[0]?.id.toString() || "",
    discount_type: "percentage" as "percentage" | "fixed",
    discount_value: "0",
  });

  const tabs = [
    { id: "moq", content: "Minimum Order Quantities", panelID: "moq-panel" },
    { id: "pricing", content: "Product-Specific Pricing", panelID: "pricing-panel" },
  ];

  const handleCreateMOQ = useCallback(() => {
    const data = new FormData();
    data.set("intent", "create_moq");
    Object.entries(moqForm).forEach(([key, value]) => {
      if (value) data.set(key, value);
    });
    submit(data, { method: "post" });
    setMoqModalOpen(false);
    setMoqForm({ product_id: "", variant_id: "", min_quantity: "1", tier_id: "" });
  }, [moqForm, submit]);

  const handleDeleteMOQ = useCallback((id: number) => {
    if (!confirm("Delete this MOQ rule?")) return;
    const data = new FormData();
    data.set("intent", "delete_moq");
    data.set("id", id.toString());
    submit(data, { method: "post" });
  }, [submit]);

  const handleCreatePricing = useCallback(() => {
    const data = new FormData();
    data.set("intent", "create_pricing");
    Object.entries(pricingForm).forEach(([key, value]) => {
      if (value) data.set(key, value);
    });
    submit(data, { method: "post" });
    setPricingModalOpen(false);
    setPricingForm({ product_id: "", variant_id: "", tier_id: tiers[0]?.id.toString() || "", discount_type: "percentage", discount_value: "0" });
  }, [pricingForm, submit, tiers]);

  const handleDeletePricing = useCallback((id: number) => {
    if (!confirm("Delete this pricing rule?")) return;
    const data = new FormData();
    data.set("intent", "delete_pricing");
    data.set("id", id.toString());
    submit(data, { method: "post" });
  }, [submit]);

  const getTierName = (tierId: number | null) => {
    if (!tierId) return "All Tiers";
    const tier = tiers.find(t => t.id === tierId);
    return tier?.name || "Unknown";
  };

  const moqRows = moqs.map((moq) => [
    <Text key={`product-${moq.id}`} as="span" fontWeight="semibold">{moq.product_id}</Text>,
    moq.variant_id || "All variants",
    moq.min_quantity,
    getTierName(moq.tier_id),
    <Button key={`delete-${moq.id}`} size="slim" tone="critical" onClick={() => handleDeleteMOQ(moq.id)}>
      Delete
    </Button>
  ]);

  const pricingRows = pricings.map((pricing) => [
    <Text key={`product-${pricing.id}`} as="span" fontWeight="semibold">{pricing.product_id}</Text>,
    pricing.variant_id || "All variants",
    getTierName(pricing.tier_id),
    pricing.discount_type === "percentage" ? `${pricing.discount_value}%` : `$${pricing.discount_value}`,
    <Button key={`delete-${pricing.id}`} size="slim" tone="critical" onClick={() => handleDeletePricing(pricing.id)}>
      Delete
    </Button>
  ]);

  return (
    <Page
      title="MOQ & Product Pricing"
      backAction={{ content: "Dashboard", url: "/" }}
    >
      <Layout>
        <Layout.Section>
          <Banner>
            <Text as="p">
              Set minimum order quantities per product/variant and override tier discounts for specific products.
              In production, integrate with Shopify's product picker for easy selection.
            </Text>
          </Banner>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <Tabs tabs={tabs} selected={selectedTab} onSelect={setSelectedTab}>
              {selectedTab === 0 ? (
                <BlockStack gap="400">
                  <InlineStack align="space-between">
                    <Text as="h2" variant="headingMd">Minimum Order Quantities</Text>
                    <Button onClick={() => setMoqModalOpen(true)}>Add MOQ Rule</Button>
                  </InlineStack>

                  {moqs.length === 0 ? (
                    <EmptyState
                      heading="No MOQ rules set"
                      action={{ content: "Add MOQ Rule", onAction: () => setMoqModalOpen(true) }}
                      image=""
                    >
                      <p>Define minimum order quantities for products or variants.</p>
                    </EmptyState>
                  ) : (
                    <DataTable
                      columnContentTypes={["text", "text", "numeric", "text", "text"]}
                      headings={["Product ID", "Variant", "Min Qty", "Tier", "Actions"]}
                      rows={moqRows}
                    />
                  )}
                </BlockStack>
              ) : (
                <BlockStack gap="400">
                  <InlineStack align="space-between">
                    <Text as="h2" variant="headingMd">Product-Specific Pricing</Text>
                    <Button onClick={() => setPricingModalOpen(true)}>Add Pricing Rule</Button>
                  </InlineStack>

                  {pricings.length === 0 ? (
                    <EmptyState
                      heading="No product-specific pricing"
                      action={{ content: "Add Pricing Rule", onAction: () => setPricingModalOpen(true) }}
                      image=""
                    >
                      <p>Override tier discounts for specific products.</p>
                    </EmptyState>
                  ) : (
                    <DataTable
                      columnContentTypes={["text", "text", "text", "text", "text"]}
                      headings={["Product ID", "Variant", "Tier", "Discount", "Actions"]}
                      rows={pricingRows}
                    />
                  )}
                </BlockStack>
              )}
            </Tabs>
          </Card>
        </Layout.Section>
      </Layout>

      {/* MOQ Modal */}
      <Modal
        open={moqModalOpen}
        onClose={() => setMoqModalOpen(false)}
        title="Add MOQ Rule"
        primaryAction={{
          content: "Create",
          onAction: handleCreateMOQ,
          loading: isSubmitting,
          disabled: !moqForm.product_id || !moqForm.min_quantity,
        }}
        secondaryActions={[
          { content: "Cancel", onAction: () => setMoqModalOpen(false) }
        ]}
      >
        <Modal.Section>
          <FormLayout>
            <TextField
              label="Product ID"
              value={moqForm.product_id}
              onChange={(v) => setMoqForm(prev => ({ ...prev, product_id: v }))}
              placeholder="gid://shopify/Product/123456"
              helpText="Shopify Product GID or numeric ID"
              autoComplete="off"
            />
            <TextField
              label="Variant ID (optional)"
              value={moqForm.variant_id}
              onChange={(v) => setMoqForm(prev => ({ ...prev, variant_id: v }))}
              placeholder="gid://shopify/ProductVariant/123456"
              helpText="Leave blank to apply to all variants"
              autoComplete="off"
            />
            <TextField
              label="Minimum Quantity"
              type="number"
              value={moqForm.min_quantity}
              onChange={(v) => setMoqForm(prev => ({ ...prev, min_quantity: v }))}
              min={1}
              autoComplete="off"
            />
            <Select
              label="Apply to Tier"
              options={[
                { label: "All Tiers", value: "" },
                ...tiers.map(t => ({ label: t.name, value: t.id.toString() }))
              ]}
              value={moqForm.tier_id}
              onChange={(v) => setMoqForm(prev => ({ ...prev, tier_id: v }))}
            />
          </FormLayout>
        </Modal.Section>
      </Modal>

      {/* Pricing Modal */}
      <Modal
        open={pricingModalOpen}
        onClose={() => setPricingModalOpen(false)}
        title="Add Product-Specific Pricing"
        primaryAction={{
          content: "Create",
          onAction: handleCreatePricing,
          loading: isSubmitting,
          disabled: !pricingForm.product_id || !pricingForm.tier_id,
        }}
        secondaryActions={[
          { content: "Cancel", onAction: () => setPricingModalOpen(false) }
        ]}
      >
        <Modal.Section>
          <FormLayout>
            <TextField
              label="Product ID"
              value={pricingForm.product_id}
              onChange={(v) => setPricingForm(prev => ({ ...prev, product_id: v }))}
              placeholder="gid://shopify/Product/123456"
              autoComplete="off"
            />
            <TextField
              label="Variant ID (optional)"
              value={pricingForm.variant_id}
              onChange={(v) => setPricingForm(prev => ({ ...prev, variant_id: v }))}
              placeholder="gid://shopify/ProductVariant/123456"
              autoComplete="off"
            />
            <Select
              label="Tier"
              options={tiers.map(t => ({ label: t.name, value: t.id.toString() }))}
              value={pricingForm.tier_id}
              onChange={(v) => setPricingForm(prev => ({ ...prev, tier_id: v }))}
            />
            <Select
              label="Discount Type"
              options={[
                { label: "Percentage off", value: "percentage" },
                { label: "Fixed amount off", value: "fixed" },
              ]}
              value={pricingForm.discount_type}
              onChange={(v) => setPricingForm(prev => ({ ...prev, discount_type: v as "percentage" | "fixed" }))}
            />
            <TextField
              label={pricingForm.discount_type === "percentage" ? "Discount (%)" : "Discount ($)"}
              type="number"
              value={pricingForm.discount_value}
              onChange={(v) => setPricingForm(prev => ({ ...prev, discount_value: v }))}
              autoComplete="off"
            />
          </FormLayout>
        </Modal.Section>
      </Modal>
    </Page>
  );
}
