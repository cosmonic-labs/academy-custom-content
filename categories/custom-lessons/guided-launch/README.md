# Launch Your First Workload

**Feature demonstrated: guided lessons (`kind = "guided"` +
`[lesson.guided]`).**

A guided lesson doesn't link out — it drives Cosmonic Desktop itself. The
button under this text reads **Run in Launchpad**: click it and Desktop
navigates to the Launchpad entry this lesson points at. Launch that workload,
and the moment it reaches *Running* this step **completes itself** — that's
the `completion = "workload-running"` signal at work.

The whole mechanism is three authored lines:

```toml
[lesson.guided]
deep_link = "launchpad"                          # the Desktop view to open
launchpad_entry = "getting-started/first-flight" # optional: the entry to land on
completion = "workload-running"                  # optional: the auto-complete event
```

Authoring notes:

- **`deep_link`** targets: `launchpad`, `workloads`, `inspect`, `builder`,
  `logs`, `secrets`, `registry`, `settings`.
- **`launchpad_entry`** uses the catalog path (full folder chain for nested
  entries). This demo points at the built-in `first-flight`; a source that
  ships a Launchpad sibling (like
  [`launchpad-custom-content`](https://github.com/cosmonic-labs/launchpad-custom-content))
  would point at its own entries.
- **`completion`** signals: `workload-running`, `inspect-opened`,
  `workload-applied`, `agent-connected`, or `manual` (self-logged only).
- **`[meta] requires`** declares the capability tokens the lesson depends on
  (`deep_link:launchpad`, `completion:workload-running`). An older Desktop
  that lacks one soft-locks the lesson with an update nudge instead of a dead
  button — pair it with `min_desktop_version` for hard version floors.

This is also the final step of the **Custom-content orientation** golden path
defined in `catalog.toml` — when the workload runs, the path is complete.
