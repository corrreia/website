# Website

An [Astro](https://astro.build/) site: a house you can walk through on the homepage, and a blog.

## The house

The model is built and lit in Blender and lands in `public/town/`. The Blender scripts are not in this
repository. In the browser, `src/world/` draws it with three.js:

- `town.ts` loads the model. Its light is worked out beforehand for the day, the sunset, the moon and each lamp
  separately, so a lamp can change colour or go out at no cost.
- `sea.ts` is the water, with today's waves from open-data.pt.
- `world.ts` knows where things are and what they do. `VIEWS` holds the places
  you can stand, and how far you can drag from each.
- `cloud.ts` is the cloud behind the name. It takes the colour of the hour.
- `weather.ts` makes it rain, thunder or go foggy when it does in Lisbon. In development,
  try `world.outside({ rain: 1, cloud: 1, fog: .2, storm: true })` in the console.
- `walls.ts` keeps the camera out of walls.
- `screens.ts` draws the monitors, the TV and the phone.
- `tour.ts` ties all of it to the page. Nothing scrolls: you drag the place around, the wheel or two fingers bring it
  closer, a click takes you to a thing, and the camera flies there by itself (`look` in `world.ts`). The list is a sheet over the house.

To add a project, add it to `src/lib/projects.ts` and give it a view with the same id in `VIEWS`.

## Installation

```bash
npm install
```

## Local Development

```bash
npm run dev
```

This command starts a local development server. Most changes are reflected live without restarting.

## Build

```bash
npm run build
```

This command generates static content into the `dist` directory.

## Deployment

```bash
npm run deploy
```

## Writing a post

Posts live at `src/content/blog/<folder>/index.md`, with images in that same
folder. Frontmatter is validated by the schema in `src/content.config.ts`, so a
missing title or an unparseable date fails the build rather than rendering
"Invalid Date":

```yaml
---
title: Running Kubernetes on my Homelab
date: 2025-08-29
description: One line, used in listings, the feed and the social card.
tags: [homelab, kubernetes]
draft: false # true keeps it out of production builds but visible in `npm run dev`
---
```

The slug comes from the folder name unless frontmatter sets `slug`. Everything
else — reading time, tag pages, the feed, the sitemap, the social card — is
derived, so publishing is just adding the folder.

Tag code fences with a language (` ```bash `, ` ```yaml `) so
[Expressive Code](https://expressive-code.com/) can highlight and frame them;
untagged fences render as plain text.

### Diagrams

A ` ```mermaid ` fence becomes a rendered [Mermaid](https://mermaid.js.org/)
diagram instead of a highlighted code block:

````markdown
```mermaid
flowchart LR
    A["Your ISP"] --> B["Transit provider"] --> C["The internet"]
```
````

`src/lib/remark-mermaid.mjs` rewrites the fence to a `<pre class="mermaid">`
before Expressive Code can claim it, and the post layout renders it in the
browser. Mermaid is a dynamic import, so the ~700 kB library is fetched only on
pages that actually contain a diagram and never on the ones that do not.

The theme follows `prefers-color-scheme` like the rest of the site. Label markup
such as `<br/>` works because the fence body is HTML-escaped on the way through.
If a diagram fails to parse, the source stays visible rather than the page
breaking.

## Machine-readable endpoints

The site publishes a few things for crawlers, feed readers and agents. All of
them are generated from the posts themselves, so they stay correct as content
changes — there is nothing to update by hand when publishing.

| Path | Source | Notes |
| --- | --- | --- |
| `/robots.txt` | `src/pages/robots.txt.ts` | RFC 9309 rules, `Content-Signal` preferences, sitemap reference |
| `/sitemap.xml` | `src/pages/sitemap.xml.ts` | Canonical URLs with `lastmod`, including tag pages |
| `/rss.xml` | `src/pages/rss.xml.ts` | Feed of all published posts |
| `/blog/<slug>/og.png` | `src/pages/blog/[slug]/og.png.ts` | Per-post social card, rendered at build time |
| `/index.md`, `/blog/index.md`, `/blog/<slug>/index.md`, `/blog/tags/<tag>/index.md` | `src/pages/**/*.md.ts` | Markdown twin of each page |

`src/worker.ts` sits in front of the static assets and adds two behaviours:

- **Markdown content negotiation.** A request with `Accept: text/markdown` gets
  the markdown twin of the page as `text/markdown`, with an approximate
  `x-markdown-tokens` count. HTML stays the default for browsers.
- **`Link` headers** (RFC 8288) pointing at the sitemap, the canonical URL, the
  markdown alternate and the feed.

Because of this, `wrangler.jsonc` sets `assets.run_worker_first`, so requests
reach the Worker before the asset server.

### The model

The two cars and the rocket were made by other people and are credited at the bottom of the homepage
(`models` in `src/lib/projects.ts`). That credit has to stay: two of them are CC BY 4.0.

`src/lib/live.ts` reads the live numbers in the visitor's browser: power, waves and
the weather in Lisbon, all from open-data.pt. Without WebGL the page shows `public/img/house-*.webp` instead.

### Social cards

`src/lib/og.ts` draws the title as outlines over a still of the model and
rasterises it with sharp, so the result does not depend on fonts installed on
the build machine. Pages without their own card use `/img/social.png`.

### Fonts

Hubot Sans is self-hosted through `@fontsource-variable/hubot-sans`. The `.ttf`
in `src/assets/fonts/` is one weight of it, used only for the social cards.

### AI crawler policy

Everything is allowed: search, answer engines, and model training. The policy
lives in `src/pages/robots.txt.ts` as two lists, both `Allow: /`:

- `SEARCH_AGENTS` — search and answer engines.
- `TRAINING_AGENTS` — crawlers and opt-out tokens used for model training.

Both groups carry `Content-Signal: search=yes, ai-input=yes, ai-train=yes`,
which states the same permission declaratively. To withdraw a permission, edit
`CONTENT_SIGNAL` and switch the matching group to `Disallow: /`.
