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
  Badge,
  InlineStack,
  BlockStack,
  Banner,
} from "@shopify/polaris";
import { 
  getAllTiers, 
  createTier, 
  updateTier, 
  deleteTier,
  type Tier 
} from "~/models/tiers.server";
import { countCustomersByTier } from "~/models/customers.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const tiers = getAllTiers();
  const customerCounts = tiers.reduce((acc, tier) => {
    acc[tier.id] = countCustomersByTier(tier.id);
    return acc;
  }, {} as Record<number, number>);
  
  return json({ tiers, customerCounts });
}

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "create") {
    const name = formData.get("name") as string;
    const slug = formData.get("slug") as string || name.toLowerCase().replace(/\s+/g, "-");
    const discountType = formData.get("discount_type") as "percentage" | "fixed";
    const discountValue = parseFloat(formData.get("discount_value") as string) || 0;
    const minOrderTotal = parseFloat(formData.get("min_order_total") as string) || 0;
    const description = formData.get("description") as string;
    const sortOrder = parseInt(formData.get("sort_order") as string) || 0;

    createTier({ name, slug, discount_type: discountType, discount_value: discountValue, min_order_total: minOrderTotal, description, sort_order: sortOrder });
    return json({ success: true, message: "Tier created" });
  }

  if (intent === "update") {
    const id = parseInt(formData.get("id") as string);
    const updates: Partial<Tier> = {};
    
    if (formData.has("name")) updates.name = formData.get("name") as string;
    if (formData.has("slug")) updates.slug = formData.get("slug") as string;
    if (formData.has("discount_type")) updates.discount_type = formData.get("discount_type") as "percentage" | "fixed";
    if (formData.has("discount_value")) updates.discount_value = parseFloat(formData.get("discount_value") as string);
    if (formData.has("min_order_total")) updates.min_order_total = parseFloat(formData.get("min_order_total") as string);
    if (formData.has("description")) updates.description = formData.get("description") as string;
    if (formData.has("sort_order")) updates.sort_order = parseInt(formData.get("sort_order") as string);

    updateTier(id, updates);
    return json({ success: true, message: "Tier updated" });
  }

  if (intent === "delete") {
    const id = parseInt(formData.get("id") as string);
    deleteTier(id);
    return json({ success: true, message: "Tier deleted" });
  }

  return json({ success: false, message: "Unknown action" }, { status: 400 });
}

