import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { REPO_ROOT } from "./helpers.mjs";

// Facts a vendor controls go stale, so the shared docs hold only practices that
// last. Vendor knowledge comes from the vendor's own skill or docs at task time.
/** @type {Array<[RegExp, string]>} */
const STALE = [
  [/\b20[12]\d\b/, "a year"],
  [/\bas of\b/i, "an as-of date"],
  [/\(new\)/i, "a (New) label"],
  [/\blast (updated|verified)\b/i, "a last-updated date"],
  [
    /\b(Next\.js|React|Node(\.js)?|Vercel|Supabase|Postgres(QL)?|PostgREST|Safari|iOS|iPadOS|Tailwind|TypeScript|shadcn|Radix|Base UI|Zod|Gemini|Chrome)\s+v?\d+(\.\d+)?/i,
    "a vendor version",
  ],
];

// Vendors whose knowledge must come from the vendor, never from these docs.
// Checked everywhere, code samples included.
const VENDORS =
  /\b(Next\.js|Supabase|Vercel|shadcn|Tailwind|Safari|iOS|iPadOS|Android|Gemini|Radix|Zod|Framer|Lordicon|Lottie|Figma|Postgres|PostgreSQL|React|Apple|WWDC|Material Design|Playwright)\b/;

const DOC_DIRS = ["standards"].map((dir) => join(REPO_ROOT, dir));
const docFiles = () => DOC_DIRS.flatMap(markdownFiles);

function markdownFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });
}

/** Prose lines with their line numbers; code blocks and inline code are skipped. */
function proseLines(text) {
  let inCode = false;
  return text.split("\n").flatMap((line, i) => {
    if (line.trimStart().startsWith("```")) inCode = !inCode;
    if (inCode || line.trimStart().startsWith("```")) return [];
    return [{ number: i + 1, text: line.replace(/`[^`]*`/g, "").replace(/\]\([^)]*\)/g, "]") }];
  });
}

test("the shared docs hardcode no facts a vendor will change", () => {
  const hits = docFiles().flatMap((file) =>
    proseLines(readFileSync(file, "utf8")).flatMap(({ number, text }) =>
      STALE.filter(([pattern]) => pattern.test(text)).map(
        ([, what]) =>
          `${file.slice(REPO_ROOT.length)}:${number} ${what}: ${text.trim().slice(0, 90)}`,
      ),
    ),
  );

  assert.deepEqual(hits, [], `\n${hits.join("\n")}`);
});

// Placeholder hosts used in example snippets. Any other link goes stale.
const PLACEHOLDER_HOST =
  /^https?:\/\/([\w-]+\.)?(example\.com|localhost|yoursite\.com|link\.com|library\.com|project\.com|sponsor\.com)\b|^https?:\/\/github\.com\/(user|sponsors\/user)(\/|$)/;

test("the shared docs link to no outside page", () => {
  const files = [
    ...docFiles(),
    ...markdownFiles(join(REPO_ROOT, "docs")),
    ...["README.md", "CONTRIBUTING.md"].map((file) => join(REPO_ROOT, file)),
  ];
  const hits = files.flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, i) =>
        (line.match(/https?:\/\/[^\s)>"'`]+/g) ?? [])
          .filter((url) => !PLACEHOLDER_HOST.test(url))
          .map((url) => `${file.slice(REPO_ROOT.length)}:${i + 1}: ${url}`),
      ),
  );

  assert.deepEqual(hits, [], `\n${hits.join("\n")}`);
});

test("the shared docs name no vendor, in prose or code", () => {
  const hits = docFiles().flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, i) =>
        VENDORS.test(line)
          ? [`${file.slice(REPO_ROOT.length)}:${i + 1}: ${line.trim().slice(0, 90)}`]
          : [],
      ),
  );

  assert.deepEqual(hits, [], `\n${hits.join("\n")}`);
});
