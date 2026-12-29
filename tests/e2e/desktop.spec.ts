import { test, expect, _electron as electron } from "@playwright/test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
test("desktop setup, inventory, checkout, logout and restart persistence", async () => {
  const directory = await mkdtemp(join(tmpdir(), "lalita-e2e-"));
  const launch = () =>
    electron.launch({
      executablePath: resolve(
        "node_modules/electron/dist",
        process.platform === "win32"
          ? "electron.exe"
          : process.platform === "darwin"
            ? "Electron.app/Contents/MacOS/Electron"
            : "electron",
      ),
      args: ["."],
      env: { ...process.env, LALITA_TEST: "1", LALITA_TEST_DIR: directory },
    });
  let app = await launch();
  try {
    let page = await app.firstWindow();
    await expect(
      page.getByRole("heading", { name: "Set up your first shop" }),
    ).toBeVisible();
    await page
      .getByLabel("Owner username", { exact: true })
      .fill("device-owner");
    await page
      .getByLabel("Owner password", { exact: true })
      .fill("test-owner-password!");
    await page.getByLabel("Shop code", { exact: true }).fill("DEMO-A");
    await page
      .getByLabel("Shop name", { exact: true })
      .fill("Synthetic Test Shoes");
    await page.getByLabel("Admin username", { exact: true }).fill("admin");
    await page
      .getByLabel("Password", { exact: true })
      .fill("test-admin-password!");
    await page
      .getByRole("button", { name: "Create shop", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Sign in to your shop" }),
    ).toBeVisible();
    await page
      .getByLabel("Password", { exact: true })
      .fill("test-admin-password!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "A clear view of your day" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Printer & scanner" }).click();
    await page.getByLabel("Horizontal mm (+ right)").fill("1");
    await page.getByRole("button", { name: "Preview test" }).click();
    const target = page.frameLocator('iframe[title="Calibration preview"]');
    await expect(target.locator("strong")).toHaveText("LP260129");
    await expect(target.locator("svg")).toHaveCount(1);
    await expect(target.locator("main")).toHaveCSS("transform", /matrix/);
    await app.evaluate(({ dialog }, path) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: path });
    }, resolve("test-results/calibration.pdf"));
    await page.getByRole("button", { name: "Test PDF" }).click();
    await expect(
      page.getByText("saved locally", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Save calibration" }).click();
    await expect(page.getByText(/Calibration saved/)).toBeVisible();
    await page.getByRole("button", { name: "Start scanning" }).click();
    for (const value of ["LP260129", "lp260129", "LP260129"]) {
      await page.keyboard.type(value);
      await page.keyboard.press(value === "lp260129" ? "Tab" : "Enter");
    }
    await expect(page.getByText(/2 matched · 1 mismatched/)).toBeVisible();
    await page
      .getByRole("combobox", { name: "Document" })
      .selectOption("labels");
    await expect(page.getByLabel("Horizontal mm (+ right)")).toHaveValue("0");
    await page
      .getByRole("combobox", { name: "Document" })
      .selectOption("receipt");
    await expect(page.getByLabel("Horizontal mm (+ right)")).toHaveValue("1");
    await page.getByRole("button", { name: "Inventory", exact: true }).click();
    await page.getByRole("button", { name: "Import XLSX" }).click();
    const Excel = (await import("exceljs")).default;
    const book = new Excel.Workbook();
    const sheet = book.addWorksheet("Catalog");
    sheet.addRow([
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
    ]);
    sheet.addRow([
      "IM1",
      "Imported sandal",
      "",
      "",
      "EU",
      "45",
      "Brown",
      500,
      200,
      1,
      0,
    ]);
    await page.getByLabel("Select XLSX").setInputFiles({
      name: "catalog.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from(await book.xlsx.writeBuffer()),
    });
    await page
      .getByRole("button", { name: "Import 1 articles" })
      .click({ timeout: 10000 });
    await expect(page.getByRole("table")).toContainText("Imported sandal");
    await page.getByRole("button", { name: "Add footwear" }).click();
    await page
      .getByLabel("Product name", { exact: true })
      .fill("Test Walking Shoe");
    await page.getByLabel("Article / model code").fill("TEST-001");
    await page.getByLabel("Selling price ₹").fill("999.99");
    await page.getByLabel("Purchase cost ₹").fill("400.00");
    await page.getByLabel("Opening pairs per variant").fill("3");
    await page.getByRole("button", { name: "Create variants" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "New sale", exact: true }).click();
    await page
      .getByRole("button")
      .filter({ hasText: "Test Walking Shoe" })
      .first()
      .click();
    await page.getByRole("button", { name: "Take payment" }).click();
    await page
      .getByRole("button", { name: "Confirm & create invoice" })
      .click();
    await expect(page.getByRole("dialog")).toContainText("000001");
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(page.getByTitle("Receipt preview")).toBeVisible();
    const receipt = page.frameLocator('iframe[title="Receipt preview"]');
    await expect(receipt.locator("footer")).toContainText("Radhe Radhe");
    await expect(receipt.locator("footer svg")).toHaveCount(2);
    await expect(receipt.locator("header svg")).toHaveCount(1);
    await expect(receipt.locator("footer")).toContainText("No refunds.");
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByRole("button", { name: "Sign out / switch shop" }).click();
    await expect(
      page.getByRole("heading", { name: "Sign in to your shop" }),
    ).toBeVisible();
    await app.close();
    app = await launch();
    page = await app.firstWindow();
    await expect(
      page.getByRole("heading", { name: "Sign in to your shop" }),
    ).toBeVisible();
    await page.getByLabel("Shop code").fill("DEMO-A");
    await page.getByLabel("Username", { exact: true }).fill("admin");
    await page
      .getByLabel("Password", { exact: true })
      .fill("test-admin-password!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page
      .getByRole("button", { name: "Sales history", exact: true })
      .click();
    await expect(page.getByRole("table")).toContainText("999.99");
    // Render the same code-owned document HTML through Electron's real PDF engine.
    for (const [width, height, grid = 0] of [
      [58, 250],
      [80, 250],
      [148, 210],
      [210, 297],
      [50, 30],
      [210, 297, 1],
    ]) {
      const document = await page.evaluate(
        async ({ width, height, grid }) => {
          const invoices = await window.pos.invoices({});
          const variants = await window.pos.search({ query: "" });
          if (!invoices.ok || !variants.ok)
            throw new Error("Fixture unavailable");
          return window.pos.document({
            kind: grid || width === 50 ? "labels" : "receipt",
            invoiceId: invoices.data[0].id,
            variantIds: [variants.data[0].id],
            widthMm: grid ? 50 : width,
            heightMm: grid ? 30 : height,
            grid: grid
              ? { gap: 2, margin: 5, start: 27, outline: true }
              : undefined,
            copies: grid ? 2 : 1,
            action: "preview",
          });
        },
        { width, height, grid },
      );
      if (!document.ok || !document.data.html)
        throw new Error("Document generation failed");
      const encoded = await app.evaluate(async ({ BrowserWindow }, html) => {
        const print = new BrowserWindow({
          show: false,
          webPreferences: {
            sandbox: true,
            nodeIntegration: false,
            contextIsolation: true,
            javascript: false,
          },
        });
        try {
          await print.loadURL(
            "data:text/html;charset=utf-8," + encodeURIComponent(html),
          );
          return (
            await print.webContents.printToPDF({
              printBackground: true,
              preferCSSPageSize: true,
            })
          ).toString("base64");
        } finally {
          print.destroy();
        }
      }, document.data.html);
      const pdf = Buffer.from(encoded, "base64");
      if (grid) {
        expect(document.data.html.match(/<article>/g)).toHaveLength(2);
        expect(document.data.html.match(/<div><\/div>/g)).toHaveLength(26);
        expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(
          2,
        );
      }
      const box = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/.exec(
        pdf.toString("latin1"),
      );
      expect(box).not.toBeNull();
      expect(Math.abs(Number(box![1]) - (width * 72) / 25.4)).toBeLessThan(1);
      expect(Math.abs(Number(box![2]) - (height * 72) / 25.4)).toBeLessThan(1);
      await writeFile(
        `test-results/document-${grid ? "grid-" : ""}${width}x${height}.pdf`,
        pdf,
      );
    }
    const security = await page.evaluate(async () => {
      const created = await window.pos.createUser({
        username: "biller",
        password: "test-biller-password!",
        role: "biller",
      });
      if (!created.ok) throw new Error("Biller creation failed");
      await window.pos.logout({});
      await window.pos.login({
        businessCode: "DEMO-A",
        username: "biller",
        password: "test-biller-password!",
      });
      return {
        alignment: await window.pos.saveAlignment({
          kind: "receipt",
          printer: "",
          alignment: { x: 0, y: 0, scale: 100 },
        }),
        admin: await window.pos.dashboard({}),
        variants: await window.pos.search({ query: "" }),
        invoices: await window.pos.invoices({}),
      };
    });
    expect(security.alignment.ok).toBe(false);
    expect(security.admin.ok).toBe(false);
    if (security.variants.ok)
      expect(security.variants.data[0]).not.toHaveProperty("cost_paise");
    if (security.invoices.ok) expect(security.invoices.data).toHaveLength(0);
    await page.screenshot({
      path: "test-results/desktop-sales.png",
      fullPage: true,
    });
  } finally {
    const process = app.process();
    const exited = new Promise<void>((resolve) => {
      if (process.exitCode !== null) resolve();
      else process.once("exit", () => resolve());
    });
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
    await exited;
    await rm(directory, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
  }
});
