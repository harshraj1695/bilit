import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Field, Notice } from "../components/ui";
import { call } from "../api";
import { money } from "../../shared/money";
export function Report() {
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const [from, F] = useState(today.slice(0, 8) + "01"),
    [to, T] = useState(today);
  const valid = !!from && !!to && from <= to;
  const { data, error } = useQuery({
    queryKey: ["report", from, to],
    queryFn: () => call("report", { from, to }),
    enabled: valid,
  });
  return (
    <>
      <h2>Shop reports</h2>
      <p>
        Dates include both days in India time. Refunds apply on the return date.
      </p>
      <div className="form-grid">
        <Field label="From">
          <input type="date" value={from} onChange={(e) => F(e.target.value)} />
        </Field>
        <Field label="Through">
          <input type="date" value={to} onChange={(e) => T(e.target.value)} />
        </Field>
      </div>
      {!valid && <Notice>Select a valid date range.</Notice>}
      {error && <Notice>{error.message}</Notice>}
      {data && (
        <>
          <div className="metric-grid">
            {Object.entries({
              "Finalized sales": data.sales,
              Refunds: data.refunds,
              "Estimated gross margin": data.margin,
              "Current stock at cost": data.stock,
            }).map(([name, value]) => (
              <article key={name} className="metric">
                <p>{name}</p>
                <b>{money(value)}</b>
              </article>
            ))}
          </div>
          <section className="panel">
            <h3>Payments less refunds</h3>
            {data.payments.map((p) => (
              <div key={p.method} className="list-row">
                <b>{p.method.toUpperCase()}</b>
                {money(p.amount)}
              </div>
            ))}
            <div className="list-row">
              <b>Net receipts</b>
              {money(data.sales - data.refunds)}
            </div>
          </section>
          <Notice>
            Margin uses the cost recorded at sale and recovers cost only for
            sellable returns. Stock value reflects current balances across all
            variants.
          </Notice>
        </>
      )}
    </>
  );
}
