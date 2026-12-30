# blood-owed

A long-running [Blood](https://github.com/anomalyco/blood) program remembers the work that it still owes, also when it dies in the middle of it. When nobody can know whether a message went out, it asks a person and doesn't send it twice.

It keeps one row for each piece of unfinished work. It saves "I begin now", acts, and saves what came of it. After a restart it reads the rows and goes on.

| Package    | What it gives                                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- |
| `owed`     | The item and its five states, the loop `owed.work`, a limit on each act, and helpers for tests. It depends on no database |
| `owed.sql` | A ready-made table for `owed`, in SQLite or in Postgres                                                                   |

> [!WARNING]
> **Blood is pre-alpha, and so is this.** Version 0.1.0 needs Blood 0.0.28. Each release of Blood can change the language, and then these packages need a new version too.

**When something else fits better:** for many typed jobs that several workers take from one queue, look at [blood-jobs](https://github.com/danieljohnmorris/blood-jobs), the closest other package that we know. It adds jobs inside your own SQL transaction and expects work that may run twice. `owed` is for a program whose acts may not all happen twice, such as a message to a person.

## Try it

You need Git, [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28) and Clang 16 or newer, on Linux or on a Mac with Apple silicon. [start/start.blood](start/start.blood) is a whole program. It greets each name once, also when it is killed and started again.

```console
$ git clone --branch v0.1.0 https://github.com/MaxFabian25/blood-owed.git
$ cp -r blood-owed/start greeter && cd greeter
$ blood pkg lock
$ blood build start.main -o greeter
$ ./greeter greetings.db Anna
greet: hello Anna
count: hello Anna
$ ./greeter greetings.db Anna
$
```

The second run prints nothing, because Anna was greeted already.

## Use it

A program writes four things, and [start/start.blood](start/start.blood) shows them all:

1. **Its kinds of work.** `rule_of` gives a rule for each kind, and says whether that kind may happen twice. Waking a thread twice is `Harmless`. A message that arrives twice is `Harmful`, so an unclear send goes to a person.
2. **What it does outside itself,** as the service `owed.Hands`. `act` does the work and answers with `Worked`, `NotYet`, `Never` or `Unclear`. A timeout or a broken connection is `Unclear`. `follow` names the work that comes next, `tell` asks the person, and `alarm` writes a line to the journal.
3. **New work.** `owed.Shelf.add(owed.ready(...))` adds an item, and `owed.needs_yes(...)` makes one that waits for a yes. The id stays the same over all tries. The same id twice is the same item.
4. **The loop.** Call `owed.work(rule_of)` at the start, after each new item and answer, and at the time that it returns. It does what is owed now, so nothing has to poll.

`owed.act_now` is for a send right after a tap. It saves the claim and acts at once, and answers `false` when the tap was used before. `owed.answer` takes a person's yes, no or "it arrived" for the version of the item that they saw. `owed.InTime` around the loop ends the waiting for an act that hangs.

## Add it to a project

These lines go into `package.blood`:

```text
deps: [
    Dep { name: "owed", source: .Git { url: "https://github.com/MaxFabian25/blood-owed.git", tag: "v0.1.0", path: "owed" }, caps: [.Clock, .Scheduler] }
    Dep { name: "owed.sql", source: .Git { url: "https://github.com/MaxFabian25/blood-owed.git", tag: "v0.1.0", path: "owed/sql" }, caps: [.Clock, .Fs, .Random, .Scheduler, .Stdio] }
    Dep { name: "sql", source: .Blood, caps: [.Clock] }
    Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Random, .Stdio] }
]
grants: [
    Grant { via: ["sql.sqlite", "bsqlite"], source: .Blood, caps: [.Clock, .Fs, .Random, .Stdio] }
]
```

Then run `blood pkg lock`. In a workspace, `grants` go into `workspace.blood`. A program with a table of its own takes only the line of `owed`.

For Postgres, add these lines too, the last one under `grants`:

```text
Dep { name: "sql.pg", source: .Blood, caps: [.Clock, .Fs, .Net, .Random] }
Dep { name: "pg", source: .Blood, caps: [.Clock, .Fs, .Net, .Random] }
Dep { name: "crypto", source: .Blood }
Dep { name: "tls", source: .Blood, caps: [.Fs] }
Grant { via: ["pg", "tls.io"], source: .Blood, caps: [.Fs, .Net] }
```

The program then chooses who does the encryption: [examples/program/main.blood](examples/program/main.blood) provides `tls.Disabled`, for a server on the same computer.

## Choose the table

- **SQLite:** `owed.sql.prepare_sqlite` makes the table, and the layer `owed.sql.SqliteTable` uses it. When several processes write to one file without a pause, open it with `busy_ms: 30_000`. SQLite doesn't let them in by turns, and with the usual 5 seconds a save failed in our tests. The item was still not done twice.
- **Postgres:** `owed.sql.prepare_postgres` and `owed.sql.PostgresTable`. A claim waits for the server's disk, also when the connection is set not to. A claim inside your own open transaction is refused, because you could take it back after the act.
- **Migrations of your own:** use the texts `owed.sql.SQLITE_TABLE` and `owed.sql.POSTGRES_TABLE`.
- **A table that you already have:** write a layer for the service `owed.Shelf`. [examples/system_outbox.blood](examples/system_outbox.blood) does it over the computer's own SQLite library, without `owed.sql`. Run `owed.shelf_faults` once in your tests. It tries every change of state on your table and names each promise that the table breaks. It can't cut the power, so test your connection's setting for that too, as `waits_for_the_disk` does in the example.

## Test your program

Provide `owed.Fate.Pretend(n)` and `owed.Mortal`, and the program dies after step `n`. Start it again with `owed.Fate.Pretend(1000)` and look at what the outside world got. Do that for every `n` until the program reaches its end. `owed.sql.Mortal` also dies between the single statements of a transaction. [tests/crash_tests.blood](tests/crash_tests.blood) shows both.

Write down which state may follow which as one function, and compare the program with it in a generated test with Blood's package `verify`. [tests/model_tests.blood](tests/model_tests.blood) does this for the package itself.

## Limits

- **Nothing makes an outside act happen exactly once.** Only the receiver can, when you give it the item's id as its own key.
- **The clocks of several computers on one Postgres table have to agree** to within the time limit of an act. A clock that is set back makes items wait for longer.
- **A Postgres server can lose a saved claim** when it runs with `fsync = off`, or when a copy that lags behind takes over from it. After that, an act can happen twice.
- **Nobody independent has checked Blood's own cryptography and TLS.** For a Postgres server elsewhere, provide `crypto.awslc` and `tls.awslc`, which come with Blood and use Amazon's AWS-LC. We haven't tried them here.
- **Finished rows stay** until the program deletes them.
- **Items have no order among themselves.** For an order, name the next item in `follow`.
- **Postgres can't save the character with the number 0.** It is left out of a note, and an item with it in the id, the kind or the text is refused.

## Work on it

`bun install` and `bun run verify` run every check on Linux and on a Mac. You need [Bun](https://bun.sh), a C compiler and the header files of SQLite (`libsqlite3-dev` on Debian and Ubuntu). The first run downloads the pinned Blood and Zig, 190 MB, and Postgres comes with `bun install`. [AGENTS.md](AGENTS.md) says where things go, and [docs/adr/0001-owed.md](docs/adr/0001-owed.md) why it is built like this.

## Licence

[MIT](LICENSE)
