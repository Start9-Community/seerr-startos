# AGENTS.md

This is a StartOS service-package repository — it builds a `.s9pk` for StartOS.

Develop it inside a StartOS packaging workspace created by `start-cli s9pk init-workspace`,
which provides the packaging guide and agent context one level up. If you're reading this in a
bare clone with no workspace, the full guide is at <https://docs.start9.com/packaging>.

## This repo

- **Two flavors share the `seerr` id, each on its own base branch:** `master` (Seerr) and `allseerr` (this one: the Allseerr fork). Their iteration branches are `next/master` and `next/allseerr`. Each base's workflows name only that base. Port a shared change to both, and never give a flavor its own id: the shared id is what lets a Seerr user switch in place and keep their accounts and requests.
- **Never let this flavor accept data from a Seerr newer than the one Allseerr is based on.** Its migrators only go forward from that schema.
- **Keep the edge from Seerr one-way.** Allseerr's schema migrations have no working way back, so a `down` would hand Seerr a database it cannot read.
