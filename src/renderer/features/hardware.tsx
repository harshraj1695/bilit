import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Printer, ScanLine } from "lucide-react";
import { call } from "../api";
import { Field, Notice } from "../components/ui";
import { neutral, testCode, type Alignment } from "../../shared/hardware";
import type { Input } from "../../shared/contracts";

export function Hardware() {
  const printers = useQuery({
    queryKey: ["printers"],
    queryFn: () => call("printers", {}),
  });
  const [kind, setKind] = useState<"receipt" | "labels">("receipt"),
    [printer, setPrinter] = useState("");
  const saved = useQuery({
    queryKey: ["alignment", kind, printer],
    queryFn: () => call("getAlignment", { kind, printer }),
  });
  return (
    <>
      <h2>Printer & scanner</h2>
      <p>Test equipment without creating a sale or changing inventory.</p>
      <div className="dashboard-grid">
        <section className="panel">
          <h3>
            <Printer size={18} /> Printer calibration
          </h3>
          <div className="form-grid">
            <Field label="Document">
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
              >
                <option value="receipt">Sales receipt</option>
                <option value="labels">Barcode label</option>
              </select>
            </Field>
            <Field label="Print queue">
              <select
                value={printer}
                onChange={(e) => setPrinter(e.target.value)}
              >
                <option value="">System default</option>
                {printers.data?.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.displayName || p.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <button onClick={() => void printers.refetch()}>
            Refresh printers
          </button>
          {printers.error && <Notice>{printers.error.message}</Notice>}
          {printers.data?.length === 0 && (
            <Notice>
              No print queue found. Install or pair the printer in system
              settings, then refresh. You can still preview or save a PDF.
            </Notice>
          )}
          {saved.error && <Notice>{saved.error.message}</Notice>}
          {saved.data && (
            <Calibration
              key={JSON.stringify([printer, kind])}
              kind={kind}
              printer={printer}
              initial={saved.data}
              reload={() => void saved.refetch()}
            />
          )}
        </section>
        <Scanner />
      </div>
    </>
  );
}
function Calibration({
  kind,
  printer,
  initial,
  reload,
}: {
  kind: "receipt" | "labels";
  printer: string;
  initial: Alignment;
  reload: () => void;
}) {
  const [values, change] = useState(initial),
    [w, W] = useState(kind === "labels" ? 50 : 80),
    [h, H] = useState(kind === "labels" ? 30 : 80);
  const [html, preview] = useState(""),
    [message, show] = useState(""),
    [busy, setBusy] = useState(false);
  async function run(action: Input<"document">["action"] | "save") {
    setBusy(true);
    show("");
    try {
      if (action === "save") {
        await call("saveAlignment", { kind, printer, alignment: values });
        reload();
        show(
          "Calibration saved. Select the same queue when printing this document type.",
        );
        return;
      }
      const result = await call("document", {
        kind,
        printer,
        testAlignment: values,
        widthMm: w,
        heightMm: h,
        action,
        copies: 1,
      });
      preview(result.html ?? "");
      show(
        result.status === "submitted"
          ? "Submitted to the queue. Check the printed border and scan the barcode."
          : result.status,
      );
    } catch (error) {
      show((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset
      disabled={busy}
      onChange={() => {
        preview("");
        show("");
      }}
    >
      <p>
        Match the test dimensions to your paper. Print at 100% with driver
        scaling off. The border should sit 2 mm from each edge and the line
        should measure 20 mm.
      </p>
      <div className="form-grid">
        <Field label="Test width mm">
          <input
            type="number"
            min={40}
            max={216}
            value={w}
            onChange={(e) => W(Number(e.target.value))}
          />
        </Field>
        <Field label="Test height mm">
          <input
            type="number"
            min={25}
            max={1000}
            value={h}
            onChange={(e) => H(Number(e.target.value))}
          />
        </Field>
        {(["x", "y", "scale"] as const).map((k) => (
          <Field
            key={k}
            label={
              {
                x: "Horizontal mm (+ right)",
                y: "Vertical mm (+ down)",
                scale: "Scale % (90–110)",
              }[k]
            }
          >
            <input
              type="number"
              step="0.1"
              min={k === "scale" ? 90 : -10}
              max={k === "scale" ? 110 : 10}
              value={values[k]}
              onChange={(e) =>
                change({ ...values, [k]: Number(e.target.value) })
              }
            />
          </Field>
        ))}
      </div>
      <p className="muted">
        Offsets and scaling can clip the edges. Check a test print before
        saving. Paper dimensions here only affect the test.
      </p>
      <div className="actions">
        <button onClick={() => void run("preview")}>Preview test</button>
        <button onClick={() => void run("pdf")}>Test PDF</button>
        <button onClick={() => void run("print")}>Print test</button>
        <button
          onClick={() => {
            change(neutral);
            preview("");
            show("Defaults restored in this form. Save to apply.");
          }}
        >
          Reset
        </button>
        <button className="primary" onClick={() => void run("save")}>
          Save calibration
        </button>
      </div>
      {message && <Notice>{message}</Notice>}
      {html && (
        <iframe
          title="Calibration preview"
          className="print-preview"
          sandbox=""
          srcDoc={html}
        />
      )}
    </fieldset>
  );
}
function Scanner() {
  const [expected, setExpected] = useState(testCode),
    [last, setLast] = useState(""),
    [matches, setMatches] = useState(0),
    [misses, setMisses] = useState(0);
  const reader = useRef<HTMLInputElement>(null);
  function reset() {
    setLast("");
    setMatches(0);
    setMisses(0);
    if (reader.current) reader.current.value = "";
  }
  return (
    <section className="panel">
      <h3>
        <ScanLine size={18} /> Barcode reader test
      </h3>
      <p>
        Connect a USB reader or pair a Bluetooth reader in HID keyboard mode.
        Set its suffix to Enter or Tab. Click Start scanning and scan the
        printed test barcode three times.
      </p>
      <Field label="Expected barcode">
        <input
          maxLength={100}
          value={expected}
          onChange={(e) => {
            reset();
            setExpected(e.target.value);
          }}
        />
      </Field>
      <button
        onClick={() => {
          reset();
          reader.current?.focus();
        }}
      >
        Start scanning
      </button>
      <p className="muted">
        To check an inventory label, type its exact code above and focus the
        scan field.
      </p>
      <Field label="Scan here">
        <input
          ref={reader}
          autoComplete="off"
          maxLength={128}
          onKeyDown={(e) => {
            if (!["Enter", "Tab"].includes(e.key) || !e.currentTarget.value)
              return;
            e.preventDefault();
            const value = e.currentTarget.value;
            e.currentTarget.value = "";
            setLast(value);
            if (value === expected) setMatches((n) => n + 1);
            else setMisses((n) => n + 1);
          }}
        />
      </Field>
      <Notice>
        {last
          ? (last === expected ? "Exact match" : "Mismatch") +
            " · Received " +
            last
          : "Waiting for a scan"}{" "}
        · {matches} matched · {misses} mismatched
      </Notice>
      <button
        onClick={() => {
          reset();
          setExpected(testCode);
        }}
      >
        Reset scanner test
      </button>
      <p className="muted">
        Keyboard input and reader input look identical to the app. Only scanning
        a physical label verifies the reader.
      </p>
    </section>
  );
}
