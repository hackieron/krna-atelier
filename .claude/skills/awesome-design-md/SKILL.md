---
name: awesome-design-md
description: >-
  A library of 134 DESIGN.md analyses of well-known product and brand websites (Linear, Stripe,
  Vercel, Apple, Claude, Figma, Notion, x.ai and more): palette tokens, type scale, spacing,
  radii, components and voice. Use it when the owner asks for a section, page or restyle "in the
  style of" or "like" a named brand, wants a reference design system to borrow from, or wants
  inspiration for colour, type or layout decisions on the portfolio.
---

# awesome-design-md

This folder vendors the `design-md/` collection from
[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (MIT, see `LICENSE`)
so it works offline inside this project. Each brand lives in `brands/<name>/DESIGN.md`.

## How I use it

1. List `brands/` and pick the closest match to what was asked (`linear.app`, `stripe`,
   `vercel`, `x.ai`, `claude`, ...). If nothing matches, say so and suggest the nearest two.
2. Read that brand's `DESIGN.md`. Its YAML front matter holds the tokens (colours, type,
   spacing, radii); the prose underneath explains how they are combined and what to avoid.
3. Translate the tokens into this project's own system rather than pasting them in:
   palette and type go into `src/styles/tokens.css` (light default, `html[data-theme="dark"]`
   for night), and component styling into the matching file in `src/styles/`.
4. Borrow the *principles* (rhythm, contrast, restraint, type pairing), not the brand itself.
   Never copy logos, wordmarks, product names or proprietary fonts into the portfolio.

To refresh the collection, re-copy `design-md/` from the upstream repo into `brands/`.
