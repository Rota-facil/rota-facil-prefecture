import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { convert } from "ast-v8-to-istanbul";
import { parseAst } from "vite";

const output = resolve("coverage/e2e");
const build = resolve(".next/e2e");
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const baseline = readJson(join(output, "vitest/coverage-final.json"));
const sources = new Map(
  Object.keys(baseline).map((path) => [path, readFileSync(path, "utf8")]),
);
const chunks = new Map();

function loadChunk(path) {
  if (chunks.has(path)) return chunks.get(path);
  const code = readFileSync(path, "utf8");
  const map = readJson(`${path}.map`);
  let matches = 0;
  delete map.sourceRoot;
  map.sources = map.sources.map((name, index) => {
    const source = name.match(/^webpack:\/\/[^/]+\/\.\/(src\/.*\.[tj]sx?)$/);
    const original = source && resolve(source[1]);
    if (original && sources.has(original)) {
      assert.equal(map.sourcesContent[index], sources.get(original), original);
      matches++;
      return pathToFileURL(original).href;
    }
    // Give webpack virtual modules a stable URL that the converter can resolve.
    return pathToFileURL(join(build, "external", String(index))).href;
  });
  const chunk = matches ? { code, sourceMap: map, ast: parseAst(code) } : null;
  chunks.set(path, chunk);
  return chunk;
}

function lineHits(file) {
  const hits = new Map();
  for (const [id, { start }] of Object.entries(file.statementMap)) {
    const line = start.line;
    hits.set(line, Math.max(hits.get(line) ?? 0, file.s[id]));
  }
  return hits;
}

const metrics = {
  statements: ["statementMap", "s", (location) => [location]],
  branches: [
    "branchMap",
    "b",
    ({ type, loc, locations }) => [type, loc, locations],
  ],
  functions: ["fnMap", "f", ({ decl, loc }) => [decl, loc]],
};

function metricItems(file, metric) {
  const [map, counts, key] = metrics[metric];
  return Object.entries(file[map]).flatMap(([id, location]) => {
    const identity = JSON.stringify(key(location));
    const hits = [file[counts][id]].flat();
    return hits.map((count, index) => [`${identity}:${index}`, count]);
  });
}

async function collect(entries) {
  const files = new Map();
  let mappedScripts = 0;
  for (const { path, coverage, text } of entries) {
    if (!existsSync(`${path}.map`)) continue;
    const chunk = loadChunk(path);
    if (!chunk) continue;
    if (text !== undefined) assert.equal(text, chunk.code, path);
    const remapped = await convert({
      ...chunk,
      coverage: { ...coverage, url: pathToFileURL(path).href },
    });
    mappedScripts++;
    for (const [source, file] of Object.entries(remapped)) {
      if (!sources.has(source)) continue;
      const items = files.get(source) ?? { lines: new Map() };
      const originalLines = sources.get(source).split("\n");
      // Webpack can map synthetic exports back to a closing delimiter.
      // Keep these in the Vitest denominator, but do not add hits from them.
      const mappedLines = [...lineHits(file)].filter(([line]) => {
        const text = originalLines[line - 1]?.trim();
        return text && !/^[{}()[\];,]+$|^\/\//.test(text);
      });
      for (const [metric, pairs] of [
        ["lines", mappedLines],
        ...Object.keys(metrics).map((metric) => [
          metric,
          metricItems(file, metric),
        ]),
      ]) {
        const hits = items[metric] ?? new Map();
        for (const [key, count] of pairs) {
          hits.set(key, Math.max(hits.get(key) ?? 0, count));
        }
        items[metric] = hits;
      }
      files.set(source, items);
    }
  }
  return { files, mappedScripts };
}

function artifacts(dir, pattern) {
  return readdirSync(dir, { recursive: true })
    .filter((file) => pattern.test(file))
    .map((file) => readJson(join(dir, file)));
}

