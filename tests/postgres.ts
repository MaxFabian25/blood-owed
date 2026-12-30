/** Starts a Postgres of the tests' own on this computer, in a temporary folder. */
import * as fs from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { Schema } from "effect";

const Links = Schema.fromJsonString(
  Schema.Array(Schema.Struct({ source: Schema.String, target: Schema.String })),
);

/** npm can't hold links, so the package lists them. Its own install script would make them, and Bun runs none. */
function binaries(): string {
  const root = path.resolve(
    import.meta.dirname,
    `../node_modules/@embedded-postgres/${process.platform}-${process.arch}`,
  );
  const list = path.join(root, "native/pg-symlinks.json");
  if (fs.existsSync(list))
    for (const link of Schema.decodeSync(Links, { onExcessProperty: "error" })(
      fs.readFileSync(list, "utf8"),
    )) {
      const target = path.join(root, link.target);
      if (!fs.existsSync(target))
        fs.symlinkSync(
          path.relative(path.dirname(target), path.join(root, link.source)),
          target,
        );
    }
  return path.join(root, "native/bin");
}

async function freePort(): Promise<number> {
  const { promise, resolve } = Promise.withResolvers<number>();
  const server = createServer();
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    const port =
      typeof address === "object" && address !== null ? address.port : 0;
    server.close(() => {
      resolve(port);
    });
  });
  return await promise;
}

async function run(command: ReadonlyArray<string>) {
  // Postgres keeps an inherited output open, so nothing may wait for its end.
  const ran = Bun.spawn([...command], { stdout: "ignore", stderr: "inherit" });
  const code = await ran.exited;
  if (code !== 0)
    throw new Error(`${path.basename(command[0] ?? "")} ended with ${code}`);
}

export async function startPostgres() {
  const bin = binaries();
  const home = fs.mkdtempSync(path.join(tmpdir(), "owed-pg-"));
  const data = path.join(home, "data");
  const port = await freePort();
  await run([
    path.join(bin, "initdb"),
    "-D",
    data,
    "-U",
    "postgres",
    "-A",
    "trust",
    "--no-sync",
    "-E",
    "UTF8",
    "--locale=C",
  ]);
  const start = () =>
    run([
      path.join(bin, "pg_ctl"),
      "start",
      "-w",
      "-D",
      data,
      "-l",
      path.join(home, "log"),
      "-o",
      // The slow writer leaves a commit that didn't wait for the disk unsaved for ten seconds.
      `-p ${port} -c listen_addresses=127.0.0.1 -c unix_socket_directories= -c wal_writer_delay=10s -c max_connections=200`,
    ]);
  const stop = (mode: "fast" | "immediate") =>
    run([path.join(bin, "pg_ctl"), "stop", "-w", "-D", data, "-m", mode]);
  await start();
  return {
    port,
    /** Ends every process of the server at once and starts it again, as after a crash. */
    crash: async () => {
      await stop("immediate");
      await start();
    },
    close: async () => {
      await stop("fast");
      fs.rmSync(home, { recursive: true, force: true });
    },
  };
}
