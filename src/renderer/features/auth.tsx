import { OwnerTools } from "./shop";
import { useState } from "react";
import { Footprints, ShieldCheck } from "lucide-react";
import { call } from "../api";
import { Field, Form } from "../components/ui";
import type { Session } from "../../shared/contracts";
export function AuthScreen({
  initialized,
  onLogin,
  onSetup,
}: {
  initialized: boolean;
  onLogin: (s: Session) => void;
  onSetup: () => void;
}) {
  const [adding, setAdding] = useState(false),
    [show, setShow] = useState(false);
  const [code, setCode] = useState(""),
    [name, setName] = useState(""),
    [address, setAddress] = useState(""),
    [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [owner, setOwner] = useState(""),
    [ownerPassword, setOwnerPassword] = useState("");
  const setup = !initialized || adding;
  return (
    <main className="auth-layout">
      <aside className="auth-story">
        <div className="brand">
          <Footprints size={34} />
          <span>Lalita POS</span>
        </div>
        <div>
          <span className="eyebrow">YOUR STORE, AT YOUR PACE</span>
          <h1>
            A good day
            <br />
            starts here.
          </h1>
          <p>
            Every size. Every sale.
            <br />
            Your retail workspace, right on this computer.
          </p>
        </div>
        <p className="local-note">
          <ShieldCheck size={18} /> Local data · No internet required
        </p>
      </aside>
      <section className="auth-card">
        <span className="eyebrow">
          {setup ? "LET’S GET YOU READY" : "WELCOME BACK"}
        </span>
        <h2>
          {!initialized
            ? "Set up your first shop"
            : adding
              ? "Create another shop"
              : "Sign in to your shop"}
        </h2>
        <p className="muted">
          {setup
            ? "Choose your own credentials. Passwords need at least 12 characters."
            : "Use your shop code and assigned account."}
        </p>
        <Form
          onSubmit={async () => {
            if (setup) {
              const input = {
                owner: { username: owner, password: ownerPassword },
                shop: { code, name, address, username, password },
              };
              if (initialized) await call("createShop", input);
              else await call("setup", input);
              setPassword("");
              setOwnerPassword("");
              setAdding(false);
              onSetup();
            } else
              onLogin(
                await call("login", { businessCode: code, username, password }),
              );
          }}
        >
          {setup && (
            <>
              <div className="subheading">Installation owner</div>
              <Field label="Owner username">
                <input
                  required
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  autoComplete="off"
                />
              </Field>
              <Field label="Owner password">
                <input
                  required
                  minLength={initialized ? 1 : 12}
                  type="password"
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  autoComplete={
                    initialized ? "current-password" : "new-password"
                  }
                />
              </Field>
              <div className="subheading">Shop and first admin</div>
            </>
          )}
          <Field label="Shop code">
            <input
              autoFocus
              required
              pattern="[A-Z0-9-]{2,20}"
              placeholder="e.g. STORE-01"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </Field>
          {setup && (
            <>
              <Field label="Shop name">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field label="Address">
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </Field>
            </>
          )}
          <Field label={setup ? "Admin username" : "Username"}>
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
          </Field>
          <Field label="Password">
            <input
              required
              minLength={setup ? 12 : 1}
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={setup ? "new-password" : "current-password"}
            />
          </Field>
          <label className="check">
            <input
              type="checkbox"
              checked={show}
              onChange={(e) => setShow(e.target.checked)}
            />{" "}
            Show password
          </label>
          <button className="primary wide" type="submit">
            {setup ? "Create shop" : "Sign in"}
          </button>
        </Form>
        {initialized && !adding && <OwnerTools recover />}
        {initialized && (
          <button
            className="text-button"
            onClick={() => {
              setAdding(!adding);
              setPassword("");
              setOwnerPassword("");
            }}
          >
            {adding
              ? "Back to sign in"
              : "Installation owner: add another shop"}
          </button>
        )}
        <p className="muted small">
          {setup
            ? "The device owner can add shops. Shop accounts only access their assigned business."
            : "Accounts lock after repeated failed attempts."}
        </p>
      </section>
    </main>
  );
}
