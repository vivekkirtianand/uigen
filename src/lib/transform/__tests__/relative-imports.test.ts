import { beforeEach, expect, test, vi } from "vitest";
import { createImportMap } from "../jsx-transformer";

let sources: Record<string, string>;

beforeEach(() => {
  sources = {};
  let id = 0;
  // jsdom's Blob has no text(), so record sources as the Blobs are created
  vi.stubGlobal(
    "Blob",
    class {
      constructor(public parts: string[]) {}
    }
  );
  URL.createObjectURL = vi.fn((blob: any) => {
    const url = `blob:test/${id++}`;
    sources[url] = blob.parts.join("");
    return url;
  });
});

function build(files: Record<string, string>) {
  const { importMap, errors } = createImportMap(new Map(Object.entries(files)));
  expect(errors).toEqual([]);
  return JSON.parse(importMap).imports as Record<string, string>;
}

const card = "export default function Card() { return <div>card</div>; }";

test("resolves relative imports to the imported file", () => {
  const imports = build({
    "/App.jsx": `import Card from './components/Card';\nexport default () => <Card />;`,
    "/components/Card.jsx": card,
  });

  expect(sources[imports["/App.jsx"]]).toContain('"@/components/Card"');
  expect(sources[imports["@/components/Card"]]).toContain("card");
});

test("resolves parent directories, extensions and re-exports", () => {
  const imports = build({
    "/pages/Home.jsx": `import Card from '../components/Card.jsx';\nexport { default as C } from '../components/Card';\nexport default () => <Card />;`,
    "/components/Card.jsx": card,
  });
  const home = sources[imports["/pages/Home.jsx"]];

  expect(home).toContain('"@/components/Card.jsx"');
  expect(home).toContain('"@/components/Card"');
  expect(home).not.toContain("../");
});

test("creates a placeholder for a missing relative import", () => {
  const imports = build({
    "/App.jsx": `import Nav from './Nav';\nexport default () => <Nav />;`,
  });

  expect(sources[imports["@/Nav"]]).toContain("const Nav");
});
