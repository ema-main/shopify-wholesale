import { json, type ActionFunctionArgs, type LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData, useSubmit, useNavigation } from "@remix-run/react";
import { useState, useCallback } from "react";
import {
  Page,
  Layout,
  Card,
  Tabs,
  Text,
  Badge,
  Button,
  Modal,
  Select,
  BlockStack,
  InlineStack,
  Divider,
  Box,
  EmptyState,
} from "@shopify/polaris";
import { getAllTiers } from "~/models/tiers.server";
import { 
  getAllApplications,
  getApplicationsByStatus,
  approveApplication,
  rejectApplication,
  type ApplicationWithTier 
} from "~/models/applications.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "pending";
  
  const tiers = getAllTiers();
  const applications = status === "all" 
    ? getAllApplications()
    : getApplicationsByStatus(status as "pending" | "approved" | "rejected");
  
  return json({ tiers, applications, currentStatus: status });
}

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "approve") {
    const id = parseInt(formData.get("id") as string);
    const tierId = parseInt(formData.get("tier_id") as string);
    const customerId = formData.get("customer_id") as string | null;
    
    approveApplication(id, tierId, "admin", customerId || undefined);
    return json({ success: true, message: "Application approved" });
  }

  if (intent === "reject") {
    const id = parseInt(formData.get("id") as string);
    rejectApplication(id, "admin");
    return json({ success: true, message: "Application rejected" });
  }

  return json({ success: false, message: "Unknown action" }, { status: 400 });
}

