import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { call } from "../api";
import { Field, Form, Modal, Notice } from "../components/ui";
import { money } from "../../shared/money";
import type { Invoice, Input } from "../../shared/contracts";
export function InvoiceHistory({
  onInvoice,
}: {
  onInvoice: (i: Invoice) => void;
}) {
  const invoices = useQuery({
    queryKey: ["invoices"],
    queryFn: () => call("invoices", {}),
  });
  const [error, setError] = useState("");
  return (
    <>
      <h2>Sales history</h2>
      <p className="muted">
        Finalized bills are preserved. Corrections use linked credit notes.
      </p>
      {error && <Notice>{error}</Notice>}
      {invoices.error && <Notice>{invoices.error.message}</Notice>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Cashier</th>
              <th>Total</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {invoices.data?.map((i) => (
              <tr key={i.id}>
                <td>
                  <strong>{i.invoice_no}</strong>
                </td>
                <td>{new Date(i.created_at).toLocaleString("en-IN")}</td>
                <td>{i.customer || "Walk-in"}</td>
                <td>{i.cashier}</td>
                <td>{money(i.total_paise)}</td>
                <td>
                  <button
                    onClick={async () => {
                      try {
                        onInvoice(await call("invoice", { id: i.id }));
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    Open bill
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {invoices.data?.length === 0 && (
          <div className="empty">
            No sales yet. Completed bills will appear here.
          </div>
        )}
      </div>
    </>
  );
}
export function InvoiceDetail({
  invoice,
  admin,
  onClose,
}: {
  invoice: Invoice;
  admin: boolean;
  onClose: () => void;
}) {
  const client = useQueryClient(),
    [theme, setTheme] = useState(true),
    [auto, setAuto] = useState(true),
    [margin, setMargin] = useState(3),
    [printer, choose] = useState(""),
    [width, setWidth] = useState(80),
    [height, setHeight] = useState(250),
    [html, setHtml] = useState(""),
    [status, setStatus] = useState(""),
    [returning, setReturning] = useState(false),
    [quantities, setQuantities] = useState<Record<string, number>>({}),
    [reason, setReason] = useState(""),
    [sellable, setSellable] = useState(true),
    [refund, setRefund] = useState<Input<"returnSale">["method"]>("cash"),
    [returnKey] = useState(crypto.randomUUID());
  const printers = useQuery({
    queryKey: ["printers"],
    queryFn: () => call("printers", {}),
  });
  const [saved, remember] = useState("");
  useEffect(() => {
    let live = true;
    void call("printProfile", { kind: "receipt" })
      .then((p) => {
        if (live && p) {
          remember(p.printer);
          setWidth(p.width);
          setHeight(p.height);
          choose(p.printer);
          setTheme(p.theme);
          setAuto(p.auto);
          setMargin(p.margin);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const render = async (action: Input<"document">["action"], quick = false) => {
    try {
      const result = await call("document", {
        kind: "receipt",
        invoiceId: invoice.id,
        theme,
        autoLength: auto,
        margin,
        printer: printer || undefined,
        widthMm: width,
        heightMm: height,
        copies: 1,
        action,
        quick,
      });
      setStatus(result.status);
      setHtml(result.html ?? "");
    } catch (e) {
      setStatus((e as Error).message);
    }
  };
  return (
    <Modal title={`Invoice ${invoice.invoice_no}`} onClose={onClose}>
      <div className="section-head">
        <div>
          <strong>{invoice.seller.name}</strong>
          <p className="muted">
            {invoice.customer || "Walk-in customer"} · {invoice.cashier}
          </p>
        </div>
        <b className="payment-total">{money(invoice.total_paise)}</b>
      </div>
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th>Quantity</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((i) => (
            <tr key={i.id}>
              <td>
                {i.name}
                <small>
                  {i.size_label} · {i.color}
                </small>
              </td>
              <td>
                {i.quantity}
                {i.returned > 0 && <small>{i.returned} returned</small>}
              </td>
              <td>{money(i.total_paise)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="form-grid">
        <Field label="Receipt design">
          <select
            value={theme ? "devotional" : "plain"}
            onChange={(e) => setTheme(e.target.value === "devotional")}
          >
            <option value="devotional">Radha Krishna · 3-day exchange</option>
            <option value="plain">Classic · shop footer</option>
          </select>
        </Field>
        <Field label="Paper preset">
          <select
            value={auto ? width + "x250" : width + "x" + height}
            onChange={(e) => {
              const [w, h] = e.target.value.split("x").map(Number);
              setWidth(w);
              setHeight(h);
              setAuto(h === 250);
            }}
          >
            {[48, 50, 58, 60, 76, 80, 100, 110].map((w) => (
              <option key={w} value={w + "x250"}>
                {w} mm roll
              </option>
            ))}
            <option value="105x148">A6</option>
            <option value="148x210">A5</option>
            <option value="210x297">A4</option>
            <option value="216x279">Letter</option>
            <option hidden value={auto ? width + "x250" : width + "x" + height}>
              Custom
            </option>
          </select>
        </Field>
        <Field label="Printer">
          <select value={printer} onChange={(e) => choose(e.target.value)}>
            <option value="">System default</option>
            {printers.data?.map((p) => (
              <option key={p.name} value={p.name}>
                {p.displayName || p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Margin mm">
          <input
            type="number"
            min={0}
            max={10}
            value={margin}
            onChange={(e) => setMargin(Number(e.target.value))}
          />
        </Field>
        <label className="check">
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => setAuto(e.target.checked)}
          />
          Fit roll length to bill
        </label>
        <Field label="Width mm">
          <input
            type="number"
            min={36}
            max={216}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
          />
        </Field>
        <Field label="Height mm">
          <input
            type="number"
            disabled={auto}
            min={15}
            max={1000}
            value={height}
            onChange={(e) => setHeight(Number(e.target.value))}
          />
        </Field>
      </div>
      {theme && <p>Exchange only within 3 days of purchase. No refunds.</p>}
      <div className="actions">
        {admin && (
          <Form
            onSubmit={async () => {
              await call("savePrinter", {
                kind: "receipt",
                printer,
                width,
                height,
                theme,
                auto,
                margin,
              });
              remember(printer);
              setStatus("Printer settings saved");
            }}
          >
            <button>Save shop print settings</button>
          </Form>
        )}
        {saved && saved === printer && (
          <button type="button" onClick={() => void render("print", true)}>
            Quick print to {saved}
          </button>
        )}
        <button onClick={() => void render("preview")}>Preview</button>
        <button onClick={() => void render("pdf")}>Export PDF</button>
        <button className="primary" onClick={() => void render("print")}>
          Print with system dialog
        </button>
        {admin && (
          <button onClick={() => setReturning(!returning)}>Return items</button>
        )}
      </div>
      {status && (
        <Notice>
          {status === "submitted"
            ? "Submitted to the print queue. Physical output is not verified."
            : status}
        </Notice>
      )}
      {html && (
        <iframe
          sandbox=""
          className="print-preview"
          title="Receipt preview"
          srcDoc={html}
        />
      )}
      {returning && (
        <Form
          onSubmit={async () => {
            const items = invoice.items
              .filter((i) => (quantities[i.id] ?? 0) > 0)
              .map((i) => ({
                itemId: i.id,
                quantity: quantities[i.id],
                sellable,
              }));
            const result = await call("returnSale", {
              invoiceId: invoice.id,
              key: returnKey,
              reason,
              items,
              method: refund,
            });
            setStatus(
              `Credit note ${result.creditNote}: refund ${money(result.amountPaise)}. Record the ${refund} refund manually.`,
            );
            setReturning(false);
            await client.invalidateQueries();
          }}
        >
          <h3>Return against original sale</h3>
          <Field label="Refund method">
            <select
              value={refund}
              onChange={(e) => setRefund(e.target.value as typeof refund)}
            >
              {["cash", "upi", "card", "other"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
          {invoice.items.map((i) => (
            <Field
              key={i.id}
              label={`${i.name} / ${i.size_label} — ${i.quantity - i.returned} remaining`}
            >
              <input
                type="number"
                min={0}
                max={i.quantity - i.returned}
                value={quantities[i.id] ?? 0}
                onChange={(e) =>
                  setQuantities({
                    ...quantities,
                    [i.id]: Number(e.target.value),
                  })
                }
              />
            </Field>
          ))}
          <Field label="Reason">
            <input
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <label className="check">
            <input
              type="checkbox"
              checked={sellable}
              onChange={(e) => setSellable(e.target.checked)}
            />{" "}
            Return to sellable stock (uncheck for damaged items)
          </label>
          <button type="submit" className="primary">
            Create credit note · {refund} refund
          </button>
        </Form>
      )}
    </Modal>
  );
}
