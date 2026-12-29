import { Hardware } from "./features/hardware";
import { Directory } from "./features/shop";
import { Report } from "./features/report";
import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  Footprints,
  LayoutDashboard,
  ShoppingBag,
  Boxes,
  Barcode,
  Receipt,
  Users,
  Settings,
  Database,
  History,
  LogOut,
  Moon,
  Sun,
  LockKeyhole,
} from "lucide-react";
import { call } from "./api";
import { AuthScreen } from "./features/auth";
import { POS } from "./features/pos";
import { InventoryScreen } from "./features/inventory";
import { InvoiceHistory, InvoiceDetail } from "./features/invoices";
import {
  Dashboard,
  Staff,
  Settings as ShopSettings,
  DataScreen,
  BarcodeStudio,
  Audit,
} from "./features/admin";
import type { Session, Invoice } from "../shared/contracts";
import "./styles/app.css";
const client = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false, staleTime: 0 },
  },
});
const routes = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard, admin: true },
  { id: "pos", label: "New sale", icon: ShoppingBag, admin: false },
  { id: "inventory", label: "Inventory", icon: Boxes, admin: true },
  { id: "hardware", label: "Printer & scanner", icon: Barcode, admin: true },
  { id: "barcode", label: "Barcode studio", icon: Barcode, admin: true },
  { id: "invoices", label: "Sales history", icon: Receipt, admin: false },
  { id: "staff", label: "Staff accounts", icon: Users, admin: true },
  { id: "reports", label: "Reports", icon: Receipt, admin: true },
  { id: "audit", label: "Audit history", icon: History, admin: true },
  { id: "data", label: "Exports & backups", icon: Database, admin: true },
  { id: "directory", label: "Contacts", icon: Users, admin: true },
  { id: "settings", label: "Settings", icon: Settings, admin: true },
];
function App() {
  const [session, setSession] = useState<Session | null>(null),
    [route, setRoute] = useState("dashboard"),
    [dirty, setDirty] = useState(false),
    [invoice, setInvoice] = useState<Invoice | null>(null),
    [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
  const status = useQuery({
    queryKey: ["status"],
    queryFn: () => call("status", {}),
  });
  const reset = useCallback(() => {
    setSession(null);
    setInvoice(null);
    setDirty(false);
    client.clear();
  }, []);
  useEffect(() => {
    window.addEventListener("session-expired", reset);
    return () => window.removeEventListener("session-expired", reset);
  }, [reset]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("theme", document.documentElement.dataset.theme);
  }, [dark]);
  useEffect(() => {
    if (!session) return;
    let timer: ReturnType<typeof setTimeout>;
    const touch = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => {
          void call("logout", {}).finally(reset);
        },
        15 * 60 * 1000,
      );
    };
    touch();
    window.addEventListener("pointerdown", touch);
    window.addEventListener("keydown", touch);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
    };
  }, [session, reset]);
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [dirty]);
  const cartChange = useCallback((value: boolean) => setDirty(value), []);
  async function logout() {
    if (
      dirty &&
      !confirm("Discard this cart and sign out? Hold it first to resume later.")
    )
      return;
    await call("logout", {});
    reset();
  }
  function navigate(next: string) {
    if (next === route) return;
    if (dirty && !confirm("Discard this cart? Hold it first to resume later."))
      return;
    setDirty(false);
    setRoute(next);
  }
  if (!window.pos)
    return (
      <main className="empty">
        <h1>Open Lalita POS in Electron</h1>
        <p>The secure desktop host is required.</p>
      </main>
    );
  if (!session)
    return status.data ? (
      <AuthScreen
        initialized={status.data.initialized}
        onSetup={() => void client.invalidateQueries()}
        onLogin={(s) => {
          client.clear();
          setSession(s);
          setRoute(s.role === "admin" ? "dashboard" : "pos");
        }}
      />
    ) : (
      <main className="empty">
        {status.error ? status.error.message : "Opening local workspace…"}
      </main>
    );
  const admin = session.role === "admin";
  return (
    <div className="app-shell" key={session.generation}>
      <aside className="sidebar">
        <div className="brand">
          <Footprints size={28} />
          <div>
            Lalita POS<small>RETAIL WORKSPACE</small>
          </div>
        </div>
        <div className="shop-identity">
          <span className="shop-avatar">
            {session.businessName.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <strong>{session.businessName}</strong>
            <small>Local workspace</small>
          </div>
        </div>
        <nav aria-label="Main navigation">
          {routes
            .filter((r) => !r.admin || admin)
            .map((r) => (
              <button
                key={r.id}
                aria-current={route === r.id ? "page" : undefined}
                className={route === r.id ? "active" : ""}
                onClick={() => navigate(r.id)}
              >
                <r.icon size={19} />
                {r.label}
              </button>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="user">
            <span className="shop-avatar">
              {session.username.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <strong>{session.username}</strong>
              <small>{session.role}</small>
            </div>
          </div>
          <button onClick={() => void logout()}>
            <LogOut size={17} /> Sign out / switch shop
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div>
            <span className="muted">Workspace / </span>
            <strong>{routes.find((r) => r.id === route)?.label}</strong>
          </div>
          <div className="actions">
            <span className="local-badge">
              <span /> Local database
            </span>
            <button
              aria-label="Toggle dark theme"
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button onClick={() => void logout()}>
              <LockKeyhole size={17} /> Lock
            </button>
          </div>
        </header>
        <main className={route === "pos" ? "page pos-page" : "page"}>
          {route === "dashboard" && admin && (
            <Dashboard newSale={() => navigate("pos")} />
          )}
          {route === "pos" && (
            <POS
              admin={admin}
              onCartChange={cartChange}
              onInvoice={setInvoice}
            />
          )}
          {route === "inventory" && admin && <InventoryScreen />}
          {route === "hardware" && admin && <Hardware />}
          {route === "barcode" && admin && <BarcodeStudio />}
          {route === "invoices" && <InvoiceHistory onInvoice={setInvoice} />}
          {route === "staff" && admin && <Staff />}
          {route === "directory" && admin && <Directory />}
          {route === "settings" && admin && <ShopSettings />}
          {route === "data" && admin && <DataScreen />}
          {route === "reports" && admin && <Report />}
          {route === "audit" && admin && <Audit />}
        </main>
        <footer className="app-footer">
          Lalita POS 0.1.0 · Development release
        </footer>
      </div>
      {invoice && (
        <InvoiceDetail
          invoice={invoice}
          admin={admin}
          onClose={() => setInvoice(null)}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);
