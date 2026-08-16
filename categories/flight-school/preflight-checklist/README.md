# Preflight Checklist

**Feature demonstrated: a top-level lesson inside a sectioned category.**

This lesson's folder sits directly under `categories/flight-school/`, so it
renders at the top of the Flight School category — while the sibling folder
`ground-school/` (which carries its own `category.toml`) renders as a titled
**section** below it. Same folder mechanics as Launchpad: folders are the
information architecture.

A preflight checklist for shipping your own Academy source, since you're
here:

- [ ] Every folder name is a valid id: `[a-z0-9-]`, ≤ 63 chars.
- [ ] Every summary ≤ 140 characters.
- [ ] Every URL https.
- [ ] Every lesson has exactly one of the three kinds doing what you mean:
      `article` (README in-app), `external` (link out), `guided` (drives
      Desktop).
- [ ] `npm run all` passes locally (icons + validate + build).
- [ ] `index.json` committed.
- [ ] Tag pushed → CI green → release assets present.

Then Settings → Academy → **Add source**, and your curriculum is live.
