---
name: Market Lotto
description: The public front door of a game studio's catalog and its agency network, dressed as a Latin American betting house.
colors:
  selva-950: "#071f17"
  selva-900: "#0b2c21"
  selva-800: "#0f3d2e"
  selva-700: "#155c43"
  surface: "#0e2a20"
  rule: "#1d4a37"
  lima-400: "#8ee53f"
  lima-500: "#6fd12a"
  lima-600: "#52ad16"
  oro-300: "#f8dd8a"
  oro-400: "#f4c94f"
  rojo: "#d7262e"
  ink: "#ffffff"
  ink-soft: "#dbe8df"
  ink-muted: "#a4c0b1"
  ground-deep: "#071a12"
  field-bg: "#0a2219"
  field-border: "#2a5a45"
  placeholder: "#7f9f8e"
  error-text: "#ffb4a8"
  error-border: "#e0715f"
typography:
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(3.5rem, 7.6vw, 6rem)"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "0.005em"
  display-page:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(2.8rem, 5vw, 4.5rem)"
    fontWeight: 800
    lineHeight: 0.9
  headline:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(2.5rem, 4.8vw, 3.6rem)"
    fontWeight: 800
    lineHeight: 0.95
  title-lg:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "2.4rem"
    fontWeight: 800
    lineHeight: 0.95
  title-xl:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1
  title:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "1.6rem"
    fontWeight: 800
    lineHeight: 1
  brand:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
  title-sm:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 800
  title-xs:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
  lead:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
  label:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
  caption:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
  micro:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
  signature:
    fontFamily: "Kaushan Script, Brush Script MT, cursive"
    fontSize: "1.75rem"
    fontWeight: 400
    lineHeight: 1.2
  mono:
    fontFamily: "ui-monospace, Consolas, monospace"
rounded:
  xs: "2px"
  sm: "8px"
  md: "10px"
  lg: "14px"
  xl: "16px"
  2xl: "20px"
  pill: "999px"
  round: "50%"
spacing:
  gutter: "clamp(16px, 4vw, 40px)"
  section: "80px"
components:
  button-primary:
    backgroundColor: "{colors.lima-500}"
    textColor: "{colors.selva-950}"
    rounded: "{rounded.md}"
    padding: "0 22px"
    height: "46px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "42px"
  chip-filter:
    backgroundColor: "{colors.selva-900}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.md}"
    height: "40px"
  chip-filter-active:
    backgroundColor: "{colors.lima-500}"
    textColor: "{colors.selva-950}"
    rounded: "{rounded.md}"
  card-game:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
  demo-strip:
    backgroundColor: "{colors.oro-400}"
    textColor: "{colors.selva-950}"
---

# Design System: Market Lotto

## Overview

**Creative North Star: "La casa de juego de la selva"**

The public site is a Latin American betting house at night, with deep jungle green, lime actions, gold accents, a red studio ribbon, and casino photography. It follows the house style the owner already runs in Lotería Mérida (FortunaBet), so the platform and its sister products read as one family.

The art carries the page. Interface sits on solid green surfaces and gets out of the way; headlines are loud, condensed and italic, the way a betting-house poster shouts; body text stays calm and readable. The admin, operator and agency consoles keep their own working system (charcoal surfaces, Geist, lime accent) and are not governed by this file beyond the shared brand mark.

**Key Characteristics:**
- Jungle-green ground with a vertical deepening, never a neutral charcoal.
- Barlow Condensed italic 800 uppercase for every display line.
- Lime gradient buttons with a glossy top highlight; one lime action per decision.
- Yellow demo strip under the header on every public page.
- Full-bleed casino photography in banners, with original game artwork in each catalogue entry.

The three casino banner images were generated with ImageGen for Market Lotto. The roulette photograph uses a brass wheel on emerald felt for the main hero. Cards and chip stacks on green felt accompany sign-in. Three classic reels with cherries, a bell and a seven accompany registration. These are editorial scenes. The photographs contain no product labels or calls to action.

## Colors

A committed green world with lime for action, gold for highlights and one red reserved for the house label.

### Primary
- **Lime Action Light** (lima-400 → lima-600 gradient, lima-500 core): every primary button, the active filter pill, the second line of the hero headline and the selected world thumbnail.

### Secondary
- **House Gold** (oro-400, oro-300): the demo strip, the "Registrar agencia" link in the hero, sample-data labels and the brand subtitle.

### Tertiary
- **Ribbon Red** (rojo): only the tilted "VLT Originals" ribbon over the hero art.

### Neutral
- **Jungle Night** (selva-950 → selva-900): page ground and header.
- **Felt Surface** (surface): directory panel, game cards and the agencies door frame.
- **Vine Rule** (rule): every border and divider on green.
- **White, Mist and Moss text** (ink, ink-soft, ink-muted): headings, body and secondary text.

