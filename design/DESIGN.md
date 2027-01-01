---
name: "Metro Signal — Split with friends"
description: "High-contrast Swiss-grid mobile design system for Split with friends, pairing solid ink-black blocks, electric acid-lime highlights, crisp white surfaces, and warm tangerine tags."
---

## Overview

Metro Signal is a bold, poster-sharp mobile design system for **Split with friends**, built for fast, one-handed group expense splitting on trips across India. High-contrast color blocking replaces decorative clutter: every rupee figure is oversized and tabular, positive and negative balances read in a single glance, and every tap target is at least `48px` tall.

## Colors

Each color has one clear job so balances and actions never compete:

- **Ink (`#111214` / `#FFFFFF` on-ink):** Primary structural block for the Trip Home header, primary display typography, `1.5px` crisp borders, and high-contrast action text.
- **Acid Lime (`#C9F23B` / `#111214` on-acid-lime):** Positive balance ("Gets back") tiles, primary "Add expense" signal CTA, and active selection highlights.
- **Tangerine (`#FF9F43` / `#111214` on-tangerine):** "Owes" balance pills, food/activity category tags, and attention badges.
- **Surface Lowest (`#FFFFFF`):** Pure white primary canvas and expense list background for maximum daylight legibility.
- **Surface Container (`#EFEDF0`) & Surface Container Low (`#F5F3F6`):** Neutral "Owes" balance tiles, input field fills, and subtle secondary containers.
- **Muted Ink (`#5C614B`) & Muted Light (`#A3A8B2`):** Secondary metadata (payer names, split counts, dates) on light and dark blocks respectively.
- **Error (`#BA1A1A` / `#FFDAD6` container):** Destructive or offline/missing-trip error banners and alerts.

```yaml
colors:
  acid-lime: "#C9F23B"
  on-acid-lime: "#111214"
  mint-lime: "#D4F542"
  on-mint-lime: "#111214"
  ink: "#111214"
  on-ink: "#FFFFFF"
  tangerine: "#FF9F43"
  on-tangerine: "#111214"
  muted-ink: "#5C614B"
  muted-light: "#A3A8B2"
  light:
    primary: "#516600"
    on-primary: "#FFFFFF"
    primary-container: "#C9F23B"
    on-primary-container: "#171E00"
    secondary: "#8F4E00"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFDCC2"
    on-secondary-container: "#2E1500"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#410002"
    background: "#FFFFFF"
    on-background: "#111214"
    surface: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F5F3F6"
    surface-container: "#EFEDF0"
    surface-container-high: "#E9E7EA"
    on-surface: "#111214"
    on-surface-variant: "#5C614B"
    outline: "#72755F"
    outline-variant: "#D5D7CE"
  dark:
    primary: "#C9F23B"
    on-primary: "#171E00"
    background: "#111214"
    on-background: "#FFFFFF"
    surface: "#111214"
    on-surface: "#FFFFFF"
    on-surface-variant: "#A3A8B2"
    outline: "#5C614B"
```

## Typography

**Wix Madefor Display** powers oversized rupee totals and screen titles with tight geometric tracking. **Instrument Sans** handles all form labels, friend names, and expense rows for crisp phone legibility, and **Red Hat Mono** formats uppercase trip metadata and per-person math. All currency and count values use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -1.2px
  display-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.8px
  headline-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.6px
  headline-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.3px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first `390px` single-column layout on a strict `4px`/`8px` grid: `16px` horizontal page margins, `24px` between major sections, `8px`–`12px` between sibling cards or rows, and `48px`–`56px` minimum heights for all tap targets.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 20px
  section: 24px
  page-margin: 16px
```

## Pictures, icons and friend colours

Added in January 2027, after a tester said the app looked too plain. These win over the older screen files in this folder.

- **Trip photo:** sits behind the title, chosen from the trip's name (`js/pictures.js`). No match shows the open road. A dark fade keeps white text readable.
- **Category colours:** Food `#FF9F43`, Travel `#8FD3FF`, Stay `#CDBBFF`, Other `#FFD84D`. Always shown with the category's icon and name, never colour alone.
- **Friend colours:** each friend keeps one avatar colour on every screen.
- **Acid Lime stays for:** money coming back, the main button and the selected choice.
- **All settled:** a large tick with confetti that plays once. Nothing moves if the phone is set to reduce motion.

## Elevation & Depth

Flat Swiss color-blocking with zero drop shadows. Hierarchy comes from high-contrast surface fills (ink-black header, acid-lime positive tiles, neutral grey negative tiles) and crisp `1px` ink borders on interactive primary CTAs and inputs.

## Shapes

Structured, purposeful corner roundness: `8px` (`sm`) for category tags, `12px` (`DEFAULT`) for inputs and compact buttons, `16px` (`md`) for primary CTA bars and action cards, `20px` (`lg`) for 2x2 balance tiles, `24px` (`xl`) for the full-bleed header bottom edge, and `9999px` (`full`) for avatars and status pills.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Immediate `120ms` ease-out color and scale (`active:scale-95`) feedback on button presses and row taps.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Direct, everyday Indian trip copy in sentence case. All money uses `₹` with Indian comma formatting (`₹28,450`) and `tabular-nums`. Status copy is unmistakable: `Gets back`, `Owes`, `Who pays whom`, `Add expense`.

## Screens

Pictures of the design, in this folder. Look at them for layout and wording; never copy their code.
- `create-trip.html`
- `trip-home.html`
- `add-expense.html`
- `settle-up.html`
- `empty.html` (trip home with nothing added yet)
- `error-states.html`
