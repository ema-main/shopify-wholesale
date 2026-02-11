import { json, type ActionFunctionArgs, type LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData, useActionData, useNavigation, Form } from "@remix-run/react";
import { useState } from "react";
import {
  Page,
  Layout,
  Card,
  FormLayout,
  TextField,
  Select,
  Button,
  Text,
  BlockStack,
  Banner,
  Box,
} from "@shopify/polaris";
import { getAllTiers } from "~/models/tiers.server";
import { createApplication } from "~/models/applications.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const tiers = getAllTiers();
  return json({ tiers });
}

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  
  const email = formData.get("email") as string;
  const companyName = formData.get("company_name") as string;
  const contactName = formData.get("contact_name") as string;
  const phone = formData.get("phone") as string;
  const businessType = formData.get("business_type") as string;
  const taxId = formData.get("tax_id") as string;
  const expectedVolume = formData.get("expected_monthly_volume") as string;
  const message = formData.get("message") as string;
  const requestedTierId = formData.get("requested_tier_id") as string;

  // Validation
  if (!email || !companyName || !contactName) {
    return json({ 
      success: false, 
      error: "Please fill in all required fields" 
    }, { status: 400 });
  }

  try {
    createApplication({
      email,
      company_name: companyName,
      contact_name: contactName,
      phone: phone || undefined,
      business_type: businessType || undefined,
      tax_id: taxId || undefined,
      expected_monthly_volume: expectedVolume || undefined,
      message: message || undefined,
      requested_tier_id: requestedTierId ? parseInt(requestedTierId) : undefined,
    });

    return json({ 
      success: true, 
      message: "Your wholesale application has been submitted. We'll review it and get back to you soon!" 
    });
  } catch (error) {
    return json({ 
      success: false, 
      error: "Failed to submit application. Please try again." 
    }, { status: 500 });
  }
}

export default function Apply() {
  const { tiers } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const [formData, setFormData] = useState({
    email: "",
    company_name: "",
    contact_name: "",
    phone: "",
    business_type: "",
    tax_id: "",
    expected_monthly_volume: "",
    message: "",
    requested_tier_id: "",
  });

  if (actionData?.success) {
    return (
      <Page title="Wholesale Application">
        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <Banner tone="success">
                  <Text as="p" fontWeight="bold">Application Submitted!</Text>
                </Banner>
                <Text as="p">{'message' in actionData ? actionData.message : 'Success'}</Text>
                <Text as="p" tone="subdued">
                  You'll receive an email once your application has been reviewed.
                </Text>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </Page>
    );
  }

  return (
    <Page title="Apply for Wholesale Access">
      <Layout>
        <Layout.Section variant="oneThird">
          <Card>
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">Why Go Wholesale?</Text>
              <BlockStack gap="200">
                {tiers.map((tier) => (
                  <Box
                    key={tier.id}
                    padding="300"
                    background="bg-surface-secondary"
                    borderRadius="200"
                  >
                    <BlockStack gap="100">
                      <Text as="h3" variant="headingSm">{tier.name} Tier</Text>
                      <Text as="p" variant="bodySm">
                        {tier.discount_type === "percentage" 
                          ? `${tier.discount_value}% off all orders`
                          : `$${tier.discount_value} off per item`
                        }
                      </Text>
                      {tier.min_order_total > 0 && (
                        <Text as="p" variant="bodySm" tone="subdued">
                          Min. order: ${tier.min_order_total}
                        </Text>
                      )}
                    </BlockStack>
                  </Box>
                ))}
              </BlockStack>
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <Form method="post">
              <BlockStack gap="400">
                <Text as="h2" variant="headingMd">Application Form</Text>

                {actionData && !actionData.success && 'error' in actionData && (
                  <Banner tone="critical">
                    <Text as="p">{actionData.error}</Text>
                  </Banner>
                )}

                <FormLayout>
                  <FormLayout.Group>
                    <TextField
                      label="Company Name"
                      name="company_name"
                      value={formData.company_name}
                      onChange={(v) => setFormData(prev => ({ ...prev, company_name: v }))}
                      autoComplete="organization"
                      requiredIndicator
                    />
                    <TextField
                      label="Contact Name"
                      name="contact_name"
                      value={formData.contact_name}
                      onChange={(v) => setFormData(prev => ({ ...prev, contact_name: v }))}
                      autoComplete="name"
                      requiredIndicator
                    />
                  </FormLayout.Group>

                  <FormLayout.Group>
                    <TextField
                      label="Email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={(v) => setFormData(prev => ({ ...prev, email: v }))}
                      autoComplete="email"
                      requiredIndicator
                    />
                    <TextField
                      label="Phone"
                      name="phone"
                      type="tel"
                      value={formData.phone}
                      onChange={(v) => setFormData(prev => ({ ...prev, phone: v }))}
                      autoComplete="tel"
                    />
                  </FormLayout.Group>

                  <FormLayout.Group>
                    <Select
                      label="Business Type"
                      name="business_type"
                      options={[
                        { label: "Select business type", value: "" },
                        { label: "Retailer", value: "retailer" },
                        { label: "Distributor", value: "distributor" },
                        { label: "Reseller", value: "reseller" },
                        { label: "Interior Designer", value: "designer" },
                        { label: "Contractor", value: "contractor" },
                        { label: "Other", value: "other" },
                      ]}
                      value={formData.business_type}
                      onChange={(v) => setFormData(prev => ({ ...prev, business_type: v }))}
                    />
                    <TextField
                      label="Tax ID / Business Number"
                      name="tax_id"
                      value={formData.tax_id}
                      onChange={(v) => setFormData(prev => ({ ...prev, tax_id: v }))}
                      autoComplete="off"
                    />
                  </FormLayout.Group>

                  <FormLayout.Group>
                    <Select
                      label="Expected Monthly Order Volume"
                      name="expected_monthly_volume"
                      options={[
                        { label: "Select volume", value: "" },
                        { label: "Under $1,000", value: "under_1000" },
                        { label: "$1,000 - $5,000", value: "1000_5000" },
                        { label: "$5,000 - $10,000", value: "5000_10000" },
                        { label: "$10,000 - $25,000", value: "10000_25000" },
                        { label: "Over $25,000", value: "over_25000" },
                      ]}
                      value={formData.expected_monthly_volume}
                      onChange={(v) => setFormData(prev => ({ ...prev, expected_monthly_volume: v }))}
                    />
                    <Select
                      label="Requested Tier"
                      name="requested_tier_id"
                      options={[
                        { label: "Any tier", value: "" },
                        ...tiers.map(t => ({
                          label: `${t.name} (${t.discount_type === "percentage" ? `${t.discount_value}%` : `$${t.discount_value}`} off)`,
                          value: t.id.toString()
                        }))
                      ]}
                      value={formData.requested_tier_id}
                      onChange={(v) => setFormData(prev => ({ ...prev, requested_tier_id: v }))}
                    />
                  </FormLayout.Group>

                  <TextField
                    label="Additional Information"
                    name="message"
                    value={formData.message}
                    onChange={(v) => setFormData(prev => ({ ...prev, message: v }))}
                    multiline={4}
                    placeholder="Tell us about your business and why you'd like wholesale access..."
                    autoComplete="off"
                  />
                </FormLayout>

                <Button
                  submit
                  variant="primary"
                  size="large"
                  loading={isSubmitting}
                  disabled={!formData.email || !formData.company_name || !formData.contact_name}
                >
                  Submit Application
                </Button>
              </BlockStack>
            </Form>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
