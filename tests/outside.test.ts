/**
 * Builds the project in `start/` as one of its own that fetches both packages from a Git repository, and runs it.
 *
 * The tests in the workspace can't see what is wrong with a manifest: only a fetched package is held to its own `caps`.
 */
import { afterAll, expect, setDefaultTimeout, test } from "bun:test";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { Effect } from "effect";
import { compiler } from "../scripts/blood.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const PUBLISHED = "https://github.com/MaxFabian25/blood-owed.git";
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), "utf8");
const VERSION = /version: "([^"]+)"/u.exec(read("owed/package.blood"))?.[1];
const TAG = `tag: "v${String(VERSION)}"`;

// On a shared computer under full load the release build alone took four minutes.
setDefaultTimeout(1_200_000);

const dir = fs.mkdtempSync(path.join(tmpdir(), "owed-outside-"));
afterAll(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

const library = path.join(dir, "library");
const project = path.join(dir, "project");

async function run(
  command: ReadonlyArray<string>,
  cwd: string,
  env: Readonly<Record<string, string>> = {},
): Promise<string> {
  const ran = Bun.spawn([...command], {
    cwd,
    env: { ...process.env, ...env },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, err, code] = await Promise.all([
    new Response(ran.stdout).text(),
    new Response(ran.stderr).text(),
    ran.exited,
  ]);
  expect({ code, said: code === 0 ? "" : out + err }).toEqual({
    code: 0,
    said: "",
  });
  return out;
}

/** The packages as they are now, committed to a repository of their own. */
async function publish(): Promise<string> {
  for (const part of [
    "owed",
    "examples",
    "tests",
    "workspace.blood",
    "package.lock",
  ])
    fs.cpSync(path.join(ROOT, part), path.join(library, part), {
      recursive: true,
    });
  const git = (...args: ReadonlyArray<string>) =>
    run(
      ["git", "-c", "user.name=test", "-c", "user.email=test@invalid", ...args],
      library,
    );
  await git("init", "--quiet");
  await git("add", "--all");
  await git("commit", "--quiet", "--no-gpg-sign", "--message", "test");
  return (await git("rev-parse", "HEAD")).trim();
}

test("the README names the same version and the same lines as the project in `start/`", () => {
  const readme = read("README.md");
  expect(read("owed/sql/package.blood")).toContain(
    `version: "${String(VERSION)}"`,
  );
  expect(readme).toContain(`--branch v${String(VERSION)} `);
  const lines =
    read("start/package.blood").match(/(?:Dep|Grant) \{.*\}/gu) ?? [];
  expect(lines).toHaveLength(5);
  for (const line of lines) expect(readme).toContain(line);
});

test("the README's lines for Postgres are those of the program that `tests/` runs", () => {
  const readme = read("README.md");
  const used = `${read("examples/program/package.blood")}\n${read("workspace.blood")}`;
  const lines =
    used.match(
      /Dep \{ name: "(?:sql\.pg|pg|crypto|tls)".*\}|Grant \{ via: \["pg".*\}/gu,
    ) ?? [];
  expect(lines).toHaveLength(5);
  for (const line of lines) expect(readme).toContain(line);
});

test("a project of its own builds with both packages, and greets each name once", async () => {
  const commit = await publish();
  fs.cpSync(path.join(ROOT, "start"), project, { recursive: true });
  const manifest = path.join(project, "package.blood");
  const text = fs.readFileSync(manifest, "utf8");
  expect(text.split(PUBLISHED)).toHaveLength(3);
  expect(text.split(TAG)).toHaveLength(3);
  fs.writeFileSync(
    manifest,
    text
      .replaceAll(PUBLISHED, `file://${library}`)
      .replaceAll(TAG, `rev: "${commit}"`),
  );
  const { file, env } = await Effect.runPromise(compiler);
  const store = path.join(dir, "store");
  fs.mkdirSync(store);
  const blood = (...args: ReadonlyArray<string>) =>
    run([file, ...args], project, {
      ...env,
      BLOOD_DB: store,
      BLOOD_PKG_ALLOW_LOCAL: "1",
    });
  await blood("pkg", "lock");
  await blood("check");
  await blood("build", "start.main", "-o", "greeter");
  const greeter = (name: string) =>
    run([path.join(project, "greeter"), "greetings.db", name], project);
  expect(await greeter("Anna")).toBe("greet: hello Anna\ncount: hello Anna\n");
  expect(await greeter("Anna")).toBe("");
  expect(await greeter("Bo")).toBe("greet: hello Bo\ncount: hello Bo\n");
});
