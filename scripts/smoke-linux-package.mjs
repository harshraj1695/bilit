import { _electron as electron } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
if (process.platform !== "linux")
  throw new Error("This isolated package smoke is Linux-only");
const directory = await mkdtemp(join(tmpdir(), "lalita-packaged-"));
const instance = await electron.launch({
  executablePath: resolve("release/linux-unpacked/lalita-pos"),
  env: { ...process.env, XDG_CONFIG_HOME: directory },
});
try {
  const page = await instance.firstWindow();
  await page
    .getByRole("heading", { name: "Set up your first shop" })
    .waitFor({ timeout: 20000 });
  const host = await instance.evaluate(({ app }) => ({
    packaged: app.isPackaged,
    path: app.getPath("userData"),
  }));
  if (!host.packaged || !host.path.startsWith(directory))
    throw new Error("Packaged isolation check failed");
  console.log(
    "Packaged Linux application launched with isolated first-run database.",
  );
} finally {
  await instance.evaluate(({ app }) => app.exit(0)).catch(() => {});
  await rm(directory, { recursive: true, force: true });
}
