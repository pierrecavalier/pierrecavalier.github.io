# Pierre Cavalier · personal website

Source code of my personal website, a CV with more room to show my projects, my skills and what I do outside of work.

**Live site: [pierrecavalier.fr](https://pierrecavalier.fr/)**

![Preview of the website](assets/imgs/og-card.png)

I am a research engineer at the Paris Observatory, working on the data processing of LISA, the future space-based gravitational-wave observatory. Before that I did a double degree in mathematics and physics, a master's (M1 & M2) in mathematics and AI at Université Paris-Saclay, and research internships on KAGRA, Fink and swarm robotics.

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Design rules](#design-rules)
- [Editing the content](#editing-the-content)
- [Deployment](#deployment)
- [Credits](#credits)

---

## Features

### Sections

| Section | What it shows |
|---|---|
| **Home** | Name, tagline, current position, links to the CV, GitHub and LinkedIn. In the background: a starfield with transient "alerts" and a simulated gravitational-wave chirp (inspiral, merger, ringdown). |
| **Path** | A single timeline mixing education, research internships, travel and the current job, each research entry linking to its project card. |
| **Projects** | Four featured projects (LISA, KAGRA, Fink, swarm robotics) with large animated illustrations, then smaller project cards, each with its own animated banner, keywords, results taken from the reports, and links to the code and reports. |
| **Toolbox** | Languages, machine learning libraries, data tools and everyday tools. |
| **Beyond code** | Gaming, chess, climbing and fencing in a few numbers, interests and languages. |
| **Contact** | Email, LinkedIn, GitHub and the projects slides. |

### Interactions

- **Black-hole merger intro**: two black holes spiral in, merge, and the remnant's horizon opens onto the page. It plays once per browser tab; add `?intro` to the URL to replay it, or type **`g` then `w`** anywhere on the page.
- **Project filters**: filter projects by skill (deep learning, PyTorch, signal processing, graphs, astrophysics…) and/or by **solo vs team** work. Matching cards stay lit, the others fade out.
- **"See the project" links** in the timeline scroll to the matching project card and highlight it.
- **Tooltip** on the anomaly in the Fink illustration.

### Animated illustrations

All illustrations are hand-written inline SVG, animated with CSS keyframes and, for a few motions, native SVG animation (SMIL). There are no images or videos to download for them.

| Project | Illustration |
|---|---|
| LISA (lisamodels) | Earth and the three-spacecraft constellation travelling along Earth's orbit, laser links, gravitational waves crossing the scene |
| KAGRA | Underground L-shaped interferometer with outgoing and returning beams, suspended sapphire mirrors whose wires vibrate, and a noise spectrum whose violin-mode peaks disappear "after SCINet" |
| Fink | ZTF image subtraction (new − reference = difference), alerts falling into a similarity graph and taking their class colour, an isolated anomaly |
| Swarm robotics | Kilobots in an arena; one robot faces the wall, wobbles left and right, hops along it and finally escapes, compared with the expected bounce |
| Smaller projects | Climbing holds segmented for one boulder colour, ResNet skip connections, decision boundaries, a co-clustering matrix reordering into blocks, a slime-mould network pruning itself, value iteration in a maze, movie ratings and a recommendation, a Discord chat |

### Other details

- **French / English** switch (follows the browser language by default and is remembered).
- **Dark / light** theme switch (remembered).
- **Responsive** layout, tested on phones; illustrations keep their full frame on small screens.
- **Accessibility**: every animation stops when the visitor has enabled "reduce motion" in their system settings.
- **Share card** (Open Graph / Twitter image) and favicon.
- **Visit statistics** with [GoatCounter](https://www.goatcounter.com/): no cookies, no personal data.

---

## Tech stack

- Plain **HTML, CSS and JavaScript**: no framework, no build step, no dependencies.
- Fonts: [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) and [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) from Google Fonts.
- Hosting: **GitHub Pages**, served directly from the root of the `main` branch.

---

## Project structure

```
.
├── index.html                 # the whole page: content, inline SVG illustrations
├── favicon.ico
├── README.md
└── assets/
    ├── css/site.css           # design tokens, layout, dark/light themes, animations
    ├── js/
    │   ├── intro.js           # black-hole merger intro and the "gw" easter egg
    │   └── site.js            # language & theme switches, navigation, filters,
    │                          # starfield and gravitational-wave chirp in the hero
    ├── file/                  # CV, projects slides and project reports (PDF)
    ├── imgs/                  # portrait, logos, share card, kilobot GIF
    └── logo/skills/           # toolbox logos
```

---

## Run it locally

It is a static site, so any static file server works. From the repository folder:

```bash
# Python 3
python -m http.server 8080

# or Node.js
npx serve .
```

Then open <http://localhost:8080>. Opening `index.html` directly in a browser also works, but a local server is closer to how GitHub Pages serves the site.

---

## Design rules

The look is the site's own; the measurements follow public guidelines, mainly Apple's [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/layout) and Google's [Material Design 3](https://m3.material.io/foundations/layout/breakpoints/overview). They are defined as tokens at the top of `assets/css/site.css`; use a token rather than a new value.

| Topic | Rule |
|---|---|
| Spacing | 4 px grid, `--s-4` to `--s-144` (6 and 10 only for small paddings and icon gaps) |
| Text | `--fs-*`, in `rem` so it follows the reader's text size; nothing to read below 12 px outside the illustrations; about 60 characters per line |
| Corners | `--r-xs` 4, `--r-s` 8, `--r-m` 12, `--r-l` 16 |
| Breakpoints | under 600 (phone), under 840 (tablet), under 1200 (small desktop) |
| Touch | controls are 48 px high on touch screens, never under 44 (except links inside a sentence and the secrets) |
| Contrast | text at least 4.5:1 in both themes; a selected filter also shows a check mark |

---

## Editing the content

Everything lives in `index.html`; styles and animations are in `assets/css/site.css`.

### Bilingual text

Each piece of text exists in both languages, side by side:

```html
<span data-l="en">Selected work</span><span data-l="fr">Projets</span>
```

The CSS only shows the spans matching the current language. Text that is the same in both languages (names, tools) is written once. This also works inside the SVG illustrations, with `<text data-l="en">` / `<text data-l="fr">`.

### Adding a project card

Copy an existing `<article class="card …">` in the **Projects** section and adapt it:

```html
<article class="card reveal" data-skills="dl pytorch" data-team="solo">
  <div class="card-top">
    <div class="card-icon"><!-- small SVG icon --></div>
    <span class="feat-ctx"><span data-l="en">Course · 2024</span><span data-l="fr">Cours · 2024</span></span>
  </div>
  <h3><span data-l="en">Title</span><span data-l="fr">Titre</span></h3>
  <p><span data-l="en">What I did.</span><span data-l="fr">Ce que j'ai fait.</span></p>
  <div class="result"><span class="k">→</span><span class="v">…</span></div>
  <div class="stack"><span>PyTorch</span><span>NumPy</span></div>
  <div class="links"><a href="https://github.com/…" target="_blank" rel="noopener">Code</a></div>
</article>
```

- `data-skills`: space-separated keys used by the skill filter (`dl`, `pytorch`, `sklearn`, `signal`, `graphs`, `unsup`, `astro`, `sim`, `rl`, `web`). The counts on the filter chips update automatically.
- `data-team`: `solo` or `team`, used by the solo / team filter.
- Teammates go in the card header (`feat-ctx`), not in the description.

### Timeline entries

Each entry is a `<div class="t-item …">` in the **Path** section. Use `work`, `study` or `trip` as the second class to get the matching colour and tag, and add a `<a class="t-link" href="#proj-…">` to link a research entry to its project card.

### Placeholders kept for later

Two HTML comments in `index.html` explain what to change when private work becomes public:

- the **lisamodels** card: swap the illustration for a screenshot of the noise GUI and add a repository link;
- the **Climbing** card: replace "private repo for now" with a link to the repository.

---

## Deployment

The site is deployed by **GitHub Pages** from the root of the `main` branch. Every push to `main` is live after about a minute; the "Deployments" section of the repository shows the status.

The share card uses absolute URLs (`https://pierrecavalier.fr/…`); if the site ever moves to another domain, update the `og:` and `canonical` tags in the `<head>` of `index.html`.

`index.html` loads `site.css`, `site.js` and `intro.js` with a version tag (`?v=…`). Change it whenever those files change, otherwise browsers may keep an old cached copy next to the new page.

---

## Credits

- Content, CV, reports and portrait: © Pierre Cavalier.
- University, laboratory and mission logos belong to their respective owners; tool logos belong to their projects.
- The kilobot wall experiment GIF comes from my [Swarm_Robotics](https://github.com/pierrecavalier/Swarm_Robotics) repository.
- Fonts: Space Grotesk and JetBrains Mono, under the SIL Open Font License.
