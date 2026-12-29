import { readFileSync, appendFileSync } from "node:fs";
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
const {
  GITHUB_EVENT_NAME,
  GITHUB_REF_NAME,
  GITHUB_REF_TYPE,
  INPUT_VERSION,
  GITHUB_OUTPUT,
} = process.env;
const manual = GITHUB_EVENT_NAME === "workflow_dispatch";
const fromMain =
  process.env.FROM_MAIN === "true" &&
  GITHUB_REF_TYPE === "branch" &&
  GITHUB_REF_NAME === "main" &&
  !INPUT_VERSION;
const tag = fromMain
  ? "v" + pkg.version
  : manual
    ? INPUT_VERSION
    : GITHUB_REF_NAME;
if (
  !/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag) ||
  tag !== "v" + pkg.version ||
  lock.version !== pkg.version ||
  lock.packages[""].version !== pkg.version
)
  throw Error("Use vX.Y.Z matching package.json and package-lock.json");
if (GITHUB_REF_TYPE === "tag" && GITHUB_REF_NAME !== tag)
  throw Error("Selected tag differs from requested version");
if (
  GITHUB_REF_TYPE !== "tag" &&
  !fromMain &&
  (!manual || GITHUB_REF_NAME !== "main")
)
  throw Error("Dispatch from main or the matching release tag");
if (GITHUB_OUTPUT)
  appendFileSync(
    GITHUB_OUTPUT,
    "tag=" + tag + "\nversion=" + pkg.version + "\n",
  );
console.log("Validated " + tag);
