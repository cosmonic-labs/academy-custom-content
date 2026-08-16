# The Component Model, Explained

**Feature demonstrated: external lessons (`kind = "external"` — the
default).**

Most Academy content links out: the lesson's primary action opens an https
URL in your browser, and this README is the pitch page shown before you go.

```toml
[lesson]
kind = "external"                                  # optional; external is the default
url = "https://component-model.bytecodealliance.org/"
duration = "20 min"
level = "intermediate"                             # beginner | intermediate | deep-dive
```

Field notes:

- **`url` must be https** — the parser drops anything else, and Desktop only
  ever hands https URLs to the system browser.
- **`duration`** is freeform display text ("20 min", "3 parts").
- **`level`** feeds the difficulty badge and filtering.
- **`brand`** (`wasmcloud` | `cosmonic`) tints the lesson's accent color;
  omit it for ecosystem-neutral material like this one.

The link here is a good read regardless: the Bytecode Alliance's Component
Model book — the mental model beneath every Workload you launch.