export default function Applications() {
  const { tiers, applications, currentStatus } = useLoaderData<typeof loader>();
  const submit = useSubmit();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const [selectedTab, setSelectedTab] = useState(
    currentStatus === "approved" ? 1 : currentStatus === "rejected" ? 2 : currentStatus === "all" ? 3 : 0
  );
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [selectedApp, setSelectedApp] = useState<ApplicationWithTier | null>(null);
  const [approvalTierId, setApprovalTierId] = useState(tiers[0]?.id.toString() || "");

  const tabs = [
    { id: "pending", content: "Pending", panelID: "pending-panel" },
    { id: "approved", content: "Approved", panelID: "approved-panel" },
    { id: "rejected", content: "Rejected", panelID: "rejected-panel" },
    { id: "all", content: "All", panelID: "all-panel" },
  ];

  const handleTabChange = useCallback((index: number) => {
    setSelectedTab(index);
    const status = tabs[index].id;
    window.location.href = `/applications?status=${status}`;
  }, []);

  const openApproveModal = useCallback((app: ApplicationWithTier) => {
    setSelectedApp(app);
    setApprovalTierId(app.requested_tier_id?.toString() || tiers[0]?.id.toString() || "");
    setApproveModalOpen(true);
  }, [tiers]);

  const handleApprove = useCallback(() => {
    if (!selectedApp) return;
    const data = new FormData();
    data.set("intent", "approve");
    data.set("id", selectedApp.id.toString());
    data.set("tier_id", approvalTierId);
    if (selectedApp.customer_id) {
      data.set("customer_id", selectedApp.customer_id);
    }
    submit(data, { method: "post" });
    setApproveModalOpen(false);
  }, [selectedApp, approvalTierId, submit]);

  const handleReject = useCallback((app: ApplicationWithTier) => {
    if (!confirm("Reject this application?")) return;
    const data = new FormData();
    data.set("intent", "reject");
    data.set("id", app.id.toString());
    submit(data, { method: "post" });
  }, [submit]);

  const getStatusBadge = (status: string) => {
    if (status === "approved") return <Badge tone="success">Approved</Badge>;
    if (status === "rejected") return <Badge tone="critical">Rejected</Badge>;
    return <Badge tone="attention">Pending</Badge>;
  };

  const ApplicationCard = ({ app }: { app: ApplicationWithTier }) => (
    <Card>
      <BlockStack gap="400">
        <InlineStack align="space-between">
          <BlockStack gap="100">
            <Text as="h3" variant="headingMd">{app.company_name}</Text>
            <Text as="p" variant="bodySm" tone="subdued">{app.contact_name}</Text>
          </BlockStack>
          {getStatusBadge(app.status)}
        </InlineStack>

        <Divider />

        <BlockStack gap="200">
          <InlineStack gap="400">
            <BlockStack gap="100">
              <Text as="span" variant="bodySm" tone="subdued">Email</Text>
              <Text as="span" variant="bodyMd">{app.email}</Text>
            </BlockStack>
            {app.phone && (
              <BlockStack gap="100">
                <Text as="span" variant="bodySm" tone="subdued">Phone</Text>
                <Text as="span" variant="bodyMd">{app.phone}</Text>
              </BlockStack>
            )}
          </InlineStack>

          {app.business_type && (
            <BlockStack gap="100">
              <Text as="span" variant="bodySm" tone="subdued">Business Type</Text>
              <Text as="span" variant="bodyMd">{app.business_type}</Text>
            </BlockStack>
          )}

          {app.tax_id && (
            <BlockStack gap="100">
              <Text as="span" variant="bodySm" tone="subdued">Tax ID</Text>
              <Text as="span" variant="bodyMd">{app.tax_id}</Text>
            </BlockStack>
          )}

          {app.expected_monthly_volume && (
            <BlockStack gap="100">
              <Text as="span" variant="bodySm" tone="subdued">Expected Monthly Volume</Text>
              <Text as="span" variant="bodyMd">{app.expected_monthly_volume}</Text>
            </BlockStack>
          )}

          {app.requested_tier && (
            <BlockStack gap="100">
              <Text as="span" variant="bodySm" tone="subdued">Requested Tier</Text>
              <Badge>{app.requested_tier.name}</Badge>
            </BlockStack>
          )}

          {app.message && (
            <BlockStack gap="100">
              <Text as="span" variant="bodySm" tone="subdued">Message</Text>
              <Text as="span" variant="bodyMd">{app.message}</Text>
            </BlockStack>
          )}
        </BlockStack>

        <Divider />

        <InlineStack align="space-between">
          <Text as="span" variant="bodySm" tone="subdued">
            Applied {new Date(app.created_at).toLocaleDateString()}
          </Text>

          {app.status === "pending" && (
            <InlineStack gap="200">
              <Button onClick={() => openApproveModal(app)}>Approve</Button>
              <Button tone="critical" onClick={() => handleReject(app)}>Reject</Button>
            </InlineStack>
          )}

          {app.status === "approved" && app.approved_tier && (
            <Text as="span" variant="bodySm">
              Approved as <Badge tone="success">{app.approved_tier.name}</Badge>
            </Text>
          )}
        </InlineStack>
      </BlockStack>
    </Card>
  );

  return (
    <Page
      title="Wholesale Applications"
      backAction={{ content: "Dashboard", url: "/" }}
    >
      <Layout>
        <Layout.Section>
          <Card>
            <Tabs tabs={tabs} selected={selectedTab} onSelect={handleTabChange}>
              <Box paddingBlockStart="400">
                {applications.length === 0 ? (
                  <EmptyState
                    heading={`No ${currentStatus} applications`}
                    image=""
                  >
                    <p>Applications from the wholesale form will appear here.</p>
                  </EmptyState>
                ) : (
                  <BlockStack gap="400">
                    {applications.map((app) => (
                      <ApplicationCard key={app.id} app={app} />
                    ))}
                  </BlockStack>
                )}
              </Box>
            </Tabs>
          </Card>
        </Layout.Section>
      </Layout>

      <Modal
        open={approveModalOpen}
        onClose={() => setApproveModalOpen(false)}
        title="Approve Application"
        primaryAction={{
          content: "Approve",
          onAction: handleApprove,
          loading: isSubmitting,
        }}
        secondaryActions={[
          { content: "Cancel", onAction: () => setApproveModalOpen(false) }
        ]}
      >
        <Modal.Section>
          <BlockStack gap="400">
            <Text as="p">
              Approving <strong>{selectedApp?.company_name}</strong> ({selectedApp?.email})
            </Text>
            <Select
              label="Assign to Tier"
              options={tiers.map(t => ({
                label: `${t.name} (${t.discount_type === "percentage" ? `${t.discount_value}%` : `$${t.discount_value}`} off)`,
                value: t.id.toString()
              }))}
              value={approvalTierId}
              onChange={setApprovalTierId}
            />
          </BlockStack>
        </Modal.Section>
      </Modal>
    </Page>
  );
}
