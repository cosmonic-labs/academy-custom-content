# How Sections Work

**Feature demonstrated: lessons nested inside a subcategory section.**

This lesson lives at
`categories/flight-school/ground-school/sections-explained/` — two folders
deep. The rule is uniform across both hubs:

- A folder under `categories/` with a `category.toml` is a **category**.
- A folder *inside* a category that also has a `category.toml` is a
  **subcategory** — rendered as a titled section.
- A folder with an `entry.toml` is an **entry/lesson**, wherever it sits.
- Nesting goes up to **4 levels** deep.

Addressing nested lessons uses the full folder chain — this one is
`flight-school/ground-school/sections-explained`, which is what you'd write
in a `featured` list or a `[[paths]]` golden-path step.

One subtlety worth knowing: golden paths give any lesson prev/next
navigation, but even without one, lessons sequence within their own category
— `order` in each `entry.toml` controls that ordering at build time.