const browserEntries = artifacts(
  join(output, "playwright"),
  /chromium-v8.*\.json$/,
)
  .flat()
  .filter(({ url }) => url.startsWith("http://127.0.0.1:3101/_next/static/"))
  .map((entry) => ({
    path: join(
      build,
      decodeURIComponent(new URL(entry.url).pathname).slice("/_next/".length),
    ),
    text: entry.source,
    coverage: entry,
  }));
assert(browserEntries.length, "Chromium did not produce coverage");

const v8Server = artifacts(join(output, "server"), /^coverage-.*\.json$/);
assert(v8Server.length, "Next.js did not flush Node V8 coverage");
const serverEntries = v8Server
  .flatMap(({ result }) => result)
  .filter(({ url }) => url.startsWith("file:"))
  .map((entry) => ({ path: fileURLToPath(entry.url), coverage: entry }))
  .filter(({ path }) => path.startsWith(join(build, "server") + sep));

const browser = await collect(browserEntries);
const server = await collect(serverEntries);
assert(browser.files.has(resolve("src/components/organims/routes/Routes.tsx")));
assert(browser.files.has(resolve("src/components/molecules/DataTable.tsx")));

const lines = { total: 0, vitest: 0, chromium: 0, nextServer: 0, combined: 0 };
const files = {};
for (const [path, file] of Object.entries(baseline)) {
  const name = relative(process.cwd(), path);
  const client = browser.files.get(path)?.lines;
  const runtime = server.files.get(path)?.lines;
  const gained = [];
  const gainedByChromium = [];
  const gainedByNextServer = [];
  const uncovered = [];
  for (const [line, count] of lineHits(file)) {
    const byBrowser = (client?.get(line) ?? 0) > 0;
    const byServer = (runtime?.get(line) ?? 0) > 0;
    const covered = count > 0 || byBrowser || byServer;
    lines.total++;
    lines.vitest += Number(count > 0);
    lines.chromium += Number(byBrowser);
    lines.nextServer += Number(byServer);
    lines.combined += Number(covered);
    if (covered && count === 0) {
      gained.push(line);
      if (byBrowser) gainedByChromium.push(line);
      if (byServer) gainedByNextServer.push(line);
    }
    if (!covered) uncovered.push(line);
  }
  files[name] = { gained, gainedByChromium, gainedByNextServer, uncovered };
}

function describeItems(snapshot, metric) {
  let covered = 0;
  let total = 0;
  let sharedFiles = 0;
  let identicalMaps = 0;
  for (const [path, file] of snapshot.files) {
    const observed = file[metric];
    const original = new Map(metricItems(baseline[path], metric));
    total += observed.size;
    covered += [...observed.values()].filter((hits) => hits > 0).length;
    sharedFiles++;
    if (
      observed.size === original.size &&
      [...observed.keys()].every((key) => original.has(key))
    ) {
      identicalMaps++;
    }
  }
  return { covered, total, sharedFiles, identicalMaps };
}

const separateMetrics = Object.fromEntries(
  Object.keys(metrics).map((metric) => {
    const counts = Object.values(baseline).flatMap((file) =>
      Object.values(file[metrics[metric][1]]).flat(),
    );
    return [
      metric,
      {
        vitest: {
          covered: counts.filter((hits) => hits > 0).length,
          total: counts.length,
        },
        chromium: describeItems(browser, metric),
        nextServer: describeItems(server, metric),
      },
    ];
  }),
);

const report = {
  fileCount: sources.size,
  lines,
  target: {
    minimumPercent: 95,
    missingCoveredLines: Math.max(
      0,
      Math.ceil(lines.total * 0.95) - lines.combined,
    ),
  },
  separateMetrics,
  mappedScripts: {
    chromium: browser.mappedScripts,
    nextServer: server.mappedScripts,
  },
  serverProcessDumps: v8Server.length,
  serverExecutedFiles: [...server.files]
    .filter(([, file]) => [...file.lines.values()].some((hits) => hits > 0))
    .map(([path]) => relative(process.cwd(), path)),
  files,
};
writeFileSync(
  join(output, "consolidated.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify({ ...report, files: undefined }, null, 2));
