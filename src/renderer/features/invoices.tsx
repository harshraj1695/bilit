import { useState } from "react";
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
    [width, setWidth] = useState(80),
    [height, setHeight] = useState(250),
    [html, setHtml] = useState(""),
    [status, setStatus] = useState(""),
    [returning, setReturning] = useState(false),
    [quantities, setQuantities] = useState<Record<string, number>>({}),
    [reason, setReason] = useState(""),
    [sellable, setSellable] = useState(true),
    [returnKey] = useState(crypto.randomUUID());
  const render = async (action: Input<"document">["action"]) => {
    try {
      const result = await call("document", {
        kind: "receipt",
        invoiceId: invoice.id,
        widthMm: width,
        heightMm: height,
        copies: 1,
        action,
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
        <Field label="Paper preset">
          <select
            value={`${width}x${height}`}
            onChange={(e) => {
              const [w, h] = e.target.value.split("x").map(Number);
              setWidth(w);
              setHeight(h);
            }}
          >
            <option value="58x250">58 mm roll</option>
            <option value="80x250">80 mm roll</option>
            <option value="148x210">A5</option>
            <option value="210x297">A4</option>
            <option value={`${width}x${height}`}>Custom</option>
          </select>
        </Field>
        <Field label="Width mm">
          <input
            type="number"
            min={25}
            max={216}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
          />
        </Field>
        <Field label="Height mm">
          <input
            type="number"
            min={15}
            max={1000}
            value={height}
            onChange={(e) => setHeight(Number(e.target.value))}
          />
        </Field>
      </div>
      <div className="actions">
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
              method: "cash",
            });
            setStatus(
              `Credit note ${result.creditNote}: refund ${money(result.amountPaise)}. Record cash handed back manually.`,
            );
            setReturning(false);
            await client.invalidateQueries();
          }}
        >
          <h3>Return against original sale</h3>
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
            Create credit note · cash refund
          </button>
        </Form>
      )}
    </Modal>
  );
}
