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
  EmptyState,
  Banner,
} from "@shopify/polaris";
import { getAllTiers, type Tier } from "~/models/tiers.server";
import { 
  getAllCustomerTiers, 
  assignCustomerToTier, 
  removeCustomerFromTier,
  type CustomerWithTier 
} from "~/models/customers.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const tiers = getAllTiers();
  const customers = getAllCustomerTiers();
  return json({ tiers, customers });
}

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "assign") {
    const customerId = formData.get("customer_id") as string;
    const tierId = parseInt(formData.get("tier_id") as string);
    const notes = formData.get("notes") as string;

    assignCustomerToTier(customerId, tierId, "admin", notes);
    return json({ success: true, message: "Customer assigned to tier" });
  }

  if (intent === "remove") {
    const customerId = formData.get("customer_id") as string;
    removeCustomerFromTier(customerId);
    return json({ success: true, message: "Customer removed from tier" });
  }

  return json({ success: false, message: "Unknown action" }, { status: 400 });
}

export default function Customers() {
  const { tiers, customers } = useLoaderData<typeof loader>();
  const submit = useSubmit();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const [modalOpen, setModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    customer_id: "",
    tier_id: tiers[0]?.id.toString() || "",
    notes: "",
  });

  const handleAssign = useCallback(() => {
    const data = new FormData();
    data.set("intent", "assign");
    data.set("customer_id", formData.customer_id);
    data.set("tier_id", formData.tier_id);
    data.set("notes", formData.notes);
    submit(data, { method: "post" });
    setModalOpen(false);
    setFormData({ customer_id: "", tier_id: tiers[0]?.id.toString() || "", notes: "" });
  }, [formData, submit, tiers]);

  const handleRemove = useCallback((customerId: string) => {
    if (!confirm("Remove this customer from wholesale pricing?")) return;
    const data = new FormData();
    data.set("intent", "remove");
    data.set("customer_id", customerId);
    submit(data, { method: "post" });
  }, [submit]);

  const getTierBadgeTone = (slug: string) => {
    if (slug === "gold") return "success";
    if (slug === "silver") return "info";
    return "warning";
  };

  const rows = customers.map((customer) => [
    <Text key={`id-${customer.customer_id}`} as="span" fontWeight="semibold">
      {customer.customer_id}
    </Text>,
    customer.tier ? (
      <Badge key={`tier-${customer.customer_id}`} tone={getTierBadgeTone(customer.tier.slug)}>
        {customer.tier.name}
      </Badge>
    ) : "-",
    customer.tier ? (
      customer.tier.discount_type === "percentage" 
        ? `${customer.tier.discount_value}%` 
        : `$${customer.tier.discount_value}`
    ) : "-",
    new Date(customer.approved_at).toLocaleDateString(),
    customer.notes || "-",
    <InlineStack key={`actions-${customer.customer_id}`} gap="200">
      <Button size="slim" tone="critical" onClick={() => handleRemove(customer.customer_id)}>
        Remove
      </Button>
    </InlineStack>
  ]);

  return (
    <Page
      title="Wholesale Customers"
      primaryAction={{
        content: "Assign customer",
        onAction: () => setModalOpen(true),
      }}
      backAction={{ content: "Dashboard", url: "/" }}
    >
      <Layout>
        <Layout.Section>
          <Banner>
            <Text as="p">
              Enter a Shopify Customer ID to assign them to a wholesale tier. 
              In production, integrate with Shopify Admin API to search customers and sync tags.
            </Text>
          </Banner>
        </Layout.Section>

        <Layout.Section>
          <Card>
            {customers.length === 0 ? (
              <EmptyState
                heading="No wholesale customers yet"
                action={{ content: "Assign first customer", onAction: () => setModalOpen(true) }}
                image=""
              >
                <p>Assign customers to wholesale tiers to give them special pricing.</p>
              </EmptyState>
            ) : (
              <DataTable
                columnContentTypes={["text", "text", "text", "text", "text", "text"]}
                headings={["Customer ID", "Tier", "Discount", "Assigned", "Notes", "Actions"]}
                rows={rows}
              />
            )}
          </Card>
        </Layout.Section>
      </Layout>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Assign Customer to Tier"
        primaryAction={{
          content: "Assign",
          onAction: handleAssign,
          loading: isSubmitting,
          disabled: !formData.customer_id || !formData.tier_id,
        }}
        secondaryActions={[
          { content: "Cancel", onAction: () => setModalOpen(false) }
        ]}
      >
        <Modal.Section>
          <FormLayout>
            <TextField
              label="Shopify Customer ID"
              value={formData.customer_id}
              onChange={(v) => setFormData(prev => ({ ...prev, customer_id: v }))}
              placeholder="gid://shopify/Customer/123456789"
              helpText="Enter the Shopify Customer GID or numeric ID"
              autoComplete="off"
            />
            <Select
              label="Wholesale Tier"
              options={tiers.map(t => ({
                label: `${t.name} (${t.discount_type === "percentage" ? `${t.discount_value}%` : `$${t.discount_value}`} off)`,
                value: t.id.toString()
              }))}
              value={formData.tier_id}
              onChange={(v) => setFormData(prev => ({ ...prev, tier_id: v }))}
            />
            <TextField
              label="Notes (optional)"
              value={formData.notes}
              onChange={(v) => setFormData(prev => ({ ...prev, notes: v }))}
              multiline={2}
              autoComplete="off"
            />
          </FormLayout>
        </Modal.Section>
      </Modal>
    </Page>
  );
}
