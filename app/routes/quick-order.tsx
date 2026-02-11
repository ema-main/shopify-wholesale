import { json, type ActionFunctionArgs, type LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData, useSubmit, useNavigation } from "@remix-run/react";
import { useState, useCallback } from "react";
import {
  Page,
  Layout,
  Card,
  FormLayout,
  TextField,
  Button,
  DataTable,
  Text,
  InlineStack,
  BlockStack,
  Banner,
  Box,
  Select,
} from "@shopify/polaris";
import { getAllTiers } from "~/models/tiers.server";

interface OrderItem {
  sku: string;
  quantity: number;
  variantId?: string;
  productTitle?: string;
  price?: number;
  discountedPrice?: number;
}

export async function loader({ request }: LoaderFunctionArgs) {
  const tiers = getAllTiers();
  return json({ tiers });
}

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "lookup") {
    // In production, this would call Shopify Admin API to look up products by SKU
    const sku = formData.get("sku") as string;
    
    // Mock response - replace with actual Shopify API call
    return json({
      success: true,
      product: {
        sku,
        variantId: `gid://shopify/ProductVariant/${Math.random().toString().slice(2, 12)}`,
        productTitle: `Product ${sku}`,
        price: 99.99,
      }
    });
  }

  if (intent === "add_to_cart") {
    // In production, this would use Shopify Cart API or create a draft order
    const items = JSON.parse(formData.get("items") as string) as OrderItem[];
    
    return json({
      success: true,
      message: `${items.length} items ready for cart`,
      items
    });
  }

  return json({ success: false, message: "Unknown action" }, { status: 400 });
}

