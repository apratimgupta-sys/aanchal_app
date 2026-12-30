import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Every component and page, so a file added later is covered without editing this list.
function clientSources(dir = "src/client"): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? clientSources(`${dir}/${e.name}`) : /\.tsx$/.test(e.name) ? [`${dir}/${e.name}`] : [],
  );
}

describe("the styling rules every screen keeps", () => {
  it("carries the Hindi line-height lift on <body>, for text that sets no leading of its own", () => {
    const html = readFileSync("index.html", "utf8");
    const body = html.match(/<body[^>]*class="([^"]*)"/)?.[1] ?? "";
    expect(body).toContain("leading-body");
    expect(body).toMatch(/\[html\[lang=hi\]_&\]:leading-\[1\.[6-9]\d?\]/);
  });

  // The element-level `html[lang="hi"] button, label, span ...` rule in styles.css
  // beats a utility on specificity, so it was silently supplying Hindi leading for
  // every component. Pin that each explicit leading has its own Hindi counterpart,
  // so deleting that rule changes nothing.
  it("gives every explicit leading-* in the component layer a Hindi counterpart", () => {
    const files = clientSources();
    const bare = /(?<![:\w-])leading-[\w.[\]-]+/g;
    const offenders: string[] = [];
    for (const f of files)
      readFileSync(f, "utf8").split("\n").forEach((line, i) => {
        if (/^\s*\/\//.test(line)) return;
        if (line.match(bare) && !/\[html\[lang=hi\]_&\]:leading-\[/.test(line)) offenders.push(`${f}:${i + 1}`);
      });
    expect(offenders).toEqual([]);
  });

  // text-xs / text-sm / ... each carry a fixed line-height of their own (xs is 16px,
  // a 1.33 ratio at 12px) that only a leading-* alongside them overrides. Found by
  // measuring: the shell's 12px Hindi spans fell from 1.65 to 1.33 once the legacy rule
  // stopped covering them.
  it("never lets a named text size fix the line height without a leading-* beside it", () => {
    const files = clientSources();
    const sized = /(?<![:\w-])text-(xs|sm|base|lg|xl|[2-9]xl)(?![\w-])/;
    const offenders: string[] = [];
    for (const f of files)
      readFileSync(f, "utf8").split("\n").forEach((line, i) => {
        if (/^\s*\/\//.test(line)) return;
        if (sized.test(line) && !/leading/i.test(line)) offenders.push(`${f}:${i + 1}`);
      });
    expect(offenders).toEqual([]);
  });

  it("keeps Hindi at or above the 1.65 the legacy rule gave body and help text, and headings between their Latin value and body", () => {
    const ui = readFileSync("src/client/ui.tsx", "utf8");
    const hi = (name: string) => Number(ui.match(new RegExp(`${name} = "[^"]*leading-\\[([\\d.]+)\\]`))?.[1]);
    expect(hi("leadingBody")).toBeGreaterThanOrEqual(1.65);
    expect(hi("leadingHelp")).toBeGreaterThanOrEqual(1.65);
    expect(hi("leadingHeading")).toBeGreaterThan(1.4);
    expect(hi("leadingHeading")).toBeLessThan(hi("leadingBody"));
  });

  it("holds no CSS rule at all: index.css is only the font import, the token file and the Tailwind directives", () => {
    // Replaces the old assertions about styles.css's body/font/shell rules: that file
    // is deleted, and the stronger statement is that no rule exists to carry them.
    const css = readFileSync("src/client/index.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/url\([^)]*\)/g, "url(font-url)");
    expect(css).not.toMatch(/[{}]/);
    const statements = css.split(";").map((x) => x.trim()).filter(Boolean);
    expect(statements.every((x) => /^@(import|tailwind)\b/.test(x))).toBe(true);
    expect(statements.filter((x) => x.startsWith("@tailwind"))).toEqual(["@tailwind base", "@tailwind components", "@tailwind utilities"]);
    const imports = statements.filter((x) => x.startsWith("@import"));
    expect(imports).toHaveLength(2);
    expect(readFileSync("src/client/index.css", "utf8")).toMatch(/@import url\(['"]https:\/\/fonts\.googleapis\.com/);
    expect(imports[1]).toMatch(/theme\.css/);
    expect(readFileSync("src/client/main.tsx", "utf8")).toMatch(/import "\.\/index\.css"/);
  });
});
