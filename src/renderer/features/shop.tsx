import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Input } from "../../shared/contracts";
import { call } from "../api";
import { Field, Form, Notice } from "../components/ui";
export function Directory() {
  const empty: Input<"saveContact"> = {
    kind: "supplier",
    name: "",
    mobile: "",
    address: "",
    gstin: "",
    active: true,
  };
  const [record, set] = useState(empty),
    [query, search] = useState("");
  const kind = record.kind;
  const data = useQuery({
    queryKey: ["contacts", kind, query],
    queryFn: () => call("contacts", { kind, query }),
  });
  return (
    <>
      <h2>Customers & suppliers</h2>
      <div className="actions">
        {(["supplier", "customer"] as const).map((k) => (
          <button
            key={k}
            className={kind === k ? "primary" : ""}
            onClick={() => {
              set({ ...empty, kind: k });
              search("");
            }}
          >
            {k === "supplier" ? "Suppliers" : "Customers"}
          </button>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <Field label="Search directory">
            <input value={query} onChange={(e) => search(e.target.value)} />
          </Field>
          {data.error && <Notice>{data.error.message}</Notice>}
          {data.data?.map((c) => (
            <div className="list-row" key={c.id}>
              <span>
                {c.name} {c.mobile} {!c.active && " · Archived"}
              </span>
              <button onClick={() => set(c)}>Edit</button>
            </div>
          ))}
        </section>
        <section className="panel">
          <h3>
            {record.id ? "Edit" : "Add"} {kind}
          </h3>
          <Form
            key={record.id ?? kind}
            onSubmit={async () => {
              await call("saveContact", record);
              set({ ...empty, kind });
              await data.refetch();
            }}
          >
            {(["name", "mobile", "address", "gstin"] as const).map((k) => (
              <Field key={k} label={k.toUpperCase()}>
                <input
                  required={k === "name"}
                  value={record[k]}
                  onChange={(e) =>
                    set({
                      ...record,
                      [k]:
                        k === "gstin"
                          ? e.target.value.toUpperCase()
                          : e.target.value,
                    })
                  }
                />
              </Field>
            ))}
            <label className="check">
              <input
                type="checkbox"
                checked={record.active}
                onChange={(e) => set({ ...record, active: e.target.checked })}
              />
              Active
            </label>
            {kind === "customer" && record.active && (
              <label className="check">
                <input type="checkbox" required />
                Customer agrees to storing these details
              </label>
            )}
            <button className="primary">Save {kind}</button>
            <button type="button" onClick={() => set({ ...empty, kind })}>
              Clear
            </button>
          </Form>
        </section>
      </div>
    </>
  );
}
export function TaxSettings() {
  const client = useQueryClient(),
    data = useQuery({
      queryKey: ["tax"],
      queryFn: () => call("taxConfig", {}),
    });
  const [gstin, G] = useState<string>(),
    [inclusive, I] = useState<boolean>(),
    [hsn, H] = useState(""),
    [effective, D] = useState(""),
    [rate, R] = useState(""),
    [msg, M] = useState("");
  if (!data.data)
    return <p>{data.error?.message ?? "Loading tax settings…"}</p>;
  const cfg = data.data;
  return (
    <section className="panel narrow">
      <h3>GST settings</h3>
      <p>
        Use the registered name and address in Shop settings. Enter reviewed
        rates per HSN. Missing rules block sales. Leave seller GSTIN empty for
        non-GST mode.
      </p>
      <Form
        onSubmit={async () => {
          await call("saveTax", {
            gstin: gstin ?? cfg.gstin,
            inclusive: inclusive ?? cfg.inclusive,
          });
          await client.invalidateQueries();
          M("Tax settings saved");
        }}
      >
        <Field label="Seller GSTIN">
          <input
            value={gstin ?? cfg.gstin}
            onChange={(e) => G(e.target.value.trim().toUpperCase())}
          />
        </Field>
        <label className="check">
          <input
            type="checkbox"
            checked={inclusive ?? cfg.inclusive}
            onChange={(e) => I(e.target.checked)}
          />
          Selling prices include GST
        </label>
        <button>Save tax mode</button>
      </Form>
      <Form
        onSubmit={async () => {
          await call("addRate", {
            hsn,
            effective,
            bps: Math.round(Number(rate) * 100),
          });
          await data.refetch();
          M("Rate added");
        }}
      >
        <Field label="HSN">
          <input required value={hsn} onChange={(e) => H(e.target.value)} />
        </Field>
        <Field label="Effective from">
          <input
            required
            type="date"
            value={effective}
            onChange={(e) => D(e.target.value)}
          />
        </Field>
        <Field label="Total GST %">
          <input
            required
            type="number"
            min={0}
            max={100}
            step=".01"
            value={rate}
            onChange={(e) => R(e.target.value)}
          />
        </Field>
        <button>Add rate</button>
      </Form>
      {msg && <Notice>{msg}</Notice>}
      {cfg.rates.map((r) => (
        <p key={r.hsn + r.effective}>
          {r.hsn} · {r.effective} · {r.bps / 100}%
        </p>
      ))}
    </section>
  );
}
export function OwnerTools({ recover = false }: { recover?: boolean }) {
  const [username, U] = useState(""),
    [password, P] = useState(""),
    [code, C] = useState(""),
    [msg, M] = useState(""),
    [action, A] = useState<Input<"schedule">["action"] | "issue">("status");
  return (
    <details className="panel">
      <summary>
        {recover
          ? "Recover installation owner"
          : "Owner recovery & daily backups"}
      </summary>
      {!recover && (
        <p>
          Full backups contain all shops and credentials in unencrypted form.
          Runs while open. Keeps 30 daily copies and one per week up to 12
          weeks. Generating a code invalidates the previous code. Store it
          privately.
        </p>
      )}
      <Form
        onSubmit={async () => {
          const owner = { username, password };
          if (recover) {
            await call("recover", { username, password, code });
            M(
              "Owner password updated. Generate another code after signing in.",
            );
            C("");
          } else if (action === "issue")
            M(
              "One-time recovery code " +
                (await call("issueCode", { owner })).code,
            );
          else M((await call("schedule", { owner, action })).status);
          P("");
        }}
      >
        <Field label="Device administrator">
          <input
            required
            value={username}
            onChange={(e) => U(e.target.value)}
          />
        </Field>
        {recover ? (
          <Field label="One-time recovery code">
            <input
              required
              value={code}
              onChange={(e) => C(e.target.value.trim())}
            />
          </Field>
        ) : (
          <Field label="Owner operation">
            <select
              value={action}
              onChange={(e) => A(e.target.value as typeof action)}
            >
              <option value="status">Check schedule</option>
              <option value="enable">Choose daily backup folder</option>
              <option value="run">Retry today's backup</option>
              <option value="disable">Stop daily backups</option>
              <option value="issue">Generate recovery code</option>
            </select>
          </Field>
        )}
        <Field
          label={
            recover ? "New owner password" : "Device administrator password"
          }
        >
          <input
            type="password"
            required
            minLength={12}
            value={password}
            onChange={(e) => P(e.target.value)}
          />
        </Field>
        <button>
          {recover ? "Reset owner password" : "Apply owner operation"}
        </button>
      </Form>
      {msg && <Notice>{msg}</Notice>}
    </details>
  );
}
