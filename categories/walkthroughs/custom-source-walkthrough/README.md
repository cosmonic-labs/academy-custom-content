# Ship a Custom Academy Source

**Feature demonstrated: merging lessons into a built-in category** — this
lesson's folder lives under `categories/walkthroughs/`, the same id as the
built-in Walkthroughs category, so it appears there among Cosmonic's own
lessons, badged with this source's name.

It's also a real walkthrough. Publishing your own Academy source, end to end:

1. **Fork or copy**
   [`academy-custom-content`](https://github.com/cosmonic-labs/academy-custom-content).
2. **Author lessons** as folders: `categories/<cat>/<lesson-id>/` with an
   `entry.toml` and a `README.md`. Pick each lesson's kind: `article`
   (README in-app), `external` (https link out), or `guided` (drives a
   Desktop view).
3. **Curate** in `catalog.toml`: `featured` refs and optional `[[paths]]`
   golden paths with ordered steps.
4. **Check your work** — the same rules Desktop's parser applies:

   ```sh
   npm install && npm run all    # gen-icons + validate + build-index
   ```

5. **Commit `index.json`**, push, and let CI run the identical validate +
   build on your PR.
6. **Tag a release** — `git tag v2026.08.16 && git push origin v2026.08.16` —
   and CI attaches the zip, `index.json`, and `SHA256SUMS` Desktop consumes.
7. In Cosmonic Desktop: **Settings → Academy → Add source →
   `your-org/your-repo`**. Use *Check for updates now* to pull it
   immediately, and *Override default content* to view your curriculum alone.

That's the whole pipeline: TOML in a git repo → validated, checksummed
release → live in every teammate's Academy.
