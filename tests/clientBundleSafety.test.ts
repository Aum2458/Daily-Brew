import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const SRC_DIR = path.resolve(process.cwd(), "src");

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Extracts all non-type static ES import specifiers (ignores `import type ...`).
 */
function extractRuntimeImportSpecifiers(source: string): string[] {
  const specifiers: string[] = [];
  const importRegex = /^\s*import\s+(?!type\b)[\s\S]*?\bfrom\s+["']([^"']+)["']/gm;
  let match: RegExpExecArray | null;
  while ((match = importRegex.exec(source)) !== null) {
    specifiers.push(match[1]);
  }
  const sideEffectImportRegex = /^\s*import\s+["']([^"']+)["']/gm;
  while ((match = sideEffectImportRegex.exec(source)) !== null) {
    specifiers.push(match[1]);
  }
  return specifiers;
}

const FORBIDDEN_RUNTIME_IMPORT_PATTERNS: { pattern: RegExp; reason: string }[] = [
  { pattern: /^node:/, reason: "Node built-in module cannot run in browser" },
  { pattern: /^(fs|path|os|crypto|sqlite|child_process)$/, reason: "Node core module cannot run in browser" },
  { pattern: /@google\/genai/, reason: "Gemini SDK must stay server-side only" },
  { pattern: /(^|\/)products\/loader(\.ts)?$/, reason: "products/loader.ts uses node:fs/node:path; import products/offerUtils.ts in client code" },
  { pattern: /(^|\/)orders\/(orderStore|csvParser|csvValidator|generateData)(\.ts)?$/, reason: "Order store & CSV loaders are Node-only" },
  { pattern: /(^|\/)ai\//, reason: "Part B AI runtime modules are server-only" },
  { pattern: /(^|\/)server\//, reason: "Express server modules are server-only" },
];

test("Client /src bundle has zero runtime imports of node:* or server-only modules", () => {
  const files = collectSourceFiles(SRC_DIR);
  assert.ok(files.length > 0, "Expected client TypeScript files under src/");

  const violations: string[] = [];
  for (const file of files) {
    const rel = path.relative(process.cwd(), file);
    const content = fs.readFileSync(file, "utf-8");
    const imports = extractRuntimeImportSpecifiers(content);

    for (const spec of imports) {
      for (const rule of FORBIDDEN_RUNTIME_IMPORT_PATTERNS) {
        if (rule.pattern.test(spec)) {
          violations.push(`${rel} imports "${spec}" (${rule.reason})`);
        }
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Browser bundle safety violations detected:\n${violations.join("\n")}`
  );
});

test("Client /src code never references GEMINI_API_KEY, raw HTML injection, or blocked iframe dialogs", () => {
  const files = collectSourceFiles(SRC_DIR);
  const violations: string[] = [];

  for (const file of files) {
    const rel = path.relative(process.cwd(), file);
    const content = fs.readFileSync(file, "utf-8");

    if (/GEMINI_API_KEY/.test(content)) {
      violations.push(`${rel} references GEMINI_API_KEY`);
    }
    if (/dangerouslySetInnerHTML|\.innerHTML\s*=/.test(content)) {
      violations.push(`${rel} uses raw HTML injection`);
    }
    if (/\bwindow\.(alert|open)\s*\(/.test(content)) {
      violations.push(`${rel} calls window.alert or window.open`);
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Client security/runtime violations detected:\n${violations.join("\n")}`
  );
});
