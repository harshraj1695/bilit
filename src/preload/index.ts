import { contextBridge, ipcRenderer } from "electron";
import type { Api, Operation } from "../shared/contracts";
// Keep the sandbox preload dependency-free; no raw ipcRenderer reaches the renderer.
const operations: Operation[] = [
  "status",
  "setup",
  "login",
  "logout",
  "createShop",
  "search",
  "createProduct",
  "stock",
  "quote",
  "checkout",
  "invoices",
  "invoice",
  "returnSale",
  "dashboard",
  "staff",
  "createUser",
  "resetUser",
  "deactivateUser",
  "profile",
  "saveProfile",
  "hold",
  "held",
  "removeHeld",
  "audit",
  "printers",
  "document",
  "exportWorkbook",
  "backup",
  "restore",
];
const api = Object.fromEntries(
  operations.map((name) => [
    name,
    (input: unknown) => ipcRenderer.invoke(`pos:${name}`, input),
  ]),
) as Api;
contextBridge.exposeInMainWorld("pos", Object.freeze(api));
