import argon2 from "argon2";
import { randomUUID } from "node:crypto";
import type { DB } from "../db/database";
import type { Input, Session } from "../../shared/contracts";
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export const deny = (message = "This operation is not permitted") => {
  throw new AppError("FORBIDDEN", message);
};
const hash = (password: string) =>
  argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
export class Auth {
  private current: Session | null = null;
  private epoch = 0;
  private touched = Date.now();
  constructor(private db: DB) {}
  status() {
    return {
      initialized: !!this.db
        .prepare("SELECT id FROM installation_owners LIMIT 1")
        .get(),
    };
  }
  session(admin = false): Session {
    if (Date.now() - this.touched > 15 * 60 * 1000) this.logout();
    const s = this.current;
    if (!s) throw new AppError("AUTH", "Please sign in");
    const user = this.db
      .prepare("SELECT active,role FROM users WHERE business_id=? AND id=?")
      .get(s.businessId, s.userId) as
      { active: number; role: string } | undefined;
    if (!user?.active || user.role !== s.role) {
      this.logout();
      throw new AppError("AUTH", "Please sign in again");
    }
    if (admin && s.role !== "admin") deny();
    this.touched = Date.now();
    return { ...s };
  }
  assertGeneration(generation: string) {
    if (this.session().generation !== generation)
      throw new AppError("STALE", "Account changed; operation canceled");
  }
  logout() {
    this.current = null;
    this.epoch++;
    return { ok: true as const };
  }
  async setup(input: Input<"setup">) {
    if (this.status().initialized) deny("Installation already configured");
    const [ownerHash, adminHash] = await Promise.all([
      hash(input.owner.password),
      hash(input.shop.password),
    ]);
    this.db.transaction(() => {
      if (this.status().initialized) deny("Installation already configured");
      this.db
        .prepare("INSERT INTO installation_owners VALUES(?,?,?)")
        .run(randomUUID(), input.owner.username, ownerHash);
      this.insertShop(input.shop, adminHash);
    })();
    return { ok: true as const };
  }
  private insertShop(shop: Input<"setup">["shop"], passwordHash: string) {
    const businessId = randomUUID();
    this.db
      .prepare(
        "INSERT INTO businesses(id,code,name,address,created_at) VALUES(?,?,?,?,?)",
      )
      .run(
        businessId,
        shop.code,
        shop.name,
        shop.address,
        new Date().toISOString(),
      );
    this.db
      .prepare(
        "INSERT INTO users(id,business_id,username,password_hash,role) VALUES(?,?,?,?,?)",
      )
      .run(randomUUID(), businessId, shop.username, passwordHash, "admin");
  }
  private async verify(
    key: string,
    encoded: string | undefined,
    password: string,
  ) {
    const attempt = this.db
      .prepare("SELECT failures,blocked_until FROM login_attempts WHERE key=?")
      .get(key) as { failures: number; blocked_until: number } | undefined;
    if (attempt && attempt.blocked_until > Date.now())
      throw new AppError("LOCKED", "Too many attempts. Try again later.");
    // Same expensive verification path for unknown usernames.
    const fallback =
      encoded ?? (await hash("unused-random-placeholder-password"));
    const valid = await argon2.verify(fallback, password);
    if (!encoded || !valid) {
      const failures = (attempt?.failures ?? 0) + 1;
      const until =
        Date.now() +
        (failures >= 5
          ? Math.min(900000, 1000 * 2 ** Math.min(failures, 20))
          : 0);
      this.db
        .prepare(
          "INSERT INTO login_attempts VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET failures=excluded.failures,blocked_until=excluded.blocked_until",
        )
        .run(key, failures, until);
      throw new AppError("AUTH", "Invalid credentials");
    }
    this.db.prepare("DELETE FROM login_attempts WHERE key=?").run(key);
  }
  async issue(i: Input<"issueCode">) {
    await this.owner(i.owner);
    const code = randomUUID(),
      digest = await hash(code);
    this.db
      .prepare(
        "INSERT OR REPLACE INTO recovery SELECT id,? FROM installation_owners WHERE username=?",
      )
      .run(digest, i.owner.username);
    return { code };
  }
  async recover(i: Input<"recover">) {
    const row = this.db
      .prepare(
        "SELECT o.id,r.digest FROM installation_owners o JOIN recovery r ON r.owner_id=o.id WHERE o.username=?",
      )
      .get(i.username) as { id: string; digest: string } | undefined;
    await this.verify("recover:" + i.username, row?.digest, i.code);
    if (!row) throw new AppError("AUTH", "Invalid code");
    const encoded = await hash(i.password);
    this.db.transaction(() => {
      if (
        !this.db
          .prepare("DELETE FROM recovery WHERE owner_id=? AND digest=?")
          .run(row.id, row.digest).changes
      )
        deny();
      this.db
        .prepare("UPDATE installation_owners SET password_hash=? WHERE id=?")
        .run(encoded, row.id);
      this.db
        .prepare("DELETE FROM login_attempts WHERE key=?")
        .run("owner:" + i.username);
    })();
    this.logout();
    return { ok: true };
  }
  async owner(credentials: { username: string; password: string }) {
    const row = this.db
      .prepare("SELECT password_hash FROM installation_owners WHERE username=?")
      .get(credentials.username) as { password_hash: string } | undefined;
    await this.verify(
      `owner:${credentials.username}`,
      row?.password_hash,
      credentials.password,
    );
  }
  async createShop(input: Input<"createShop">) {
    await this.owner(input.owner);
    const passwordHash = await hash(input.shop.password);
    this.db.transaction(() => this.insertShop(input.shop, passwordHash))();
    return { ok: true as const };
  }
  async login(input: Input<"login">): Promise<Session> {
    this.logout();
    const epoch = this.epoch;
    const user = this.db
      .prepare(
        "SELECT u.*,b.name business_name FROM users u JOIN businesses b ON b.id=u.business_id WHERE b.code=? AND u.username=? AND u.active=1",
      )
      .get(input.businessCode, input.username) as
      | {
          id: string;
          business_id: string;
          role: "admin" | "biller";
          username: string;
          password_hash: string;
          business_name: string;
        }
      | undefined;
    await this.verify(
      `shop:${input.businessCode}:${input.username}`,
      user?.password_hash,
      input.password,
    );
    if (epoch !== this.epoch)
      throw new AppError("STALE", "Sign-in was canceled");
    if (!user) deny();
    this.current = {
      userId: user!.id,
      businessId: user!.business_id,
      role: user!.role,
      username: user!.username,
      businessName: user!.business_name,
      generation: randomUUID(),
    };
    this.touched = Date.now();
    return { ...this.current };
  }
  async createUser(input: Input<"createUser">) {
    const s = this.session(true);
    const encoded = await hash(input.password);
    this.assertGeneration(s.generation);
    this.db.transaction(() => {
      this.db
        .prepare(
          "INSERT INTO users(id,business_id,username,password_hash,role) VALUES(?,?,?,?,?)",
        )
        .run(randomUUID(), s.businessId, input.username, encoded, input.role);
      this.audit(s, "staff.created", input.username);
    })();
    return { ok: true as const };
  }
  async resetUser(input: Input<"resetUser">) {
    const s = this.session(true);
    const encoded = await hash(input.password);
    this.assertGeneration(s.generation);
    this.db.transaction(() => {
      const result = this.db
        .prepare(
          "UPDATE users SET password_hash=? WHERE business_id=? AND id=?",
        )
        .run(encoded, s.businessId, input.id);
      if (!result.changes) deny();
      this.audit(s, "staff.password-reset", input.id);
    })();
    return { ok: true as const };
  }
  audit(s: Session, event: string, entity: string) {
    this.db
      .prepare("INSERT INTO audit_events VALUES(?,?,?,?,?,?)")
      .run(
        randomUUID(),
        s.businessId,
        event,
        entity,
        s.userId,
        new Date().toISOString(),
      );
  }
}
