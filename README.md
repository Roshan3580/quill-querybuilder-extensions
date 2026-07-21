# quill-querybuilder-extensions

A minimal [Vite](https://vite.dev) + React + TypeScript baseline for a
[react-querybuilder](https://react-querybuilder.js.org) take-home.

## Stack

- Vite + React + TypeScript
- Bun as the package manager
- `react-querybuilder` and `@react-querybuilder/datetime`

## Current demo

A small controlled `QueryBuilder` with:

- a `firstName` text field
- a `status` select field (`active`, `inactive`, `pending`)
- the live query state rendered as JSON beneath the builder

## Scripts

```bash
bun install      # install dependencies
bun dev          # start the dev server
bun run build    # type-check (tsc -b) and build for production
bun run lint     # run oxlint
```
