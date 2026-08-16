# Welcome to Custom Content

**Feature demonstrated: in-app article lessons (`kind = "article"`).**

You are reading a lesson that ships *inside* a content source. There is no
external website behind it — the `[lesson]` table sets `kind = "article"` and
omits `url`, so this `README.md` **is** the lesson, rendered right here in
Cosmonaut Academy.

```toml
[lesson]
kind = "article"
duration = "3 min"
level = "beginner"
brand = "cosmonic"
```

Article lessons are the right tool for content that shouldn't live on a
public website: internal runbooks, team onboarding, environment-specific
notes. The Markdown is GitHub-flavored; relative images in this folder work
(they're served from the content sandbox); raw HTML does not (it's stripped —
content is untrusted data).

## What this source shows you

This lesson is step 1 of the **Custom-content orientation** golden path
(watch the rail beside this text). The path continues through:

1. **This article** — lessons rendered in-app.
2. **An external lesson** — the classic https link-out.
3. **A guided lesson** — a lesson that drives Desktop itself via a deep link.

Mark this step done (or just move on — progress is yours to log), and take
the next step.
