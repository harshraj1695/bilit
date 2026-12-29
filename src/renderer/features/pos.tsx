import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Plus, Minus, ShoppingBag, ScanLine } from "lucide-react";
import { call } from "../api";
import { Field, Form, Modal, Notice } from "../components/ui";
import type { Variant, Input, Invoice } from "../../shared/contracts";
import { money, parseMoney } from "../../shared/money";
type CartRow = { variant: Variant; quantity: number; discountPaise: number };
export function POS({
  admin,
  onCartChange,
  onInvoice,
}: {
  onCartChange: (dirty: boolean) => void;
  admin: boolean;
  onInvoice: (i: Invoice) => void;
}) {
  const client = useQueryClient(),
    [query, setQuery] = useState(""),
    [cart, setCart] = useState<CartRow[]>([]),
    [orderDiscount, setOrderDiscount] = useState("0"),
    [pay, setPay] = useState(false),
    [customer, setCustomer] = useState(""),
    [method, setMethod] = useState<"cash" | "upi" | "card" | "other">("cash"),
    [ref, setRef] = useState(""),
    [splitRef, setSplitRef] = useState(""),
    [splitMethod, setSplitMethod] = useState<"cash" | "upi" | "card" | "other">(
      "upi",
    ),
    [second, setSecond] = useState("0"),
    [tender, setTender] = useState(""),
    [key, setKey] = useState(crypto.randomUUID()),
    [message, setMessage] = useState(""),
    [holding, setHolding] = useState(false);
  const people = useQuery({
    queryKey: ["contacts", "customer", ""],
    queryFn: () => call("contacts", { kind: "customer", query: "" }),
    enabled: admin && pay,
  });
  const tax = useQuery({
    queryKey: ["tax"],
    queryFn: () => call("taxConfig", {}),
  });
  const [state, S] = useState(""),
    [address, A] = useState(""),
    [gstin, G] = useState("");
  const destination = tax.data?.gstin
    ? { state: state || tax.data.gstin.slice(0, 2), address, gstin }
    : undefined;
  const search = useRef<HTMLInputElement>(null),
    pending = useRef(false);
  const items = cart.map((r) => ({
    variantId: r.variant.id,
    quantity: r.quantity,
    discountPaise: r.discountPaise,
  }));
  let discount = 0;
  try {
    discount = parseMoney(orderDiscount);
  } catch {
    /* quote disabled until input is valid */
  }
  const catalog = useQuery({
    queryKey: ["catalog", query],
    queryFn: () => call("search", { query }),
  });
  const held = useQuery({
    queryKey: ["held"],
    queryFn: () => call("held", {}),
  });
  const quote = useQuery({
    queryKey: ["quote", items, discount, destination],
    queryFn: () =>
      call("quote", { destination, items, orderDiscountPaise: discount }),
    enabled: items.length > 0,
    retry: false,
  });
  useEffect(() => {
    onCartChange(cart.length > 0);
  }, [cart, onCartChange]);
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        search.current?.focus();
      }
      if (e.key === "F4" && cart.length) {
        e.preventDefault();
        setPay(true);
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [cart.length]);
  function add(v: Variant) {
    if (!v.quantity) {
      setMessage("This variant is out of stock.");
      return;
    }
    setCart((rows) => {
      const found = rows.find((r) => r.variant.id === v.id);
      return found
        ? rows.map((r) =>
            r.variant.id === v.id
              ? { ...r, quantity: Math.min(v.quantity, r.quantity + 1) }
              : r,
          )
        : [...rows, { variant: v, quantity: 1, discountPaise: 0 }];
    });
    setKey(crypto.randomUUID());
    setQuery("");
    search.current?.focus();
  }
  function clear() {
    setCart([]);
    setOrderDiscount("0");
    setCustomer("");
    S("");
    A("");
    G("");
    setSecond("0");
    setRef("");
    setSplitRef("");
    setTender("");
    setKey(crypto.randomUUID());
  }
  function cash(amount: number, split: number) {
    return (
      (method === "cash" ? amount - split : 0) +
      (splitMethod === "cash" ? split : 0)
    );
  }
  function change() {
    try {
      const delta = parseMoney(tender) - cash(total, parseMoney(second));
      return (delta < 0 ? "Still due " : "Change ") + money(Math.abs(delta));
    } catch {
      return "Check the amounts";
    }
  }
  const total = quote.data?.totalPaise ?? 0;
  return (
    <div className="pos-layout">
      <section className="catalog-panel">
        <div className="section-head">
          <div>
            <h2>Find the right pair</h2>
            <p className="muted">Scan a barcode or search your catalog</p>
          </div>
          <span className="keycap">F2 Search</span>
        </div>
        <div className="searchbox">
          <ScanLine size={20} />
          <input
            ref={search}
            autoFocus
            aria-label="Scan or search inventory"
            placeholder="Scan barcode, name, article or brand…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === "Tab") && query.trim()) {
                e.preventDefault();
                const code = query.trim();
                void call("search", { query: code })
                  .then((rows) => {
                    const match =
                      rows.find((v) => v.barcode === code || v.ean === code) ??
                      (rows.length === 1 ? rows[0] : null);
                    if (match) add(match);
                    else setMessage("Select a matching variant.");
                  })
                  .catch((err) => setMessage(err.message));
              }
            }}
          />
          <Search size={18} />
        </div>
        {catalog.error && <Notice>{catalog.error.message}</Notice>}
        <div className="catalog-grid">
          {catalog.data?.map((v) => (
            <button
              className="product-card"
              key={v.id}
              onClick={() => add(v)}
              disabled={!v.quantity}
            >
              <div className="shoe-mark">
                <ShoppingBag size={28} />
                <span
                  className={
                    v.quantity <= v.reorder_point ? "badge warning" : "badge"
                  }
                >
                  {v.quantity} pairs
                </span>
              </div>
              <span className="muted small">{v.brand || v.article}</span>
              <strong>{v.name}</strong>
              <span className="variant-detail">
                {v.size_system} {v.size_label} <span>·</span> {v.color}
              </span>
              <b>{money(v.price_paise)}</b>
              <span className="add-mark">
                <Plus size={17} />
              </span>
            </button>
          ))}
        </div>
        {catalog.data?.length === 0 && (
          <div className="empty">
            <ShoppingBag size={36} />
            <h3>No matching footwear</h3>
            <p>Add stock in Inventory, or try another search.</p>
          </div>
        )}
      </section>
      <section className="cart-panel">
        <div className="section-head">
          <div>
            <h2>Current sale</h2>
            <p className="muted">
              {cart.reduce((s, r) => s + r.quantity, 0)} pairs in this bill
            </p>
          </div>
          <button
            disabled={!cart.length}
            onClick={() => {
              if (confirm("Discard the current cart?")) clear();
            }}
          >
            Clear
          </button>
        </div>
        <div className="cart-lines">
          {cart.length === 0 ? (
            <div className="empty">
              <ShoppingBag size={36} />
              <h3>Ready for the first pair</h3>
              <p>Scan or select an item to start a sale.</p>
            </div>
          ) : (
            cart.map((r) => (
              <div className="cart-row" key={r.variant.id}>
                <div>
                  <strong>{r.variant.name}</strong>
                  <p className="muted small">
                    Size {r.variant.size_label} · {r.variant.color}
                  </p>
                  <span>{money(r.variant.price_paise)}</span>
                </div>
                <div className="quantity">
                  <button
                    aria-label={`Reduce ${r.variant.name}`}
                    onClick={() => {
                      setCart((rows) =>
                        rows
                          .map((x) =>
                            x === r ? { ...x, quantity: x.quantity - 1 } : x,
                          )
                          .filter((x) => x.quantity > 0),
                      );
                      setKey(crypto.randomUUID());
                    }}
                  >
                    <Minus size={13} />
                  </button>
                  <span>{r.quantity}</span>
                  <button
                    aria-label={`Increase ${r.variant.name}`}
                    onClick={() => add(r.variant)}
                  >
                    <Plus size={13} />
                  </button>
                </div>
                <Field label="Line discount ₹">
                  <input
                    className="amount-input"
                    inputMode="decimal"
                    defaultValue="0"
                    onBlur={(e) => {
                      try {
                        const amount = parseMoney(e.target.value);
                        setCart((rows) =>
                          rows.map((x) =>
                            x === r ? { ...x, discountPaise: amount } : x,
                          ),
                        );
                        setKey(crypto.randomUUID());
                      } catch (err) {
                        setMessage((err as Error).message);
                        e.target.value = "0";
                      }
                    }}
                  />
                </Field>
              </div>
            ))
          )}
        </div>
        <div className="cart-bottom">
          <Field label="Order discount ₹">
            <input
              inputMode="decimal"
              value={orderDiscount}
              onChange={(e) => {
                setOrderDiscount(e.target.value);
                setKey(crypto.randomUUID());
              }}
            />
          </Field>
          <div className="summary-line">
            <span>Subtotal</span>
            <span>{money(quote.data?.grossPaise ?? 0)}</span>
          </div>
          <div className="summary-line">
            <span>Discount</span>
            <span>− {money(quote.data?.discountPaise ?? 0)}</span>
          </div>
          <div className="summary-line grand">
            <span>Total payable</span>
            <span>{money(total)}</span>
          </div>
          <p className="muted small">
            {quote.data?.tax
              ? "GST " +
                money(
                  quote.data.tax.lines.reduce(
                    (n, t) => n + t.cgst + t.sgst + t.igst,
                    0,
                  ),
                )
              : "Payments recorded manually"}
          </p>
          {quote.error && (
            <p role="alert" className="error">
              {quote.error.message}
            </p>
          )}
          <button
            className="primary wide checkout"
            disabled={
              !cart.length || !quote.data || quote.isFetching || !!quote.error
            }
            onClick={() => setPay(true)}
          >
            Take payment <span>F4</span>
          </button>
          <button
            className="wide"
            disabled={!cart.length}
            onClick={async () => {
              try {
                await call("hold", {
                  items,
                  orderDiscountPaise: parseMoney(orderDiscount),
                });
                clear();
                await client.invalidateQueries({ queryKey: ["held"] });
              } catch (err) {
                setMessage((err as Error).message);
              }
            }}
          >
            Hold this sale
          </button>
          <button className="text-button" onClick={() => setHolding(true)}>
            Held carts ({held.data?.length ?? 0})
          </button>
        </div>
      </section>
      {message && (
        <Modal title="Notice" onClose={() => setMessage("")}>
          <Notice>{message}</Notice>
        </Modal>
      )}
      {holding && (
        <Modal title="Held carts" onClose={() => setHolding(false)}>
          {!held.data?.length && <p>No held carts.</p>}
          {held.data?.map((h) => (
            <div className="list-row" key={h.id}>
              <span>
                {new Date(h.created_at).toLocaleString("en-IN")} ·{" "}
                {h.snapshot.items.length} variants
              </span>
              <button
                onClick={async () => {
                  if (cart.length && !confirm("Replace the current cart?"))
                    return;
                  try {
                    const variants = await call("search", { query: "" });
                    const rows = h.snapshot.items.map((i) => {
                      const variant = variants.find(
                        (v) => v.id === i.variantId,
                      );
                      if (!variant)
                        throw new Error("A held variant is unavailable");
                      return {
                        variant,
                        quantity: i.quantity,
                        discountPaise: i.discountPaise,
                      };
                    });
                    setCart(rows);
                    setOrderDiscount(
                      (h.snapshot.orderDiscountPaise / 100).toFixed(2),
                    );
                    setKey(crypto.randomUUID());
                    await call("removeHeld", { id: h.id });
                    await client.invalidateQueries({ queryKey: ["held"] });
                    setHolding(false);
                  } catch (err) {
                    setMessage((err as Error).message);
                  }
                }}
              >
                Resume
              </button>
            </div>
          ))}
        </Modal>
      )}
      {pay && (
        <Modal
          title="Complete sale"
          onClose={() => {
            if (!pending.current) setPay(false);
          }}
        >
          <Form
            onSubmit={async () => {
              if (pending.current) return;
              pending.current = true;
              try {
                if (quote.error) throw quote.error;
                const current = await call("quote", {
                  destination,
                  items,
                  orderDiscountPaise: parseMoney(orderDiscount),
                });
                if (current.totalPaise !== total)
                  throw Error("Total changed. Review payment again.");
                const split = parseMoney(second);
                if (split > current.totalPaise)
                  throw new Error("Split amount exceeds total");
                const primary = current.totalPaise - split;
                if (
                  cash(current.totalPaise, split) > 0 &&
                  tender &&
                  parseMoney(tender) < cash(current.totalPaise, split)
                )
                  throw new Error("Cash tendered is below cash payment");
                const payments: Input<"checkout">["payments"] = [
                  { method, amountPaise: primary, reference: ref },
                ];
                if (split)
                  payments.push({
                    method: splitMethod,
                    amountPaise: split,
                    reference: splitRef,
                  });
                const invoice = await call("checkout", {
                  destination,
                  key,
                  items,
                  orderDiscountPaise: parseMoney(orderDiscount),
                  customer,
                  payments,
                });
                clear();
                setPay(false);
                await client.invalidateQueries();
                onInvoice(invoice);
              } finally {
                pending.current = false;
              }
            }}
          >
            <p className="payment-total">{money(total)}</p>
            {quote.error && (
              <Notice>Check the place of supply and buyer GSTIN.</Notice>
            )}
            {admin && (
              <Field label="Saved customer">
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const person = people.data?.find(
                      (p) => p.id === e.target.value,
                    );
                    setCustomer(person?.name ?? "");
                    A(person?.address ?? "");
                    G(person?.gstin ?? "");
                    S(person?.gstin.slice(0, 2) ?? "");
                  }}
                >
                  <option value="">Walk-in</option>
                  {people.data
                    ?.filter((p) => p.active)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.mobile}
                      </option>
                    ))}
                </select>
              </Field>
            )}
            {destination && (
              <>
                <Field label="Place of supply (state code)">
                  <input
                    required
                    maxLength={2}
                    value={destination.state}
                    onChange={(e) => S(e.target.value)}
                  />
                </Field>
                <Field label="Buyer GSTIN if registered">
                  <input
                    value={gstin}
                    onChange={(e) => G(e.target.value.toUpperCase())}
                  />
                </Field>
                <Field label="Customer address">
                  <input value={address} onChange={(e) => A(e.target.value)} />
                </Field>
              </>
            )}
            <Field label="Customer name / mobile (optional)">
              <input
                value={customer}
                onChange={(e) => {
                  setCustomer(e.target.value);
                  setKey(crypto.randomUUID());
                }}
                maxLength={200}
              />
            </Field>
            <Field label="Payment method">
              <select
                value={method}
                onChange={(e) => {
                  setMethod(e.target.value as typeof method);
                  setKey(crypto.randomUUID());
                }}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Payment reference (optional, no card details)">
              <input
                value={ref}
                maxLength={100}
                onChange={(e) => {
                  setRef(e.target.value);
                  setKey(crypto.randomUUID());
                }}
              />
            </Field>
            <Field label="Second method">
              <select
                value={splitMethod}
                onChange={(e) => {
                  setSplitMethod(e.target.value as typeof splitMethod);
                  setKey(crypto.randomUUID());
                }}
              >
                {["cash", "upi", "card", "other"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </Field>
            <Field label="Second amount ₹ (0 for single payment)">
              <input
                value={second}
                onChange={(e) => {
                  setSecond(e.target.value);
                  setKey(crypto.randomUUID());
                }}
                inputMode="decimal"
              />
            </Field>
            {Number(second) > 0 && (
              <Field label="Second payment reference">
                <input
                  maxLength={100}
                  value={splitRef}
                  onChange={(e) => {
                    setSplitRef(e.target.value);
                    setKey(crypto.randomUUID());
                  }}
                />
              </Field>
            )}
            {(method === "cash" ||
              (splitMethod === "cash" && Number(second) > 0)) && (
              <>
                <Field label="Cash tendered ₹ (optional)">
                  <input
                    value={tender}
                    onChange={(e) => setTender(e.target.value)}
                    inputMode="decimal"
                  />
                </Field>
                {tender && <Notice>{change()}</Notice>}
              </>
            )}
            <button className="primary wide" type="submit">
              Confirm & create invoice
            </button>
            <p className="muted small">
              Creates an immutable invoice and reduces stock. Print after
              saving.
            </p>
          </Form>
        </Modal>
      )}
    </div>
  );
}