export default function QuickOrder() {
  const { tiers } = useLoaderData<typeof loader>();
  const submit = useSubmit();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const [items, setItems] = useState<OrderItem[]>([]);
  const [currentSku, setCurrentSku] = useState("");
  const [currentQty, setCurrentQty] = useState("1");
  const [selectedTier, setSelectedTier] = useState(tiers[0]?.id.toString() || "");
  const [bulkInput, setBulkInput] = useState("");

  const selectedTierData = tiers.find(t => t.id.toString() === selectedTier);

  const calculateDiscountedPrice = (price: number) => {
    if (!selectedTierData) return price;
    if (selectedTierData.discount_type === "percentage") {
      return price * (1 - selectedTierData.discount_value / 100);
    }
    return Math.max(0, price - selectedTierData.discount_value);
  };

  const addItem = useCallback(() => {
    if (!currentSku.trim()) return;
    
    const qty = parseInt(currentQty) || 1;
    
    // Check if item already exists
    const existingIndex = items.findIndex(i => i.sku.toLowerCase() === currentSku.toLowerCase());
    if (existingIndex >= 0) {
      setItems(prev => prev.map((item, idx) => 
        idx === existingIndex 
          ? { ...item, quantity: item.quantity + qty }
          : item
      ));
    } else {
      // Mock product lookup - in production, call Shopify API
      const mockPrice = 49.99 + Math.random() * 100;
      setItems(prev => [...prev, {
        sku: currentSku.toUpperCase(),
        quantity: qty,
        variantId: `gid://shopify/ProductVariant/${Date.now()}`,
        productTitle: `Product ${currentSku.toUpperCase()}`,
        price: Math.round(mockPrice * 100) / 100,
        discountedPrice: Math.round(calculateDiscountedPrice(mockPrice) * 100) / 100,
      }]);
    }

    setCurrentSku("");
    setCurrentQty("1");
  }, [currentSku, currentQty, items, selectedTierData]);

  const removeItem = useCallback((index: number) => {
    setItems(prev => prev.filter((_, i) => i !== index));
  }, []);

  const updateQuantity = useCallback((index: number, qty: string) => {
    const quantity = parseInt(qty) || 0;
    if (quantity <= 0) {
      removeItem(index);
    } else {
      setItems(prev => prev.map((item, i) => 
        i === index ? { ...item, quantity } : item
      ));
    }
  }, [removeItem]);

  const parseBulkInput = useCallback(() => {
    if (!bulkInput.trim()) return;

    const lines = bulkInput.split("\n").filter(line => line.trim());
    const newItems: OrderItem[] = [];

    for (const line of lines) {
      // Parse formats: "SKU,QTY" or "SKU QTY" or "SKU\tQTY"
      const parts = line.split(/[,\s\t]+/).filter(Boolean);
      if (parts.length >= 1) {
        const sku = parts[0].toUpperCase();
        const qty = parseInt(parts[1]) || 1;
        
        const existingIndex = newItems.findIndex(i => i.sku === sku);
        if (existingIndex >= 0) {
          newItems[existingIndex].quantity += qty;
        } else {
          const mockPrice = 49.99 + Math.random() * 100;
          newItems.push({
            sku,
            quantity: qty,
            variantId: `gid://shopify/ProductVariant/${Date.now()}-${Math.random()}`,
            productTitle: `Product ${sku}`,
            price: Math.round(mockPrice * 100) / 100,
            discountedPrice: Math.round(calculateDiscountedPrice(mockPrice) * 100) / 100,
          });
        }
      }
    }

    setItems(prev => {
      const combined = [...prev];
      for (const newItem of newItems) {
        const existingIndex = combined.findIndex(i => i.sku === newItem.sku);
        if (existingIndex >= 0) {
          combined[existingIndex].quantity += newItem.quantity;
        } else {
          combined.push(newItem);
        }
      }
      return combined;
    });

    setBulkInput("");
  }, [bulkInput, selectedTierData]);

  const clearAll = useCallback(() => {
    setItems([]);
  }, []);

  const handleAddToCart = useCallback(() => {
    if (items.length === 0) return;
    
    const data = new FormData();
    data.set("intent", "add_to_cart");
    data.set("items", JSON.stringify(items));
    data.set("tier_id", selectedTier);
    submit(data, { method: "post" });
  }, [items, selectedTier, submit]);

  const subtotal = items.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0);
  const discountedTotal = items.reduce((sum, item) => sum + (item.discountedPrice || item.price || 0) * item.quantity, 0);
  const savings = subtotal - discountedTotal;

  const rows = items.map((item, index) => [
    <Text key={`sku-${index}`} as="span" fontWeight="semibold">{item.sku}</Text>,
    item.productTitle || "-",
    <TextField
      key={`qty-${index}`}
      label=""
      labelHidden
      type="number"
      value={item.quantity.toString()}
      onChange={(v) => updateQuantity(index, v)}
      autoComplete="off"
      min={1}
    />,
    item.price ? `$${item.price.toFixed(2)}` : "-",
    item.discountedPrice ? `$${item.discountedPrice.toFixed(2)}` : "-",
    `$${((item.discountedPrice || item.price || 0) * item.quantity).toFixed(2)}`,
    <Button key={`remove-${index}`} size="slim" tone="critical" onClick={() => removeItem(index)}>
      Remove
    </Button>
  ]);

  return (
    <Page
      title="Quick Order Form"
      backAction={{ content: "Dashboard", url: "/" }}
    >
      <Layout>
        <Layout.Section>
          <Banner>
            <Text as="p">
              Bulk add products by SKU. Select a wholesale tier to see discounted prices.
              In production, this integrates with Shopify's product catalog and cart.
            </Text>
          </Banner>
        </Layout.Section>

        <Layout.Section variant="oneThird">
          <Card>
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">Add Items</Text>
              
              <Select
                label="Wholesale Tier"
                options={tiers.map(t => ({
                  label: `${t.name} (${t.discount_type === "percentage" ? `${t.discount_value}%` : `$${t.discount_value}`} off)`,
                  value: t.id.toString()
                }))}
                value={selectedTier}
                onChange={setSelectedTier}
              />

              <FormLayout>
                <FormLayout.Group>
                  <TextField
                    label="SKU"
                    value={currentSku}
                    onChange={setCurrentSku}
                    placeholder="Enter SKU"
                    autoComplete="off"
                  />
                  <TextField
                    label="Qty"
                    type="number"
                    value={currentQty}
                    onChange={setCurrentQty}
                    min={1}
                    autoComplete="off"
                  />
                </FormLayout.Group>
              </FormLayout>
              <Button onClick={addItem} disabled={!currentSku.trim()}>
                Add Item
              </Button>

              <Box paddingBlockStart="400">
                <TextField
                  label="Bulk Import (SKU, Qty per line)"
                  value={bulkInput}
                  onChange={setBulkInput}
                  multiline={4}
                  placeholder={`SKU001, 10\nSKU002, 5\nSKU003, 20`}
                  autoComplete="off"
                />
                <Box paddingBlockStart="200">
                  <Button onClick={parseBulkInput} disabled={!bulkInput.trim()}>
                    Import Bulk
                  </Button>
                </Box>
              </Box>
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <InlineStack align="space-between">
                <Text as="h2" variant="headingMd">Order Items ({items.length})</Text>
                {items.length > 0 && (
                  <Button size="slim" onClick={clearAll}>Clear All</Button>
                )}
              </InlineStack>

              {items.length === 0 ? (
                <Text as="p" tone="subdued">No items added yet. Use the form to add products by SKU.</Text>
              ) : (
                <>
                  <DataTable
                    columnContentTypes={["text", "text", "numeric", "numeric", "numeric", "numeric", "text"]}
                    headings={["SKU", "Product", "Qty", "Regular", "Wholesale", "Total", ""]}
                    rows={rows}
                    totals={["", "", "", "", "", `$${discountedTotal.toFixed(2)}`, ""]}
                  />

                  <Box background="bg-surface-secondary" padding="400" borderRadius="200">
                    <BlockStack gap="200">
                      <InlineStack align="space-between">
                        <Text as="span">Subtotal (Regular)</Text>
                        <Text as="span">${subtotal.toFixed(2)}</Text>
                      </InlineStack>
                      <InlineStack align="space-between">
                        <Text as="span" tone="success">Wholesale Discount</Text>
                        <Text as="span" tone="success">-${savings.toFixed(2)}</Text>
                      </InlineStack>
                      <InlineStack align="space-between">
                        <Text as="span" fontWeight="bold">Wholesale Total</Text>
                        <Text as="span" fontWeight="bold">${discountedTotal.toFixed(2)}</Text>
                      </InlineStack>
                    </BlockStack>
                  </Box>

                  <Button
                    variant="primary"
                    size="large"
                    onClick={handleAddToCart}
                    loading={isSubmitting}
                  >
                    Add to Cart ({items.reduce((sum, i) => sum + i.quantity, 0)} items)
                  </Button>
                </>
              )}
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