### Named Rules
**The One Red Rule.** Red appears once per page, on the studio ribbon. Errors and alerts use the shared form-error style, not the ribbon red.

**The Lime Means Go Rule.** Lime is for actions and the current selection only; never for decoration or body text.

## Typography

**Display Font:** Barlow Condensed (italic 700/800, self-hosted, with Arial Narrow)
**Body Font:** Geist Variable
**Signature Font:** Kaushan Script, footer tagline only
**Mono Font:** the system monospace stack (ui-monospace, Consolas), only for machine data such as SHA-256 checksums and invitation links in the consoles

**Character:** A shouting condensed italic for headlines against a quiet geometric sans for reading; the script line is the house's handwriting, used once.

### Hierarchy
- **Display** (800 italic uppercase, clamp(3.5rem, 7.6vw, 6rem), 0.9): the landing hero headline only.
- **Display page** (800 italic uppercase, clamp(2.8rem, 5vw, 4.5rem), 0.9): the big line on registration, agency sign-in and the agencies door.
- **Headline** (800 italic uppercase, clamp(2.5rem, 4.8vw, 3.6rem), 0.95): section titles.
- **Title steps** (800 italic uppercase: 2.4rem card titles and stats, 1.75rem world name and ribbon, 1.6rem agency names, 1.35rem form legends, 1.25rem "Ver ficha" and step numerals).
- **Lead** (400, 1.125rem, 1.6): hero and door paragraphs.
- **Body** (400, 1rem–1.125rem, 1.6, max 58ch): descriptions and section intros.
- **Label** (600, 0.875rem): filters, pills, trust row, meta lines; 0.8125rem for captions and field labels, 0.75rem the floor.

### Named Rules
**The No Kicker Rule.** No small tracked label sits above a heading; the condensed headline speaks alone.

## Layout

The same house style covers the marketplace app (landing, operator profiles `#/operadoras/<slug>`, agency profiles and operator registration `#/registro`) and the sign-in screens of the admin console, the operator console and the agency portal. Content runs in a 1280px column with a fluid gutter (clamp(16px, 4vw, 40px)); the hero and header run full width. Sections are separated by about 80px. Below 1080px the hero ribbon hides; below 900px the hero stacks and the nav links collapse; below 640px the search button goes full width, the header keeps only "Acceso operadoras", and agency rows stack.

## Elevation & Depth

Mostly flat, tonal surfaces on green. Depth comes from neutral drop shadows, never coloured glows.

### Shadow Vocabulary
- **Glossy button** (`inset 0 1px 0 #ffffff59, 0 6px 18px #00000059`): primary buttons and the active pill.
- **Lifted card** (`0 14px 30px #00000066`): game card on hover, with a 3px rise.
- **Ribbon** (`0 10px 24px #0000008c`): the studio ribbon.

### Named Rules
**The No Glow Rule.** Lime and gold never cast coloured halos; depth is always a dark, offset shadow.

## Shapes

Gently rounded rectangles throughout: 8–10px on controls, 14px on cards, 16–20px on large panels, fully round agency marks.

## Components

### Buttons
- **Shape:** gently rounded (10px).
- **Primary:** lime gradient, jungle-night text, 700 weight, 46px tall, glossy highlight.
- **Hover / Focus:** brightness lift; focus uses the global accent outline.
- **Outline:** white 1px border on green for "Acceso agencias".

### Chips
- **Style:** filter pills on selva-900 with a vine border and a count.
- **State:** the active pill turns lime with dark text.

### Cards / Containers
- **Game card:** felt surface, 14px corners, art on top with a category tag and an italic lime "Ver ficha" over a bottom fade; lifts on hover.
- **Directory panel:** one felt panel holding agency rows split by vine rules; round coloured marks with condensed initials.

### Inputs / Fields
- **Style:** deep field (field-bg) with a moss border (field-border), 10px corners; the hero search is a translucent jungle field with the lime submit inside. A fixed prefix (like "marketlotto /") sits inside the same field, never in a box around it.
- **Error:** error-border outline and error-text hint under the field.
- **Focus:** border turns lime with a 3px lime ring.

### Navigation
- **Style:** solid jungle header; white links with a lime underline that grows on hover; outline and lime buttons on the right; yellow demo strip directly below.

## Do's and Don'ts

### Do:
- **Do** set display lines in Barlow Condensed italic 800 uppercase.
- **Do** keep the yellow demo strip under the header on public pages.
- **Do** let casino photography run full bleed in heroes and doors, with a green veil behind the text column.
- **Do** label sample data ("Ejemplo") in house gold.

### Don't:
- **Don't** add eyebrows or kickers above headings.
- **Don't** give buttons or chips coloured glows; use the neutral glossy shadow.
- **Don't** use the ribbon red for anything but the studio label.
- **Don't** drop text below 0.75rem.
