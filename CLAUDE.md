# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository overview

This is a small practice workspace, not a git repository. It contains one app: a Korean to-do list in `todo/index.html`. The whole app (HTML, CSS, JS) lives in that single file. There is no package.json, build step, linter, or test suite.

## Running and checking changes

- Open `todo/index.html` directly in a browser. No server or install step is needed.
- Verify JavaScript syntax after edits. There is no test runner; a quick check is to extract the `<script>` block and run `node --check` on it, or to open the page and exercise add, complete, edit, delete, undo, and filter.
- The page is also published as a claude.ai artifact (slug `61ed7d40-9eea-4359-802c-00cb47877d16`). Publish changes with the claude-artifacts tools, using `publish_files` or `edit_version` with the current `base_version`.

## Architecture of `todo/index.html`

- **Single render path.** Every state change mutates the `items` array, calls `persist(item)` or `remove(item)`, then calls `render()`. `render()` rebuilds the whole `#list` with `innerHTML` and recomputes the sidebar stats. Keep new UI state in the module-level variables (`filter`, `editing`, `items`) and re-render; do not patch DOM nodes in place.
- **Two storage layers.**
  - `localStorage` (key `todo.items.v1`) is always written first, so the app works offline and without an account. `todo.ui` stores the filter and sort choice.
  - When the `db` and `user` capabilities resolve, `col = db.collection('data/users/' + id)` becomes the sync target. `onSnapshot` replaces `items` with remote data. On the first non-cached snapshot, local items not yet in the account are uploaded once (migration).
- **Per-document write queue.** `queue(id, fn)` chains writes to the same document so only one runs at a time, as the db capability requires. Errors are handled there: `quota_exceeded` shows a toast, and `invalid_argument` falls back to local-only mode by setting `col = null`.
- **Capability declaration is outside the file.** The published artifact must declare `{db: {}, user: {}}` through `declare_capabilities`. Without that declaration, `claude.use('db')` resolves `null` and the app runs local-only. A new publish keeps the declaration only if it is set again, so check `read_declaration` after publishing if sync stops working.
- **Data shape.** Each item is `{id, text, done, pri (0|1), due ('YYYY-MM-DD' or ''), created, doneAt}`. `clean()` is the single place that decides which fields are written to the account, so add new fields there and in the load mapping inside the `onSnapshot` callback.
- **Undo.** Delete and "clear completed" set `undoItem`. The toast's button restores the items and persists them again.
- **Dates.** `today()` uses the local date, not `toISOString`, so date comparisons stay correct for the user's timezone.
- **Escaping.** Any value that goes into the HTML string must pass through `esc()`. Values from the database are untrusted.
