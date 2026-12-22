---
name: "RB Atelier — Digital Watchmaking Workbench"
description: "Warm, museum-quiet digital atelier aesthetic blending dark mahogany, deep matte espresso, warm parchment, and burnished brass."
---

## Overview

RB Atelier is a personal watchmaking studio showcase—intimate, tactile, and unhurried. Rather than an e-commerce storefront or technical dashboard, the interface feels like stepping up to a quiet artisan's mahogany workbench bathed in soft natural side-window light. Natural materials—polished mahogany, supple leather, brushed steel, brass, and custom resin—set the tone, with whisper-quiet typography and generous negative space letting the timepieces and craft take center stage.

## Colors

The palette is anchored in deep matte espresso and dark walnut surfaces, warm parchment typography, soft sand metadata, and burnished brass accents reserved for focal points and interactive cues.

- **Espresso & Walnut (`surface`, `surface-container`):** Deep, warm dark neutrals that prevent harsh glare and let photography and brass accents glow naturally.
- **Parchment & Sand (`on-surface`, `on-surface-variant`):** Warm ivory and muted sand tones for comfortable reading without stark white halation.
- **Burnished Brass (`primary`, `burnished-brass`):** Warm amber-brass used sparingly for hotspots, editorial action links, and active indicators.
- **Hairline Bronze (`outline-variant`, `outline`):** Low-opacity, warm taupe-bronze dividers; never pure white borders, neon glows, or heavy drop shadows.

```yaml
colors:
  espresso: "#161210"
  walnut: "#211C1A"
  parchment: "#F0EAE1"
  sand: "#B5ABA0"
  burnished-brass: "#C89B3C"
  on-burnished-brass: "#161210"
  brass-soft: "#DEC394"
  primary: "#C89B3C"
  on-primary: "#161210"
  surface: "#161210"
  surface-container: "#211C1A"
  surface-container-high: "#342F2D"
  on-surface: "#F0EAE1"
  on-surface-variant: "#B5ABA0"
  outline: "#675D4D"
  outline-variant: "#372F22"
```

## Typography

A high-contrast editorial serif (**Cormorant Garamond**) brings classic horological gravitas to titles and watch names, paired with **Lato** for clean, understated navigation and metadata labels, and **Red Hat Mono** for subtle spec details.

```yaml
typography:
  display-lg:
    fontFamily: "Cormorant Garamond"
    fontSize: 48px
    fontWeight: 500
    lineHeight: 54px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Cormorant Garamond"
    fontSize: 32px
    fontWeight: 500
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Cormorant Garamond"
    fontSize: 34px
    fontWeight: 500
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Cormorant Garamond"
    fontSize: 26px
    fontWeight: 500
    lineHeight: 32px
    letterSpacing: -0.15px
  headline-sm:
    fontFamily: "Cormorant Garamond"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 30px
    letterSpacing: 0px
  title-md:
    fontFamily: "Cormorant Garamond"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0.15px
  body-sm:
    fontFamily: "Lato"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.2px
  label-lg:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.4px
  label-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.6px
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.4px
```

## Layout & Spacing

Desktop-first editorial layout with wide outer margins, generous negative space, and a calm horizontal rhythm. A 4px base step governs all spacing, keeping component padding compact and section transitions airy.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 48px
```

## Elevation & Depth

Hierarchy relies on tonal stepping from deep matte espresso (`surface`) to dark walnut (`surface-container`) and hairline bronze top borders (`outline-variant`), avoiding heavy drop shadows. Subtle translucent espresso glass (`bg-espresso/80 backdrop-blur-md`) is reserved for floating navigation and whisper-quiet watch tooltips over the workbench photography.

## Shapes

Refined, minimal geometry—soft 2px–6px corners on buttons, tooltips, and editorial cards, paired with circular indicators for workbench hotspots.

```yaml
rounded:
  none: 0px
  xs: 2px
  sm: 4px
  DEFAULT: 6px
  md: 8px
  full: 9999px
```

## Motion & Micro-interaction

Motion is unhurried and tactile, like turning a brass crown or resting a timepiece on wood. Hover states and tooltip reveals use gentle opacity and color transitions without jarring bounce.

```yaml
motion:
  state-change:
    duration: 180ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 320ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Quiet, reflective, and artisan-first—never promotional, never technical jargon.
- **Capitalisation:** Title Case for studio names and watch titles; sentence case for one-line descriptions.
- **Action labels:** Inviting, understated verb phrases with a right arrow (`Enter Studio →`, `Read Story →`, `Rotate Scene ↻`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tooltip** → `@components/tooltip.html` — `tooltip-standard`, `tooltip-dismissible`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
