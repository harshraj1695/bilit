import { align, testPage } from "./services/calibration";
import { Schedule } from "./services/schedule";
import { configureWorkbook, status } from "./services/workbook-sync";
import { app, BrowserWindow, ipcMain, dialog, session } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import { openDatabase } from "./db/database";
import { Application } from "./services/application";
import { AppError } from "./auth/auth";
import { validateOutput } from "../shared/outputs";
import { schemas, type Operation, type Input } from "../shared/contracts";
import { receiptHtml, labelsHtml } from "./services/documents";
import { exportWorkbook, backupInstallation } from "./services/exports";
import { restoreInstallation } from "./services/restore";
const isTest = !app.isPackaged && process.env.LALITA_TEST === "1";
app.setName(
  app.isPackaged
    ? "Lalita POS"
    : isTest
      ? "Lalita POS Test"
      : "Lalita POS Development",
);
const dataDir =
  isTest && process.env.LALITA_TEST_DIR
    ? process.env.LALITA_TEST_DIR
    : join(app.getPath("appData"), app.getName());
app.setPath("userData", dataDir);
if (!app.requestSingleInstanceLock()) app.quit();
else
  void app
    .whenReady()
    .then(async () => {
      mkdirSync(dataDir, { recursive: true, mode: 0o700 });
      const db = openDatabase(
        join(dataDir, "database.sqlite"),
        join(__dirname, "migrations"),
      );
      const service = new Application(db);
      const window = new BrowserWindow({
        width: 1380,
        height: 900,
        minWidth: 1024,
        minHeight: 768,
        backgroundColor: "#f4f6f8",
        webPreferences: {
          preload: join(__dirname, "../preload/index.cjs"),
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
          webSecurity: true,
        },
      });
      const renderer = pathToFileURL(
        join(__dirname, "../renderer/index.html"),
      ).href;
      window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      window.webContents.on("will-navigate", (event) => event.preventDefault());
      session.defaultSession.setPermissionRequestHandler(
        (_wc, _permission, callback) => callback(false),
      );
      session.defaultSession.setPermissionCheckHandler(() => false);
      let restoring = false;
      const schedule = new Schedule(service);
      const runDaily = () => {
        if (!restoring && db.open) void schedule.tick().catch(() => {});
      };
      runDaily();
      const timer = setInterval(runDaily, 60000);
      app.on("before-quit", () => clearInterval(timer));
      const documents = new Set<BrowserWindow>();
      const closeDocuments = () => {
        for (const w of documents) if (!w.isDestroyed()) w.close();
        documents.clear();
      };
      async function document(input: Input<"document">) {
        const s = service.auth.session(
          input.kind === "labels" || !!input.testAlignment,
        );
        const correction =
          input.testAlignment ??
          (await service.invoke("getAlignment", {
            kind: input.kind,
            printer: input.printer ?? "",
          }));
        if (input.testAlignment && input.quick)
          throw new AppError("TEST", "Use the system dialog for test prints");
        let html: string;
        if (input.quick) {
          const profile = await service.invoke("printProfile", {
            kind: input.kind,
          });
          if (!profile?.printer || input.printer !== profile.printer)
            throw new AppError(
              "QUEUE",
              "Save and select a printer before quick printing",
            );
        }
        let pageWidth = input.widthMm,
          pageHeight = input.heightMm;
        const auto =
          !input.testAlignment && input.kind === "receipt" && input.autoLength;
        if (
          input.action === "print" &&
          input.printer &&
          !(await window.webContents.getPrintersAsync()).some(
            (p) => p.name === input.printer,
          )
        )
          throw new AppError("PRINTER", "Selected printer unavailable");
        service.auth.assertGeneration(s.generation);
        if (input.testAlignment) {
          if (pageWidth < 40 || pageHeight < 25)
            throw new AppError("SIZE", "Minimum test size is 40 × 25 mm");
          html = testPage(pageWidth, pageHeight);
        } else if (input.kind === "receipt") {
          if (!input.invoiceId)
            throw new AppError("VALIDATION", "Select an invoice");
          if (input.widthMm - 2 * (input.margin ?? 3) < 36)
            throw new AppError("SIZE", "Allow at least 36 mm printable width");
          html = receiptHtml(
            service.billing.invoice({ id: input.invoiceId }),
            input.widthMm,
            input.heightMm,
            {
              theme: input.theme,
              margin: input.margin,
              reprint: !!db
                .prepare(
                  "SELECT 1 FROM print_jobs WHERE business_id=? AND document_id=? AND status='submitted'",
                )
                .get(s.businessId, input.invoiceId),
            },
          );
        } else {
          if (!input.variantIds?.length)
            throw new AppError("VALIDATION", "Select variants");
          const all = service.inventory.search({ query: "" }),
            selected = all.filter((v) => input.variantIds!.includes(v.id));
          if (selected.length !== input.variantIds.length)
            throw new AppError("NOT_FOUND", "Variant not found");
          if (selected.length * input.copies > 1000)
            throw new AppError("VALIDATION", "Maximum 1000 labels per job");
          if (input.widthMm < 40 || input.heightMm < 25)
            throw new AppError("SIZE", "Use at least 40 × 25 mm");
          if (input.grid) {
            const { gap, margin, start } = input.grid;
            if (
              start >
              Math.floor((210 - 2 * margin + gap) / (pageWidth + gap)) *
                Math.floor((297 - 2 * margin + gap) / (pageHeight + gap))
            )
              throw new AppError("SIZE", "Check label size and start position");
            pageWidth = 210;
            pageHeight = 297;
          }
          html = labelsHtml(
            selected,
            service.billing.profile().name,
            input.widthMm,
            input.heightMm,
            input.copies,
            input.grid,
          );
        }
        html = align(html, correction);
        const jobId = input.testAlignment
          ? "calibration-" + input.kind
          : input.kind === "labels"
            ? "labels"
            : input.invoiceId!;
        if (input.action === "preview" && !auto)
          return { status: "preview", html };
        const printWindow = new BrowserWindow({
          show: false,
          webPreferences: {
            sandbox: true,
            contextIsolation: true,
            nodeIntegration: false,
            javascript: !!auto,
          },
        });
        documents.add(printWindow);
        printWindow.webContents.setWindowOpenHandler(() => ({
          action: "deny",
        }));
        try {
          await printWindow.loadURL(
            `data:text/html;charset=utf-8,${encodeURIComponent(html)}`,
          );
          service.auth.assertGeneration(s.generation);
          if (auto) {
            const pixels: number =
              await printWindow.webContents.executeJavaScript(
                "document.querySelector('main').getBoundingClientRect().height",
              );
            service.auth.assertGeneration(s.generation);
            pageHeight = Math.min(
              1000,
              Math.ceil((pixels * 25.4) / 96 + Math.max(0, correction.y)) + 4,
            );
            html = html.replace(
              "size:" + input.widthMm + "mm " + input.heightMm + "mm",
              "size:" + pageWidth + "mm " + pageHeight + "mm",
            );
            if (input.action === "preview")
              return { status: "Roll length " + pageHeight + " mm", html };
            await printWindow.loadURL(
              "data:text/html;charset=utf-8," + encodeURIComponent(html),
            );
            service.auth.assertGeneration(s.generation);
          }
          if (input.action === "pdf") {
            const result = await dialog.showSaveDialog(window, {
              title: "Export PDF",
              defaultPath: `${input.kind}-${Date.now()}.pdf`,
              filters: [{ name: "PDF", extensions: ["pdf"] }],
            });
            service.auth.assertGeneration(s.generation);
            if (result.canceled || !result.filePath)
              return { status: "canceled" };
            const pdf = await printWindow.webContents.printToPDF({
              printBackground: true,
              preferCSSPageSize: true,
            });
            service.auth.assertGeneration(s.generation);
            await writeFile(result.filePath, pdf);
            return { status: "saved locally" };
          }
          const status = await new Promise<string>((resolve) =>
            printWindow.webContents.print(
              {
                silent: !!input.quick,
                deviceName: input.printer,
                printBackground: true,
                pageSize: {
                  width: Math.round(pageWidth * 1000),
                  height: Math.round(pageHeight * 1000),
                },
                margins: { marginType: "none" },
              },
              (success, reason) =>
                resolve(
                  success
                    ? "submitted"
                    : reason.toLowerCase().includes("cancel")
                      ? "canceled"
                      : "failed",
                ),
            ),
          );
          db.prepare("INSERT INTO print_jobs VALUES(?,?,?,?,?,?)").run(
            randomUUID(),
            s.businessId,
            s.userId,
            jobId,
            status,
            new Date().toISOString(),
          );
          service.auth.audit(s, "print." + status, jobId);
          return { status };
        } finally {
          documents.delete(printWindow);
          if (!printWindow.isDestroyed()) printWindow.close();
        }
      }
      for (const operation of Object.keys(schemas) as Operation[])
        ipcMain.handle(`pos:${operation}`, async (event, raw: unknown) => {
          try {
            if (
              event.sender !== window.webContents ||
              event.senderFrame !== window.webContents.mainFrame ||
              event.senderFrame.url !== renderer
            )
              throw new AppError("FORBIDDEN", "Untrusted sender");
            if (restoring)
              throw new AppError(
                "BUSY",
                "Restore is in progress. Restart after it completes.",
              );
            const input = schemas[operation].parse(raw);
            const origin = [
              "recover",
              "issueCode",
              "schedule",
              "status",
              "setup",
              "login",
              "logout",
              "createShop",
              "backup",
              "restore",
            ].includes(operation)
              ? null
              : service.auth.session().generation;
            if (operation === "logout" || operation === "login")
              closeDocuments();
            let data: unknown;
            if (operation === "schedule") {
              const i = input as Input<"schedule">;
              await service.auth.owner(i.owner);
              if (i.action === "enable") {
                const result = await dialog.showOpenDialog(window, {
                  title: "Choose restricted daily backup folder",
                  properties: ["openDirectory", "createDirectory"],
                });
                if (!result.canceled) schedule.configure(result.filePaths[0]);
              }
              if (i.action === "disable") schedule.configure("");
              if (i.action === "enable" || i.action === "run")
                await schedule.tick();
              data = schedule.status();
            } else if (operation === "document")
              data = await document(input as Input<"document">);
            else if (operation === "printers") {
              service.auth.session();
              data = (await window.webContents.getPrintersAsync()).map((p) => ({
                name: p.name,
                displayName: p.displayName,
                status: "unknown",
              }));
            } else if (operation === "configureWorkbook") {
              const s = service.auth.session(true);
              if ((input as Input<"configureWorkbook">).disable)
                data = await configureWorkbook(service, "");
              else {
                const result = await dialog.showSaveDialog(window, {
                  title: "Choose the workbook to replace after each change",
                  defaultPath: "inventory-" + s.businessId + ".xlsx",
                  filters: [{ name: "Excel", extensions: ["xlsx"] }],
                });
                service.auth.assertGeneration(s.generation);
                data =
                  result.canceled || !result.filePath
                    ? status(service)
                    : await configureWorkbook(service, result.filePath);
              }
            } else if (operation === "exportWorkbook") {
              const s = service.auth.session(true);
              const result = await dialog.showSaveDialog(window, {
                title: "Export shop workbook",
                defaultPath: `shop-${Date.now()}.xlsx`,
                filters: [{ name: "Excel workbook", extensions: ["xlsx"] }],
              });
              service.auth.assertGeneration(s.generation);
              if (result.canceled || !result.filePath)
                data = { status: "canceled" };
              else {
                await exportWorkbook(
                  service,
                  result.filePath,
                  (input as Input<"exportWorkbook">).includePersonalData,
                );
                data = { status: "saved locally" };
              }
            } else if (operation === "backup") {
              const p = input as Input<"backup">;
              await service.auth.owner(p.owner);
              const result = await dialog.showOpenDialog(window, {
                title:
                  "Choose a restricted backup folder (includes all shops and accounts)",
                properties: ["openDirectory", "createDirectory"],
              });
              if (result.canceled) data = { status: "canceled" };
              else {
                await backupInstallation(service, result.filePaths[0], p.owner);
                data = {
                  status: "saved locally; cloud upload is not verified",
                };
              }
            } else if (operation === "restore") {
              const p = input as Input<"restore">;
              await service.auth.owner(p.owner);
              const result = await dialog.showOpenDialog(window, {
                title: "Select a full installation backup folder",
                properties: ["openDirectory"],
              });
              if (result.canceled) data = { status: "canceled" };
              else {
                if (schedule.busy)
                  throw new AppError("BUSY", "Wait for the scheduled backup");
                // Restored accounts must opt in before writing to this device’s previous destination.
                schedule.configure("");
                restoring = true;
                closeDocuments();
                try {
                  await restoreInstallation(
                    service,
                    result.filePaths[0],
                    join(dataDir, "database.sqlite"),
                    p.owner,
                  );
                  data = { status: "restored; restarting" };
                  setTimeout(() => {
                    app.relaunch();
                    app.exit(0);
                  }, 300);
                } catch (error) {
                  if (db.open) restoring = false;
                  else setTimeout(() => app.exit(1), 1000);
                  throw error;
                }
              }
            } else data = await service.invoke(operation, input);
            if (origin) service.auth.assertGeneration(origin);
            return { ok: true, data: validateOutput(operation, data) };
          } catch (error) {
            if (error instanceof ZodError)
              return {
                ok: false,
                error: {
                  code: "VALIDATION",
                  message: "Invalid input. Check the fields and try again.",
                },
              };
            if (error instanceof AppError)
              return {
                ok: false,
                error: { code: error.code, message: error.message },
              };
            const constraint =
              error instanceof Error &&
              error.message.includes("UNIQUE constraint");
            return {
              ok: false,
              error: {
                code: constraint ? "CONFLICT" : "FAILED",
                message: constraint
                  ? "This code, username or variant already exists."
                  : "Operation failed. Check the destination or input and retry.",
              },
            };
          }
        });
      app.on("second-instance", () => {
        if (window.isMinimized()) window.restore();
        window.focus();
      });
      app.on("before-quit", () => {
        service.auth.logout();
        closeDocuments();
      });
      app.on("will-quit", () => {
        if (db.open) db.close();
      });
      await window.loadURL(renderer);
    })
    .catch((error) => {
      dialog.showErrorBox(
        "Unable to start",
        error instanceof Error ? error.message : "Database could not be opened",
      );
      app.quit();
    });
app.on("window-all-closed", () => app.quit());
