import { validateOutput } from "../../shared/outputs";
import { randomUUID } from "node:crypto";
import type { DB } from "../db/database";
import { Auth, AppError } from "../auth/auth";
import { Inventory } from "./inventory";
import { Billing } from "./billing";
import {
  schemas,
  type Operation,
  type Input,
  type Outputs,
} from "../../shared/contracts";
export class Application {
  readonly auth: Auth;
  readonly inventory: Inventory;
  readonly billing: Billing;
  constructor(readonly db: DB) {
    this.auth = new Auth(db);
    this.inventory = new Inventory(db, this.auth);
    this.billing = new Billing(db, this.auth, this.inventory);
  }
  async invoke<K extends Operation>(
    operation: K,
    raw: unknown,
  ): Promise<Outputs[K]> {
    const input = schemas[operation].parse(raw);
    // The switch establishes a finite operation allowlist; each service owns authorization.
    const result = await this.dispatch(operation, input);
    return validateOutput(operation, result);
  }
  private dispatch(operation: Operation, input: Input<Operation>): unknown {
    switch (operation) {
      case "status":
        return this.auth.status();
      case "setup":
        return this.auth.setup(input as Input<"setup">);
      case "login":
        return this.auth.login(input as Input<"login">);
      case "logout":
        return this.auth.logout();
      case "createShop":
        return this.auth.createShop(input as Input<"createShop">);
      case "search":
        return this.inventory.search(input as Input<"search">);
      case "createProduct":
        return this.inventory.create(input as Input<"createProduct">);
      case "stock":
        return this.inventory.stock(input as Input<"stock">);
      case "quote":
        return this.billing.quote(input as Input<"quote">);
      case "checkout":
        return this.billing.checkout(input as Input<"checkout">);
      case "invoice":
        return this.billing.invoice(input as Input<"invoice">);
      case "invoices":
        return this.billing.invoices();
      case "returnSale":
        return this.billing.returnSale(input as Input<"returnSale">);
      case "profile":
        return this.billing.profile();
      case "createUser":
        return this.auth.createUser(input as Input<"createUser">);
      case "resetUser":
        return this.auth.resetUser(input as Input<"resetUser">);
      case "saveProfile": {
        const s = this.auth.session(true),
          p = input as Input<"saveProfile">;
        this.db.transaction(() => {
          this.db
            .prepare(
              "UPDATE businesses SET name=?,address=?,mobile=?,footer=?,discount_limit_bps=? WHERE id=?",
            )
            .run(
              p.name,
              p.address,
              p.mobile,
              p.footer,
              p.discountLimitBps,
              s.businessId,
            );
          this.auth.audit(s, "profile.updated", s.businessId);
        })();
        return { ok: true };
      }
      case "staff": {
        const s = this.auth.session(true);
        return this.db
          .prepare(
            "SELECT id,username,role,active FROM users WHERE business_id=? ORDER BY username",
          )
          .all(s.businessId);
      }
      case "deactivateUser": {
        const s = this.auth.session(true),
          p = input as Input<"deactivateUser">;
        if (p.id === s.userId)
          throw new AppError(
            "VALIDATION",
            "You cannot deactivate your own account",
          );
        this.db.transaction(() => {
          const r = this.db
            .prepare("UPDATE users SET active=0 WHERE business_id=? AND id=?")
            .run(s.businessId, p.id);
          if (!r.changes) throw new AppError("NOT_FOUND", "User not found");
          this.auth.audit(s, "staff.deactivated", p.id);
        })();
        return { ok: true };
      }
      case "dashboard": {
        const s = this.auth.session(true);
        const today = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date());
        const totals = this.db
          .prepare(
            "SELECT COALESCE(SUM(total_paise),0) salesPaise,COUNT(*) invoices FROM invoices WHERE business_id=? AND date(created_at,'+5 hours','+30 minutes')=?",
          )
          .get(s.businessId, today) as object;
        const stock = this.db
          .prepare(
            "SELECT COALESCE(SUM(b.quantity),0) stockPairs,COALESCE(SUM(b.quantity<=v.reorder_point),0) lowStock FROM stock_balances b JOIN variants v ON v.business_id=b.business_id AND v.id=b.variant_id WHERE b.business_id=?",
          )
          .get(s.businessId) as object;
        const returns = this.db
          .prepare(
            "SELECT COALESCE(SUM(amount_paise),0) returnsPaise FROM returns WHERE business_id=? AND date(created_at,'+5 hours','+30 minutes')=?",
          )
          .get(s.businessId, today) as object;
        return { ...totals, ...stock, ...returns };
      }
      case "hold": {
        const s = this.auth.session();
        this.billing.quote(input as Input<"hold">);
        this.db
          .prepare("INSERT INTO held_carts VALUES(?,?,?,?,?)")
          .run(
            randomUUID(),
            s.businessId,
            s.userId,
            JSON.stringify(input),
            new Date().toISOString(),
          );
        return { ok: true };
      }
      case "held": {
        const s = this.auth.session();
        return (
          this.db
            .prepare(
              "SELECT id,snapshot,created_at FROM held_carts WHERE business_id=? AND user_id=? ORDER BY created_at DESC",
            )
            .all(s.businessId, s.userId) as {
            id: string;
            snapshot: string;
            created_at: string;
          }[]
        ).map((r) => ({
          ...r,
          snapshot: JSON.parse(r.snapshot) as Input<"hold">,
        }));
      }
      case "removeHeld": {
        const s = this.auth.session();
        this.db
          .prepare(
            "DELETE FROM held_carts WHERE business_id=? AND user_id=? AND id=?",
          )
          .run(s.businessId, s.userId, (input as Input<"removeHeld">).id);
        return { ok: true };
      }
      case "audit": {
        const s = this.auth.session(true);
        return this.db
          .prepare(
            "SELECT event,entity_id,created_at,actor_id FROM audit_events WHERE business_id=? ORDER BY created_at DESC LIMIT 200",
          )
          .all(s.businessId);
      }
      default:
        throw new AppError(
          "UNAVAILABLE",
          "This operation requires the desktop host",
        );
    }
  }
}
