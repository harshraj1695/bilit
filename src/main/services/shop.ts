import { neutral, deviceKey } from "../../shared/hardware";
import { randomUUID } from "node:crypto";
import { AppError, deny } from "../auth/auth";
import type { Application } from "./application";
import type {
  Input,
  Operation,
  Outputs,
  QuoteLine,
} from "../../shared/contracts";
import type { DB } from "../db/database";
import { tax } from "../../shared/money";
export function shopOperation(
  { auth, db }: Application,
  op: Operation,
  raw: unknown,
) {
  const s = auth.session(
      !["taxConfig", "printProfile", "getAlignment"].includes(op),
    ),
    b = s.businessId;
  switch (op) {
    case "contacts": {
      const i = raw as Input<"contacts">;
      return (
        db
          .prepare(
            "SELECT id,name,kind,mobile,address,gstin,active FROM contacts WHERE business_id=? AND kind=? AND instr(lower(name||' '||mobile||' '||gstin),lower(?))>0 ORDER BY name",
          )
          .all(b, i.kind, i.query) as Outputs["contacts"]
      ).map((r) => ({ ...r, active: Boolean(r.active) }));
    }
    case "taxConfig": {
      const cfg = config(db, b);
      return {
        ...cfg,
        rates: db
          .prepare(
            "SELECT hsn,effective,bps FROM rates WHERE business_id=? ORDER BY effective DESC",
          )
          .all(b),
      };
    }
    case "getAlignment": {
      const row = db
        .prepare(
          "SELECT profile FROM print_config WHERE business_id=? AND kind=?",
        )
        .get(b, deviceKey(raw as Input<"getAlignment">)) as
        { profile: string } | undefined;
      return row ? JSON.parse(row.profile) : neutral;
    }
    case "printProfile": {
      const row = db
        .prepare(
          "SELECT profile FROM print_config WHERE business_id=? AND kind=?",
        )
        .get(b, (raw as Input<"printProfile">).kind) as
        { profile: string } | undefined;
      return row ? JSON.parse(row.profile) : null;
    }
  }
  return db.transaction(() => {
    switch (op) {
      case "saveContact": {
        const i = raw as Input<"saveContact">;
        const args = [
          i.name,
          i.mobile,
          i.address,
          i.gstin,
          +i.active,
          b,
          i.kind,
          i.id ?? randomUUID(),
        ];
        if (
          !db
            .prepare(
              i.id
                ? "UPDATE contacts SET name=?,mobile=?,address=?,gstin=?,active=? WHERE business_id=? AND kind=? AND id=?"
                : "INSERT INTO contacts(name,mobile,address,gstin,active,business_id,kind,id) VALUES(?,?,?,?,?,?,?,?)",
            )
            .run(...args).changes
        )
          deny();
        break;
      }
      case "saveTax": {
        const i = raw as Input<"saveTax">;
        db.prepare("INSERT OR REPLACE INTO tax_config VALUES(?,?,?)").run(
          b,
          i.gstin,
          +i.inclusive,
        );
        break;
      }
      case "addRate": {
        const i = raw as Input<"addRate">;
        db.prepare("INSERT INTO rates VALUES(?,?,?,?)").run(
          b,
          i.hsn,
          i.effective,
          i.bps,
        );
        break;
      }
      case "saveAlignment": {
        const i = raw as Input<"saveAlignment">;
        db.prepare("INSERT OR REPLACE INTO print_config VALUES(?,?,?)").run(
          b,
          deviceKey(i),
          JSON.stringify(i.alignment),
        );
        break;
      }
      case "savePrinter": {
        const i = raw as Input<"savePrinter">;
        db.prepare("INSERT OR REPLACE INTO print_config VALUES(?,?,?)").run(
          b,
          i.kind,
          JSON.stringify(i),
        );
        break;
      }
      default:
        deny();
    }
    auth.audit(s, op, b);
    return { ok: true };
  })();
}
function config(db: DB, b: string) {
  const row = db
    .prepare("SELECT gstin,inclusive FROM tax_config WHERE business_id=?")
    .get(b) as { gstin: string; inclusive: number } | undefined;
  return { gstin: row?.gstin ?? "", inclusive: !!row?.inclusive };
}
export function applyTax(
  db: DB,
  b: string,
  lines: QuoteLine[],
  destination: Input<"quote">["destination"],
) {
  const { gstin: seller, inclusive } = config(db, b);
  if (!seller) return;
  const place = destination ?? {
    state: seller.slice(0, 2),
    gstin: "",
    address: "",
  };
  const day = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const rule = db.prepare(
    "SELECT r.hsn,r.bps FROM rates r JOIN products p ON p.business_id=r.business_id AND p.hsn=r.hsn JOIN variants v ON v.business_id=p.business_id AND v.product_id=p.id WHERE r.business_id=? AND v.id=? AND r.effective<=? ORDER BY r.effective DESC LIMIT 1",
  );
  return {
    seller,
    inclusive,
    destination: place,
    lines: lines.map((line) => {
      const rate = rule.get(b, line.variantId, day) as
        { bps: number; hsn: string } | undefined;
      if (!rate)
        throw new AppError(
          "GST",
          "Set the product HSN and an effective tax rate before billing.",
        );
      const amounts = tax(
        line.totalPaise,
        rate.bps,
        inclusive,
        seller.slice(0, 2) !== place.state,
      );
      line.totalPaise = amounts.total;
      return { id: line.variantId, ...rate, ...amounts };
    }),
  };
}
