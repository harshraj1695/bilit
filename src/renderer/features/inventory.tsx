import { ImportCatalog } from "./import-catalog";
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
  const [offset, page] = useState(0),
    [edit, setEdit] = useState<Variant | null>(null);
  const data = useQuery({
    queryKey: ["inventory", query, offset],
    queryFn: () => call("search", { query, offset, includeInactive: true }),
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
        <ImportCatalog />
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
          onChange={(e) => {
            page(0);
            setQuery(e.target.value);
          }}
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
                    {v.brand} · {v.sku} {v.active ? "" : " · Inactive"} {v.ean}{" "}
                    {v.category}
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
                  <button onClick={() => setEdit(v)}>Edit</button>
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
        <button disabled={!offset} onClick={() => page(offset - 500)}>
          Previous
        </button>{" "}
        Page {1 + offset / 500}{" "}
        <button
          disabled={data.data?.length !== 500}
          onClick={() => page(offset + 500)}
        >
          Next
        </button>
      </p>
      {edit && (
        <Modal
          title={
            "Edit " + edit.name + " · " + edit.size_label + " " + edit.color
          }
          onClose={() => setEdit(null)}
        >
          <Editor
            variant={edit}
            done={() => {
              setEdit(null);
              void client.invalidateQueries();
            }}
          />
        </Modal>
      )}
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
    [hsn, setHsn] = useState(""),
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
          hsn,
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
        <Field label="HSN code">
          <input value={hsn} onChange={(e) => setHsn(e.target.value)} />
        </Field>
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
  const suppliers = useQuery({
    queryKey: ["contacts", "supplier", ""],
    queryFn: () => call("contacts", { kind: "supplier", query: "" }),
  });
  const [supplier, S] = useState("");
  const [kind, setKind] = useState<"receipt" | "adjustment" | "count">(
      "receipt",
    ),
    [quantity, setQuantity] = useState(1),
    [cost, setCost] = useState(((variant.cost_paise ?? 0) / 100).toFixed(2)),
    [reason, setReason] = useState("");
  return (
    <Form
      onSubmit={async () => {
        await call("stock", {
          supplier: kind === "receipt" && supplier ? supplier : undefined,
          variantId: variant.id,
          quantity: kind === "count" ? quantity - variant.quantity : quantity,
          expected: kind === "count" ? variant.quantity : undefined,
          costPaise: parseMoney(cost),
          reason,
          kind: kind === "count" ? "adjustment" : kind,
        });
        await onDone();
      }}
    >
      {kind === "receipt" && (
        <Field label="Supplier">
          <select value={supplier} onChange={(e) => S(e.target.value)}>
            <option value="">Unassigned</option>
            {suppliers.data
              ?.filter((c) => c.active)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </Field>
      )}
      <Field label="Operation">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as typeof kind)}
        >
          <option value="receipt">Receive stock</option>
          <option value="count">Stocktake</option>
          <option value="adjustment">Stock adjustment</option>
        </select>
      </Field>
      <Field
        label={
          kind === "count"
            ? "Counted pairs (previously " + variant.quantity + ")"
            : "Quantity change (pairs)"
        }
      >
        <input
          required
          type="number"
          min={kind === "receipt" ? 1 : kind === "count" ? 0 : -100000}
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
function Editor({ variant: v, done }: { variant: Variant; done: () => void }) {
  const [price, P] = useState((v.price_paise / 100).toFixed(2)),
    [mrp, M] = useState(v.mrp == null ? "" : (v.mrp / 100).toFixed(2)),
    [ean, E] = useState(v.ean ?? ""),
    [hsn, H] = useState(v.hsn ?? ""),
    [category, C] = useState(v.category ?? ""),
    [active, A] = useState(!!v.active),
    [reorder, R] = useState(v.reorder_point);
  return (
    <Form
      onSubmit={async () => {
        await call("editVariant", {
          id: v.id,
          price: parseMoney(price),
          mrp: mrp ? parseMoney(mrp) : null,
          ean: ean || null,
          category,
          hsn,
          active,
          reorder,
        });
        done();
      }}
    >
      <Field label="Price ₹">
        <input required value={price} onChange={(e) => P(e.target.value)} />
      </Field>
      <Field label="MRP ₹">
        <input value={mrp} onChange={(e) => M(e.target.value)} />
      </Field>
      <Field label="Manufacturer EAN-13">
        <input
          pattern="[0-9]{13}"
          value={ean}
          onChange={(e) => E(e.target.value)}
        />
      </Field>
      <Field label="HSN for all sizes and colors of this model">
        <input value={hsn} onChange={(e) => H(e.target.value)} />
      </Field>
      <Field label="Category">
        <input value={category} onChange={(e) => C(e.target.value)} />
      </Field>
      <Field label="Reorder point">
        <input
          type="number"
          min="0"
          value={reorder}
          onChange={(e) => R(Number(e.target.value))}
        />
      </Field>
      <label className="check">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => A(e.target.checked)}
        />
        Available for sales
      </label>
      <button>Save variant</button>
    </Form>
  );
}
