import { OwnerTools, TaxSettings } from "./shop";
import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShoppingBag, Receipt, Boxes, TriangleAlert } from "lucide-react";
import { call } from "../api";
import { Field, Form, Notice, Modal } from "../components/ui";
import { money } from "../../shared/money";
import type { Profile, Input } from "../../shared/contracts";
export function Dashboard({ newSale }: { newSale: () => void }) {
  const data = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => call("dashboard", {}),
  });
  const recent = useQuery({
    queryKey: ["invoices"],
    queryFn: () => call("invoices", {}),
  });
  const low = useQuery({
    queryKey: ["low-stock"],
    queryFn: () => call("search", { query: "" }),
  });
  const d = data.data;
  return (
    <>
      <div className="section-head">
        <div>
          <span className="eyebrow">STORE OVERVIEW</span>
          <h2>A clear view of your day</h2>
          <p className="muted">
            {new Date().toLocaleDateString("en-IN", {
              dateStyle: "full",
              timeZone: "Asia/Kolkata",
            })}{" "}
            · Asia/Kolkata
          </p>
        </div>
        <button className="primary" onClick={newSale}>
          New sale
        </button>
      </div>
      {data.error && <Notice>{data.error.message}</Notice>}
      <div className="metric-grid">
        {[
          {
            label: "Today’s sales",
            value: d ? money(d.salesPaise) : "—",
            Icon: ShoppingBag,
          },
          { label: "Bills today", value: d?.invoices ?? "—", Icon: Receipt },
          { label: "Pairs in stock", value: d?.stockPairs ?? "—", Icon: Boxes },
          {
            label: "Low-stock variants",
            value: d?.lowStock ?? "—",
            Icon: TriangleAlert,
          },
        ].map(({ label, value, Icon }) => (
          <article className="metric" key={label}>
            <Icon size={21} />
            <p>{label}</p>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <h3>Recent bills</h3>
          {recent.data?.slice(0, 6).map((i) => (
            <div className="list-row" key={i.id}>
              <div>
                <b>{i.invoice_no}</b>
                <small>
                  {i.customer || "Walk-in"} · {i.cashier}
                </small>
              </div>
              <b>{money(i.total_paise)}</b>
            </div>
          ))}
          {recent.data?.length === 0 && (
            <div className="empty">Your first sale will appear here.</div>
          )}
        </section>
        <section className="panel">
          <h3>Stock to watch</h3>
          {low.data
            ?.filter((v) => v.quantity <= v.reorder_point)
            .slice(0, 8)
            .map((v) => (
              <div className="list-row" key={v.id}>
                <div>
                  <b>{v.name}</b>
                  <small>
                    {v.size_label} · {v.color}
                  </small>
                </div>
                <span className="badge warning">{v.quantity} left</span>
              </div>
            ))}
          {low.data && !low.data.some((v) => v.quantity <= v.reorder_point) && (
            <div className="empty">No low-stock variants.</div>
          )}
        </section>
      </div>
      <Notice>
        Returns today: {money(d?.returnsPaise ?? 0)}. Sales are gross finalized
        receipts; returns are shown separately.
      </Notice>
    </>
  );
}
export function Staff() {
  const [reset, setReset] = useState<{ id: string; username: string } | null>(
      null,
    ),
    [secret, setSecret] = useState("");
  const client = useQueryClient(),
    data = useQuery({ queryKey: ["staff"], queryFn: () => call("staff", {}) });
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [role, setRole] = useState<"admin" | "biller">("biller"),
    [message, setMessage] = useState("");
  return (
    <>
      <h2>Staff accounts</h2>
      {reset && (
        <Modal
          title={"Reset password for " + reset.username}
          onClose={() => {
            setSecret("");
            setReset(null);
          }}
        >
          <Form
            onSubmit={async () => {
              await call("resetUser", { id: reset.id, password: secret });
              setSecret("");
              setReset(null);
              setMessage("Password updated for " + reset.username);
            }}
          >
            <Field label="New password (12+ characters)">
              <input
                type="password"
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
              />
            </Field>
            <button>Save password</button>
          </Form>
        </Modal>
      )}
      <p className="muted">Accounts belong to this shop only.</p>
      <div className="dashboard-grid">
        <section className="panel">
          <h3>Current staff</h3>
          {data.data?.map((u) => (
            <div className="list-row" key={u.id}>
              <div>
                <b>{u.username}</b>
                <small>
                  {u.role} · {u.active ? "Active" : "Inactive"}
                </small>
              </div>
              <button disabled={!u.active} onClick={() => setReset(u)}>
                Reset password
              </button>
              <button
                disabled={!u.active}
                onClick={async () => {
                  if (!confirm(`Deactivate ${u.username}?`)) return;
                  try {
                    await call("deactivateUser", { id: u.id });
                    await client.invalidateQueries({ queryKey: ["staff"] });
                  } catch (e) {
                    setMessage((e as Error).message);
                  }
                }}
              >
                Deactivate
              </button>
            </div>
          ))}
          {message && <Notice>{message}</Notice>}
        </section>
        <section className="panel">
          <h3>Add account</h3>
          <Form
            onSubmit={async () => {
              await call("createUser", { username, password, role });
              setUsername("");
              setPassword("");
              await client.invalidateQueries({ queryKey: ["staff"] });
            }}
          >
            <Field label="Username">
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </Field>
            <Field label="Password (12+ characters)">
              <input
                required
                type="password"
                minLength={12}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
            <Field label="Role">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as typeof role)}
              >
                <option value="biller">Biller</option>
                <option value="admin">Admin</option>
              </select>
            </Field>
            <button className="primary" type="submit">
              Create account
            </button>
          </Form>
        </section>
      </div>
    </>
  );
}
export function Settings() {
  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: () => call("profile", {}),
  });
  return (
    <>
      <h2>Shop settings</h2>
      {profile.data && <ProfileForm initial={profile.data} />}
      <TaxSettings />
    </>
  );
}
function ProfileForm({ initial }: { initial: Profile }) {
  const [p, setP] = useState(initial),
    [message, setMessage] = useState("");
  return (
    <section className="panel narrow">
      <Form
        onSubmit={async () => {
          await call("saveProfile", p);
          setMessage(
            "Shop profile saved. Existing receipts retain their original details.",
          );
        }}
      >
        {(["name", "address", "mobile", "footer"] as const).map((k) => (
          <Field
            key={k}
            label={
              {
                name: "Shop name",
                address: "Address",
                mobile: "Phone",
                footer: "Receipt footer / return policy",
              }[k]
            }
          >
            <input
              required={k === "name"}
              value={p[k]}
              onChange={(e) => setP({ ...p, [k]: e.target.value })}
            />
          </Field>
        ))}
        <Field label="Biller discount limit %">
          <input
            type="number"
            min={0}
            max={100}
            step="0.01"
            value={p.discountLimitBps / 100}
            onChange={(e) =>
              setP({
                ...p,
                discountLimitBps: Math.round(Number(e.target.value) * 100),
              })
            }
          />
        </Field>
        <Notice>Configure GST and effective HSN rates below.</Notice>
        <button type="submit" className="primary">
          Save settings
        </button>
        {message && <Notice>{message}</Notice>}
      </Form>
    </section>
  );
}
export function DataScreen() {
  const sync = useQuery({
    queryKey: ["workbook"],
    queryFn: () => call("workbookSyncStatus", {}),
  });
  const [message, setMessage] = useState(""),
    [pii, setPii] = useState(false),
    [username, setUsername] = useState(""),
    [password, setPassword] = useState("");
  return (
    <>
      <h2>Exports & backups</h2>
      <p className="muted">
        Save locally or into an installed cloud provider’s sync folder.
      </p>
      <div className="dashboard-grid">
        <section className="panel">
          <h3>Automatic local workbook</h3>
          <p>
            Replaces the selected file after inventory changes and sales.
            Includes costs. Use a dedicated private file.
          </p>
          <Notice>
            {sync.data?.state} {sync.data?.path}
          </Notice>
          {[false, true].map((disable) => (
            <Form
              key={String(disable)}
              onSubmit={async () => {
                await call("configureWorkbook", { disable });
                await sync.refetch();
              }}
            >
              <button disabled={disable && !sync.data?.path}>
                {disable ? "Stop automatic updates" : "Choose workbook"}
              </button>
            </Form>
          ))}
          <h3>Shop workbook</h3>
          <p>
            Catalog, stock, movements, invoices, payments and returns for this
            business. Excel is a snapshot, not the live database.
          </p>
          <Form
            onSubmit={async () =>
              setMessage(
                (await call("exportWorkbook", { includePersonalData: pii }))
                  .status,
              )
            }
          >
            <label className="check">
              <input
                type="checkbox"
                checked={pii}
                onChange={(e) => setPii(e.target.checked)}
              />{" "}
              Include customer details and payment references
            </label>
            <button type="submit" className="primary">
              Export XLSX snapshot
            </button>
          </Form>
        </section>
        <section className="panel">
          <h3>Full installation backup</h3>
          <p>
            Includes all shops and account password hashes. Requires device
            owner credentials. Store this unencrypted backup in a restricted or
            encrypted location.
          </p>
          <Form
            onSubmit={async () => {
              setMessage(
                (await call("backup", { owner: { username, password } }))
                  .status,
              );
              setPassword("");
            }}
          >
            <Field label="Owner username">
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </Field>
            <Field label="Owner password">
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <button type="submit">Choose folder & back up</button>
          </Form>
        </section>
      </div>
      {message && <Notice>{message}</Notice>}
      <Notice>
        Local file creation does not verify cloud upload. Use Owner recovery &
        daily backups to schedule copies. Full restore replaces every shop and
        account; the original installation is retained in a pre-restore
        snapshot.
      </Notice>
      <OwnerTools />
      <RestoreForm />
    </>
  );
}
export function BarcodeStudio() {
  const variants = useQuery({
    queryKey: ["labels-catalog"],
    queryFn: () => call("search", { query: "" }),
  });
  const printers = useQuery({
    queryKey: ["printers"],
    queryFn: () => call("printers", {}),
  });
  const [sheet, S] = useState(false),
    [gap, G] = useState(2),
    [margin, M] = useState(5),
    [start, T] = useState(1),
    [outline, O] = useState(true),
    [printer, P] = useState("");
  const [ids, setIds] = useState<string[]>([]),
    [width, setWidth] = useState(50),
    [height, setHeight] = useState(30),
    [copies, setCopies] = useState(1),
    [html, setHtml] = useState(""),
    [message, setMessage] = useState("");
  const [saved, remember] = useState("");
  useEffect(() => {
    let live = true;
    void call("printProfile", { kind: "labels" })
      .then((p) => {
        if (live && p) {
          remember(p.printer);
          setWidth(p.width);
          setHeight(p.height);
          P(p.printer);
          M(p.margin);
          S(p.auto);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const execute = async (
    action: Input<"document">["action"],
    quick = false,
  ) => {
    try {
      const result = await call("document", {
        kind: "labels",
        variantIds: ids,
        grid: sheet ? { gap, margin, start, outline } : undefined,
        printer: printer || undefined,
        widthMm: width,
        heightMm: height,
        copies,
        action,
        quick,
      });
      setHtml(result.html ?? "");
      setMessage(result.status);
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  return (
    <>
      <h2>Barcode studio</h2>
      <p className="muted">Stable Code 128 labels · Roll or A4 sticker sheet</p>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="form-grid">
            <Field label="Printer">
              <select value={printer} onChange={(e) => P(e.target.value)}>
                <option value="">System default</option>
                {printers.data?.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.displayName || p.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Label preset">
              <select
                value={width + "x" + height}
                onChange={(e) => {
                  const [w, h] = e.target.value.split("x").map(Number);
                  setWidth(w);
                  setHeight(h);
                }}
              >
                {[
                  "40x25",
                  "50x25",
                  "50x30",
                  "58x40",
                  "60x40",
                  "75x50",
                  "100x50",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
                <option hidden value={width + "x" + height}>
                  Custom
                </option>
              </select>
            </Field>
            <label className="check">
              <input
                type="checkbox"
                checked={sheet}
                onChange={(e) => S(e.target.checked)}
              />
              A4 sheet
            </label>
            {sheet && (
              <>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={outline}
                    onChange={(e) => O(e.target.checked)}
                  />
                  Crop guides
                </label>
                <Field label="Sheet margin mm">
                  <input
                    type="number"
                    min={0}
                    max={25}
                    value={margin}
                    onChange={(e) => M(Number(e.target.value))}
                  />
                </Field>
                <Field label="Gap mm">
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={gap}
                    onChange={(e) => G(Number(e.target.value))}
                  />
                </Field>
                <Field label="First position">
                  <input
                    type="number"
                    min={1}
                    value={start}
                    onChange={(e) => T(Number(e.target.value))}
                  />
                </Field>
                <p>
                  {Math.floor((210 - 2 * margin + gap) / (width + gap)) *
                    Math.floor((297 - 2 * margin + gap) / (height + gap))}{" "}
                  labels per sheet
                </p>
              </>
            )}
            <Field label="Width mm">
              <input
                type="number"
                min={40}
                max={216}
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
              />
            </Field>
            <Field label="Height mm">
              <input
                type="number"
                min={25}
                max={1000}
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
              />
            </Field>
            <Field label="Copies per variant">
              <input
                type="number"
                min={1}
                max={100}
                value={copies}
                onChange={(e) => setCopies(Number(e.target.value))}
              />
            </Field>
          </div>
          {
            <Form
              onSubmit={async () => {
                await call("savePrinter", {
                  kind: "labels",
                  printer,
                  width,
                  height,
                  theme: true,
                  auto: sheet,
                  margin,
                });
                remember(printer);
                setMessage("Printer settings saved");
              }}
            >
              <button>Save shop print settings</button>
            </Form>
          }
          {saved && saved === printer && (
            <button type="button" onClick={() => void execute("print", true)}>
              Quick print to {saved}
            </button>
          )}
          <div className="label-selection">
            {variants.data?.map((v) => (
              <label className="check list-row" key={v.id}>
                <input
                  type="checkbox"
                  checked={ids.includes(v.id)}
                  onChange={(e) =>
                    setIds(
                      e.target.checked
                        ? [...ids, v.id]
                        : ids.filter((id) => id !== v.id),
                    )
                  }
                />
                <span>
                  {v.name}
                  <small>
                    {v.size_label} · {v.color} · {v.barcode}
                  </small>
                </span>
              </label>
            ))}
          </div>
          <div className="actions">
            <button
              disabled={!ids.length}
              onClick={() => void execute("preview")}
            >
              Preview
            </button>
            <button disabled={!ids.length} onClick={() => void execute("pdf")}>
              Export PDF
            </button>
            <button
              disabled={!ids.length}
              className="primary"
              onClick={() => void execute("print")}
            >
              Print
            </button>
          </div>
        </section>
        <section className="panel">
          {html ? (
            <iframe
              className="print-preview"
              sandbox=""
              title="Label preview"
              srcDoc={html}
            />
          ) : (
            <div className="empty">Select variants and preview the layout.</div>
          )}
        </section>
      </div>
      {message && <Notice>{message}</Notice>}
      <p className="muted small">
        Verify physical dimensions and scanner readability on your printer. A4
        grid sheets and a custom template designer are not available yet.
      </p>
    </>
  );
}
export function Audit() {
  const data = useQuery({
    queryKey: ["audit"],
    queryFn: () => call("audit", {}),
  });
  return (
    <>
      <h2>Audit history</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Event</th>
              <th>Entity</th>
            </tr>
          </thead>
          <tbody>
            {data.data?.map((r, i) => (
              <tr key={i}>
                <td>{new Date(r.created_at).toLocaleString("en-IN")}</td>
                <td>{r.event}</td>
                <td className="small">{r.entity_id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function RestoreForm() {
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [message, setMessage] = useState("");
  return (
    <section className="panel narrow">
      <h3>Restore all shops</h3>
      <p>
        Replaces this entire installation from a verified backup and restarts
        the application. A pre-restore snapshot is kept. You will need
        credentials from the restored backup to sign in.
      </p>
      <Form
        onSubmit={async () => {
          if (confirmation !== "RESTORE ALL SHOPS")
            throw new Error("Type RESTORE ALL SHOPS to confirm");
          setMessage(
            (
              await call("restore", {
                owner: { username, password },
                confirmation,
              })
            ).status,
          );
          setPassword("");
        }}
      >
        <Field label="Current owner username">
          <input
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </Field>
        <Field label="Current owner password">
          <input
            required
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field label="Type RESTORE ALL SHOPS">
          <input
            required
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
        </Field>
        <button type="submit">Select backup and restore</button>
        {message && <Notice>{message}</Notice>}
      </Form>
    </section>
  );
}