export default function Tiers() {
  const { tiers, customerCounts } = useLoaderData<typeof loader>();
  const submit = useSubmit();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTier, setEditingTier] = useState<Tier | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    discount_type: "percentage" as "percentage" | "fixed",
    discount_value: "0",
    min_order_total: "0",
    description: "",
    sort_order: "0",
  });

  const openCreateModal = useCallback(() => {
    setEditingTier(null);
    setFormData({
      name: "",
      slug: "",
      discount_type: "percentage",
      discount_value: "0",
      min_order_total: "0",
      description: "",
      sort_order: String(tiers.length + 1),
    });
    setModalOpen(true);
  }, [tiers.length]);

  const openEditModal = useCallback((tier: Tier) => {
    setEditingTier(tier);
    setFormData({
      name: tier.name,
      slug: tier.slug,
      discount_type: tier.discount_type,
      discount_value: String(tier.discount_value),
      min_order_total: String(tier.min_order_total),
      description: tier.description || "",
      sort_order: String(tier.sort_order),
    });
    setModalOpen(true);
  }, []);

  const handleSubmit = useCallback(() => {
    const data = new FormData();
    data.set("intent", editingTier ? "update" : "create");
    if (editingTier) data.set("id", String(editingTier.id));
    
    Object.entries(formData).forEach(([key, value]) => {
      data.set(key, value);
    });

    submit(data, { method: "post" });
    setModalOpen(false);
  }, [editingTier, formData, submit]);

  const handleDelete = useCallback((id: number) => {
    if (!confirm("Are you sure you want to delete this tier?")) return;
    
    const data = new FormData();
    data.set("intent", "delete");
    data.set("id", String(id));
    submit(data, { method: "post" });
  }, [submit]);

  const rows = tiers.map((tier) => [
    <Text key={`name-${tier.id}`} as="span" fontWeight="semibold">{tier.name}</Text>,
    <Badge key={`badge-${tier.id}`} tone={
      tier.slug === "gold" ? "success" :
      tier.slug === "silver" ? "info" : "warning"
    }>
      {`wholesale-${tier.slug}`}
    </Badge>,
    tier.discount_type === "percentage" 
      ? `${tier.discount_value}%` 
      : `$${tier.discount_value}`,
    `$${tier.min_order_total}`,
    customerCounts[tier.id] || 0,
    <InlineStack key={`actions-${tier.id}`} gap="200">
      <Button size="slim" onClick={() => openEditModal(tier)}>Edit</Button>
      <Button size="slim" tone="critical" onClick={() => handleDelete(tier.id)}>Delete</Button>
    </InlineStack>
  ]);

  return (
    <Page
      title="Wholesale Tiers"
      primaryAction={{
        content: "Create tier",
        onAction: openCreateModal,
      }}
      backAction={{ content: "Dashboard", url: "/" }}
    >
      <Layout>
        <Layout.Section>
          <Card>
            <DataTable
              columnContentTypes={["text", "text", "text", "text", "numeric", "text"]}
              headings={["Name", "Customer Tag", "Discount", "Min. Order", "Customers", "Actions"]}
              rows={rows}
            />
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Banner>
            <Text as="p">
              Customers are assigned to tiers using Shopify customer tags. 
              When you assign a customer to the Gold tier, they get tagged with <code>wholesale-gold</code>.
            </Text>
          </Banner>
        </Layout.Section>
      </Layout>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTier ? "Edit Tier" : "Create Tier"}
        primaryAction={{
          content: editingTier ? "Save" : "Create",
          onAction: handleSubmit,
          loading: isSubmitting,
        }}
        secondaryActions={[
          { content: "Cancel", onAction: () => setModalOpen(false) }
        ]}
      >
        <Modal.Section>
          <FormLayout>
            <TextField
              label="Tier Name"
              value={formData.name}
              onChange={(v) => setFormData(prev => ({ 
                ...prev, 
                name: v,
                slug: editingTier ? prev.slug : v.toLowerCase().replace(/\s+/g, "-")
              }))}
              autoComplete="off"
            />
            <TextField
              label="Slug (used in customer tag)"
              value={formData.slug}
              onChange={(v) => setFormData(prev => ({ ...prev, slug: v }))}
              helpText={`Tag: wholesale-${formData.slug || "..."}`}
              autoComplete="off"
            />
            <Select
              label="Discount Type"
              options={[
                { label: "Percentage off", value: "percentage" },
                { label: "Fixed amount off", value: "fixed" },
              ]}
              value={formData.discount_type}
              onChange={(v) => setFormData(prev => ({ ...prev, discount_type: v as "percentage" | "fixed" }))}
            />
            <TextField
              label={formData.discount_type === "percentage" ? "Discount (%)" : "Discount ($)"}
              type="number"
              value={formData.discount_value}
              onChange={(v) => setFormData(prev => ({ ...prev, discount_value: v }))}
              autoComplete="off"
            />
            <TextField
              label="Minimum Order Total ($)"
              type="number"
              value={formData.min_order_total}
              onChange={(v) => setFormData(prev => ({ ...prev, min_order_total: v }))}
              helpText="Minimum cart value required for wholesale pricing"
              autoComplete="off"
            />
            <TextField
              label="Description"
              value={formData.description}
              onChange={(v) => setFormData(prev => ({ ...prev, description: v }))}
              multiline={2}
              autoComplete="off"
            />
            <TextField
              label="Sort Order"
              type="number"
              value={formData.sort_order}
              onChange={(v) => setFormData(prev => ({ ...prev, sort_order: v }))}
              autoComplete="off"
            />
          </FormLayout>
        </Modal.Section>
      </Modal>
    </Page>
  );
}
