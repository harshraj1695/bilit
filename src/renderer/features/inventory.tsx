import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { call } from "../api";
import { Field, Form, Modal, Notice } from "../components/ui";
import type { Variant } from "../../shared/contracts";
import { money, parseMoney } from "../../shared/money";
export function InventoryScreen() {
  const client = useQueryClient(),
    [query, setQuery] = useState(""),
    [create, setCreate] = useState(false),
    [stock, setStock] = useState<Variant | null>(null);
  const data = useQuery({
    queryKey: ["inventory", query],
    queryFn: () => call("search", { query }),
  });
  return (
    <>
      <div className="section-head">
        <div>
          <h2>Inventory</h2>
          <p className="muted">
            Every model, size and color. One clear stock picture.
          </p>
        </div>
        <button className="primary" onClick={() => setCreate(true)}>
          <Plus size={17} /> Add footwear
        </button>
      </div>
      <div className="searchbox">
        <Search size={18} />
        <input
          aria-label="Search inventory"
          placeholder="Search name, article, brand or barcode"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {data.error && <Notice>{data.error.message}</Notice>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product / SKU</th>
              <th>Size</th>
              <th>Color</th>
              <th>Selling price</th>
              <th>Avg. cost</th>
              <th>Stock</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {data.data?.map((v) => (
              <tr key={v.id}>
                <td>
                  <strong>{v.name}</strong>
                  <small>
                    {v.brand} · {v.sku}
                  </small>
                </td>
                <td>
                  {v.size_system} {v.size_label}
                </td>
                <td>{v.color}</td>
                <td>{money(v.price_paise)}</td>
                <td>{money(v.cost_paise ?? 0)}</td>
                <td>
                  <span
                    className={
                      v.quantity <= v.reorder_point ? "badge warning" : "badge"
                    }
                  >
                    {v.quantity} pairs
                  </span>
                </td>
                <td>
                  <button onClick={() => setStock(v)}>Update stock</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.data?.length === 0 && (
          <div className="empty">
            <h3>Your catalog starts here</h3>
            <p>
              Add a model with its sizes and colors to create sellable variants.
            </p>
          </div>
        )}
      </div>
      <p className="muted small">
        Showing up to 500 variants. Narrow the search for larger catalogs.
      </p>
      {create && (
        <Modal title="Add footwear model" onClose={() => setCreate(false)}>
          <ProductForm
            onDone={async () => {
              setCreate(false);
              await client.invalidateQueries();
            }}
          />
        </Modal>
      )}
      {stock && (
        <Modal
          title={`Update stock · ${stock.name} / ${stock.size_label}`}
          onClose={() => setStock(null)}
        >
          <StockForm
            variant={stock}
            onDone={async () => {
              setStock(null);
              await client.invalidateQueries();
            }}
          />
        </Modal>
      )}
    </>
  );
}
function ProductForm({ onDone }: { onDone: () => Promise<void> }) {
  const [name, setName] = useState(""),
    [article, setArticle] = useState(""),
    [brand, setBrand] = useState(""),
    [sizes, setSizes] = useState("6,7,8,9,10"),
    [colors, setColors] = useState("Black"),
    [system, setSystem] = useState<"UK/India" | "EU" | "US" | "CM" | "custom">(
      "UK/India",
    ),
    [price, setPrice] = useState(""),
    [cost, setCost] = useState(""),
    [stock, setStock] = useState(0),
    [reorder, setReorder] = useState(2);
  return (
    <Form
      onSubmit={async () => {
        await call("createProduct", {
          name,
          article,
          brand,
          hsn: "",
          sizeSystem: system,
          sizes: sizes.split(",").map((s) => s.trim()),
          colors: colors.split(",").map((s) => s.trim()),
          pricePaise: parseMoney(price),
          costPaise: parseMoney(cost),
          openingStock: stock,
          reorderPoint: reorder,
        });
        await onDone();
      }}
    >
      <div className="form-grid">
        <Field label="Product name">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Article / model code">
          <input
            required
            value={article}
            onChange={(e) => setArticle(e.target.value)}
          />
        </Field>
        <Field label="Brand">
          <input value={brand} onChange={(e) => setBrand(e.target.value)} />
        </Field>
        <Field label="Size system">
          <select
            value={system}
            onChange={(e) => setSystem(e.target.value as typeof system)}
          >
            {["UK/India", "EU", "US", "CM", "custom"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Sizes (comma separated)">
          <input
            required
            value={sizes}
            onChange={(e) => setSizes(e.target.value)}
          />
        </Field>
        <Field label="Colors (comma separated)">
          <input
            required
            value={colors}
            onChange={(e) => setColors(e.target.value)}
          />
        </Field>
        <Field label="Selling price ₹">
          <input
            required
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
        <Field label="Purchase cost ₹">
          <input
            required
            inputMode="decimal"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </Field>
        <Field label="Opening pairs per variant">
          <input
            type="number"
            min={0}
            max={100000}
            value={stock}
            onChange={(e) => setStock(Number(e.target.value))}
          />
        </Field>
        <Field label="Low stock threshold">
          <input
            type="number"
            min={0}
            max={100000}
            value={reorder}
            onChange={(e) => setReorder(Number(e.target.value))}
          />
        </Field>
      </div>
      <Notice>
        Each size/color combination gets a stable SKU and Code 128 barcode.
        Opening stock applies to each variant.
      </Notice>
      <button className="primary" type="submit">
        Create variants
      </button>
    </Form>
  );
}
function StockForm({
  variant,
  onDone,
}: {
  variant: Variant;
  onDone: () => Promise<void>;
}) {
  const [kind, setKind] = useState<"receipt" | "adjustment">("receipt"),
    [quantity, setQuantity] = useState(1),
    [cost, setCost] = useState(((variant.cost_paise ?? 0) / 100).toFixed(2)),
    [reason, setReason] = useState("");
  return (
    <Form
      onSubmit={async () => {
        await call("stock", {
          variantId: variant.id,
          quantity,
          costPaise: parseMoney(cost),
          reason,
          kind,
        });
        await onDone();
      }}
    >
      <Field label="Operation">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as typeof kind)}
        >
          <option value="receipt">Receive stock</option>
          <option value="adjustment">Stock adjustment</option>
        </select>
      </Field>
      <Field label="Quantity change (pairs)">
        <input
          required
          type="number"
          min={kind === "receipt" ? 1 : -100000}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
      </Field>
      {kind === "receipt" && (
        <Field label="Unit purchase cost ₹">
          <input
            required
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </Field>
      )}
      <Field label="Reason / purchase reference">
        <input
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
      <button className="primary" type="submit">
        Save stock movement
      </button>
    </Form>
  );
}
