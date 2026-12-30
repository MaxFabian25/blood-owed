/** Kills and races the example programs as real processes, over each kind of table. `bun run build` makes them. */
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { startPostgres } from "./postgres.ts";

const PROGRAM = path.resolve(import.meta.dirname, "../dist/examples");

// A shared computer can be ten times slower than an idle one.
setDefaultTimeout(300_000);

let dir = "";
let postgres: Awaited<ReturnType<typeof startPostgres>>;
beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(tmpdir(), "owed-"));
  postgres = await startPostgres();
});
afterAll(async () => {
  await postgres.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const at = (schema: string) => `postgres:${postgres.port}/${schema}`;

/** What the program printed. It ends with 1 and names each fault when it finds one. */
async function run(...args: ReadonlyArray<string>): Promise<string> {
  const ran = Bun.spawn([PROGRAM, ...args], { stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([
    new Response(ran.stdout).text(),
    new Response(ran.stderr).text(),
    ran.exited,
  ]);
  expect({ code, err }).toEqual({ code: 0, err: "" });
  return out;
}

describe.concurrent("a program killed at every step", () => {
  for (const program of [
    "hello",
    "lost",
    "daemon",
    "system-hello",
    "system-lost",
  ])
    test(`${program}, on a file`, async () => {
      expect(await run("sweep", program, dir, dir)).toContain("0 faults");
    });
  test("daemon, on Postgres", async () => {
    const world = fs.mkdtempSync(path.join(dir, "pg-"));
    expect(await run("sweep", "daemon", at("sweep"), world)).toContain(
      "0 faults",
    );
  });
});

describe.concurrent("two processes on one table do everything once", () => {
  for (const kind of ["sqlite", "system"])
    test(kind, async () => {
      expect(
        await run("race", kind, path.join(dir, `race-${kind}.db`), dir),
      ).toContain("once each");
    });
  test("postgres", async () => {
    expect(await run("race", "postgres", at("race"), dir)).toContain(
      "once each",
    );
  });
});

test("the table in Postgres keeps the promises of a shelf", async () => {
  expect(
    await run("postgres", at("shelf"), path.join(dir, "shelf.txt")),
  ).toContain("keeps its promises");
});

test("the table over the computer's own SQLite keeps them too", async () => {
  expect(await run("system", path.join(dir, "shelf.db"))).toContain(
    "keeps its promises",
  );
});

// It takes the server down, so it comes after the others.
test("a claim outlives a crash of Postgres, also over a connection that doesn't wait for the disk", async () => {
  await run("claim", at("crash"));
  await postgres.crash();
  await run("holds", at("crash"));
});
