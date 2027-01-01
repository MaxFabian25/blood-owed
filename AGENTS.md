# blood-owed

The [README](README.md) says what the two packages give and where they stop. Blood is younger than any model's training data, so read `share/skill/SKILL.md` in the folder of the pinned compiler under `~/.cache/blood-toolchain` before you change a `.blood` file. Before you write TypeScript, read `node_modules/effect/AGENTS.md`.

Verify changes with `bun run verify`. The first run downloads the pinned compiler and Zig, 190 MB.

## Boundaries

| Place                | What belongs there                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `owed/owed.blood`    | The item, the decisions as pure functions, and the loop. It depends on no database                                        |
| `owed/columns.blood` | The state as columns, for every table that uses the ready-made names                                                      |
| `owed/in_time.blood` | The limit on each act and each notice                                                                                     |
| `owed/kit.blood`     | What other projects need in their tests: the ways to die, and `shelf_faults`                                              |
| `owed/sql/`          | The ready-made table. `table.blood` has SQLite and what both share, and `postgres.blood` what Postgres needs beyond that  |
| `examples/`          | A chat assistant, and a WhatsApp bridge's outbox over two SQLite libraries                                                |
| `examples/program/`  | The program that `tests/` kills and races as real processes. Blood takes a package that another one uses for a library    |
| `start/`             | A project of its own, outside the workspace. A test builds it with both packages fetched from a Git repository            |
| `tests/`             | All tests. The `.ts` files start real processes and a Postgres of their own                                               |
| `scripts/blood.ts`   | The pinned compiler. A program moves the line `const BLOOD = "…";` and the checksums to a new release, so keep their form |

## Rules

- **Save the claim before the act, and never read an unclear outcome as "it didn't happen".** Everything else follows from these two.
- **A save survives a power cut, and no transaction of the caller can take it back.** A new table needs a test for both.
- **`owed` asks for the clock and for tasks, and for nothing else.** Each program that fetches it has to grant what `caps` names. The test `tests/outside.test.ts` sees a grant that is missing. The tests in the workspace don't.
- **The functions under `owed.internal` are public for the model test only.** No program calls them.
- **A change of the rules changes `tests/model_tests.blood` too.** The model is written without the functions of the code, so that it can disagree with them.
- **Each new promise in `owed/` needs a test.** Break the promise once by hand, in a copy of the project, and see that the test fails.

- **A release changes three things together:** `version` in both manifests under `owed/`, the tag in `README.md` and `start/package.blood`, and the tag `vX.Y.Z` in Git after the merge. `tests/outside.test.ts` compares the first two.
- **Everybody can read this repository.** Name no private project, person or computer in code, commits, issues or pull requests.
- **CI runs on GitHub's own machines only.** Never give it a runner of one's own or a secret, because a stranger's pull request runs code there.

## What the compiler doesn't tell you

- **It can give a wrong answer without a word.** In `f(p, g(mut p))`, `f` can receive `p` after `g` changed it. Copy `p` with `.clone()` before the call.
- **`check` can pass where `build` refuses,** for example a function with `needs` that returns a borrowed value. Build before you call a change done.
- **`test_caps` count inside a `test` block only.** A helper function in a test file needs the access in `caps`. That is why the tests are a package of their own.
- **A step in a layer has to be one call,** such as `let db = connect(path)?`.
- **Integer overflow traps in release builds too.** Check a bound before the sum.
- **Two builds at once need separate stores.** Set `BLOOD_DB` to a folder of its own for each.

## Design principles

[PRINCIPLES.md](PRINCIPLES.md) says what this project builds and what it gives up for that. Read it before you choose between two ways or propose new work.
