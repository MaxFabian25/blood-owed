# Goals and design principles

## Goals

**blood-owed becomes the leading open source project for its function:** letting Blood programs remember the work that they still owe.

Work done twice, or lost, is repaired first. After that, the higher goal goes first.

1. **Somebody else can use it.** Proof: a project outside this account names `owed` in its `package.blood`.
2. **Real programs run on it.** Proof: the programs that name `owed`.

## Design principles

1. **An unclear outcome is never read as "it didn't happen".** When doing the work twice would be harmful, a person decides. We give up some automatic retries.
2. **It keeps a list of unfinished work, and doesn't replay a program.** We give up engines that do more by themselves.
3. **It uses what Blood's own team ships.** We give up control of that part.
