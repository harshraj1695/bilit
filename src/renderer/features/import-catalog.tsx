import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { schemas } from "../../shared/contracts";
import { parseMoney } from "../../shared/money";
import { call } from "../api";
import { Form, Modal, Field, Notice } from "../components/ui";
const columns = [
  "Article",
  "Name",
  "Brand",
  "HSN",
  "Size system",
  "Sizes",
  "Colors",
  "Price INR",
  "Cost INR",
  "Opening pairs",
  "Reorder",
];
async function template() {
  const { Workbook } = (await import("exceljs")).default;
  const book = new Workbook();
  book.addWorksheet("Catalog").addRow(columns);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));
  link.download = "catalog-template.xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function ImportCatalog() {
  const [open, toggle] = useState(false),
    [rows, setRows] = useState<string[][]>([]),
    [mapping, map] = useState<number[]>([]),
    [message, show] = useState("");
  const client = useQueryClient();
  const seen = new Set<string>();
  const preview = rows.slice(1).map((row, i) => {
    const [
      article,
      name,
      brand,
      hsn,
      sizeSystem,
      sizes,
      colors,
      price,
      cost,
      stock,
      reorder,
    ] = mapping.map((index) => row[index] ?? "");
    try {
      if (seen.has(article)) throw Error("Duplicate article");
      seen.add(article);
      if (!stock || !reorder)
        throw Error("Opening stock and reorder point are required");
      const data = schemas.createProduct.safeParse({
        article,
        name,
        brand,
        hsn,
        sizeSystem,
        sizes: sizes.split(","),
        colors: colors.split(","),
        pricePaise: parseMoney(price),
        costPaise: parseMoney(cost),
        openingStock: Number(stock),
        reorderPoint: Number(reorder),
      });
      if (!data.success)
        throw Error(
          data.error.issues.map((issue) => issue.path.join(".")).join(", "),
        );
      for (const group of [data.data.sizes, data.data.colors])
        if (group.length !== new Set(group).size)
          throw Error("Duplicate size or color");
      return {
        data: data.data,
        label:
          "Row " +
          (i + 2) +
          " · " +
          article +
          " · " +
          name +
          " · " +
          sizes +
          " / " +
          colors +
          " · ₹" +
          price +
          " · " +
          stock +
          " per variant",
      };
    } catch (e) {
      return { label: "Row " + (i + 2) + " · " + (e as Error).message };
    }
  });
  return (
    <>
      <button
        onClick={() => {
          show("");
          toggle(true);
        }}
      >
        Import XLSX
      </button>
      {message && !open && <Notice>{message}</Notice>}
      {open && (
        <Modal
          title="Import footwear"
          onClose={() => {
            toggle(false);
            setRows([]);
            show("");
          }}
        >
          <p>
            First sheet, one new article per row. Use comma-separated sizes and
            colors. Size systems include UK/India, EU, US, CM and custom.
          </p>
          <Form onSubmit={template}>
            <button>Download template</button>
          </Form>
          <Field label="Select XLSX">
            <input
              type="file"
              accept=".xlsx"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                setRows([]);
                show("");
                if (!file) return;
                try {
                  if (file.size > 2000000) throw Error();
                  const { Workbook } = (await import("exceljs")).default;
                  const book = new Workbook();
                  await book.xlsx.load(await file.arrayBuffer());
                  const sheet = book.worksheets[0];
                  if (
                    !sheet ||
                    sheet.rowCount < 2 ||
                    sheet.rowCount > 501 ||
                    sheet.columnCount > 40
                  )
                    throw Error();
                  const data = Array.from({ length: sheet.rowCount }, (_, r) =>
                    Array.from({ length: sheet.columnCount }, (_, c) => {
                      const value = sheet.getCell(r + 1, c + 1).value;
                      if (
                        value != null &&
                        typeof value !== "string" &&
                        typeof value !== "number"
                      )
                        throw Error();
                      return String(value ?? "").trim();
                    }),
                  );
                  map(columns.map((key) => data[0].indexOf(key)));
                  setRows(data);
                } catch {
                  show(
                    "Use a plain XLSX under 2 MB with headers, up to 500 rows and 40 columns. Remove formulas and dates.",
                  );
                }
              }}
            />
          </Field>
          {message && <Notice>{message}</Notice>}
          {!!rows.length && (
            <Form
              onSubmit={async () => {
                const result = await call("importRows", {
                  rows: preview.map((r) => r.data!),
                });
                setRows([]);
                toggle(false);
                show(result.count + " variants imported");
                await client.invalidateQueries();
              }}
            >
              <div className="form-grid">
                {columns.map((key, i) => (
                  <Field key={key} label={key}>
                    <select
                      value={mapping[i]}
                      onChange={(e) =>
                        map(
                          mapping.map((v, j) =>
                            j === i ? Number(e.target.value) : v,
                          ),
                        )
                      }
                    >
                      <option value={-1}>Unmapped</option>
                      {rows[0].map((header, j) => (
                        <option key={j} value={j}>
                          {header}
                        </option>
                      ))}
                    </select>
                  </Field>
                ))}
              </div>
              <div className="label-selection">
                {preview.map((row, i) => (
                  <p key={i} className={row.data ? "" : "error"}>
                    {row.label}
                  </p>
                ))}
              </div>
              <button
                className="primary"
                disabled={preview.some((r) => !r.data)}
              >
                Import {preview.length} articles
              </button>
            </Form>
          )}
        </Modal>
      )}
    </>
  );
}
