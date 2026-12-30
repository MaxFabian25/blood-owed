/** Builds the program that `tests/` runs into `dist/`. */
import * as fs from "node:fs";
import * as path from "node:path";
import { Effect } from "effect";
import { main, toolchain } from "./blood.ts";

const DIST = path.resolve(import.meta.dirname, "../dist");

await main(
  toolchain.pipe(
    Effect.flatMap((blood) => {
      fs.mkdirSync(DIST, { recursive: true });
      const draft = path.join(DIST, `examples.${String(process.pid)}`);
      return blood(["build", "main.main", "-o", draft]).pipe(
        Effect.andThen(
          Effect.sync(() => {
            fs.renameSync(draft, path.join(DIST, "examples"));
          }),
        ),
      );
    }),
  ),
);
