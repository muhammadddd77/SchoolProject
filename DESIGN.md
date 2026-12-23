---
name: Gymnasium named after Asadullo Gulomov
description: The real school stands on its own name; one gold button leads through its doors.
colors:
  navy: "#10203b"
  gold: "#e5b44c"
  gold-hover: "#f0c768"
  champions-wall: "#e2b04a"
  evening-ground: "#0a1426"
  evening-ground-2: "#10203b"
  evening-ink: "#f3ecdc"
  evening-ink-2: "#b6c1d6"
  evening-line: "#2a3f64"
  day-ground: "#eef1f5"
  day-ground-2: "#dfe5ed"
  day-ink: "#12264a"
  day-ink-2: "#465877"
  day-line: "#bcc8d8"
  day-mark: "#7a5200"
typography:
  display:
    fontFamily: "Fira XC, Arial Narrow, Roboto Condensed, sans-serif"
    fontSize: "clamp(min(3.4rem, 14.2vw), 9.4vw, 9rem)"
    fontWeight: 800
    lineHeight: 0.9
  headline:
    fontFamily: "Fira XC, Arial Narrow, Roboto Condensed, sans-serif"
    fontSize: "clamp(1.9rem, 2.9vw, 2.9rem)"
    fontWeight: 800
    lineHeight: 0.98
  statement:
    fontFamily: "Fira XC, Arial Narrow, Roboto Condensed, sans-serif"
    fontSize: "clamp(2.1rem, 3.9vw, 4.1rem)"
    fontWeight: 800
    lineHeight: 1.04
  body:
    fontFamily: "Golos, system-ui, Segoe UI, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Golos, system-ui, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.2
rounded:
  button: "6px"
  round: "50%"
spacing:
  gap: "clamp(20px, 3.4vw, 56px)"
  section: "clamp(4.25rem, 8vw, 7.75rem)"
components:
  button-primary:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.navy}"
    rounded: "{rounded.button}"
    padding: "0 26px"
    height: "60px"
  button-primary-hover:
    backgroundColor: "{colors.gold-hover}"
  button-line:
    backgroundColor: "transparent"
    rounded: "{rounded.button}"
    padding: "0 26px"
    height: "60px"
---

# Design System: Gymnasium named after Asadullo Gulomov

## Overview

**Creative North Star: "The school stands on its name"**

The first screen shows the real building, whole and alone: a live 3D model made from the opening video. Under it, on plain navy, the name of the school lies like a plinth, as wide as the column, and one gold button leads through the doors. Nothing of the page ever lies on the building.

The page has two times of one day. Evening is a deep blue hour with ivory letters and the gold of lit windows. Day is cool stone white with navy ink. The first screen stays navy at any hour, only the sky and the light on the school change.

Refused by the owner: fairy-tale and cartoon looks, a flag stripe on top, small decorations, text over the school, the same photo twice, recognisable children on the main picture, cranes behind the school.

**Key Characteristics:**
- One authored moment: door leaves with a gold edge open the page and take the visitor into the hall.
- Heavy narrow capitals like letters cut over an entrance, plain Golos Text for reading.
- The arch of the entrance frames portraits and cuts the edge where one section slides over another.
- Flat panels, large square-cornered photographs, each used once.

## Colors

Navy and gold of the school's seal, in an evening and a day set.

### Primary
- **Lamp Gold** (#e5b44c): the one main action, the current place in a menu, facts in the statement by evening, the thread along an arch.

### Neutral
- **Night Navy** (#0a1426, #10203b): evening grounds, two steps, changing from section to section.
- **Ivory** (#f3ecdc) and **Blue Haze** (#b6c1d6): evening text and second text.
- **Stone White** (#eef1f5, #dfe5ed): day grounds.
- **Seal Navy** (#12264a) and **Slate** (#465877): day text and second text.
- **Old Brass** (#7a5200): gold that can be read on the day ground.

### Named Rules
**The Golden Wall Rule.** Only the champions stand on a golden ground (#e2b04a), the same by day and in the evening.
**The One Gold Button Rule.** One gold colour leads one way: through the doors. The button of the first screen moves into the menu once the visitor scrolls on (into the bar on a wide screen, under the thumb on a phone). Only the route to the school in the contacts is gold besides it. Everything else that can be pressed is a line, an underline or a picture.

## Typography

**Display Font:** Fira Sans Extra Condensed 800, cut to the letters of three alphabets ("Fira XC").
**Body Font:** Golos Text, variable 400 to 700.

### Hierarchy
- **Name** (800, set so that both lines end at the same edge): the first screen only.
- **Display** (800, clamp(54px, 9.4vw, 144px), 0.9): one word or two at the top of a section, in capitals.
- **Statement** (800, clamp(34px, 3.9vw, 66px), 1.04): the facts about the school, in sentence case.
- **Headline** (800, clamp(30px, 2.9vw, 46px), 0.98): people, events.
- **Body** (400, 17px, 1.55, at most 38em).
- **Label** (600, 15px): menus, buttons, links.

### Named Rules
**The Marks Rule.** Tajik letters carry marks above and below, so their headings get a line height of 0.98 and room inside the clip.

## Layout

One column of at most 88rem with side gaps of clamp(20px, 3.4vw, 56px). Breakpoints at 640 and 900 px, a separate layout for a phone on its side. Sections breathe with 68 to 124 px above and below. The first screen is sticky and 270svh long: scrolling walks the camera to the stairs. On a phone the menu stands under the thumb and appears after the first screen.

## Elevation & Depth

No shadows. Depth comes from two grounds per time of day, from sections that slide over one another and from the photographs themselves.

### Named Rules
**The Flat Panel Rule.** Lines are 1.5 to 2 px in the line colour; a box never stands inside another box.

## Shapes

Square corners for photographs and panels, 6 px for buttons, a full circle for round buttons and the seal, the entrance arch for portraits (50% 50% 0 0 / 40% 40% 0 0) and for the edges between sections.

## Components

### Buttons
The gold button is 60 px high with the small door drawn on it. Hover opens the door leaves and lightens the gold, press shrinks it to 0.965, focus shows a 3 px ring in the mark colour.

### Links
Bold text over a 2 px line; the line draws back on hover and the arrow moves up.

### From morning to evening
One wide picture of the front, eight renders of one day laid over one another. The gold sun under it moves along the path it really has over Dushanbe on 22 September; the light on the school, the clock and one line of text follow. Let go behind 17:45, the sun turns the whole page to evening. Works with a finger on the sun, a finger on the picture, the mouse and the arrow keys.

### Portraits
The principal's arch stands on the name, three lines, each as wide as the column, the last in the mark colour. Deputies have a small arch with the name beside it, turned round for every second one on a phone. All portraits share a calm navy ground; the ground is quietened by hand, the person stays exactly as photographed.

### Photographs
On a phone, news and champions run from edge to edge. On wider screens they stand in the column. They uncover from below and drift a little inside the frame while the page scrolls.

### Windows for rooms
The front of the school in lines of light, one window for each of the 65 rooms. The windows light up one after another; the pointer turns a light off and on.

### Doors
Two navy leaves with a gold edge. They open the page, close when the visitor goes in and open again in the hall. The seal stands on them while something loads.

## Do's and Don'ts

### Do:
- **Do** keep the building free: name, phrase, button and the controls of the walk stand beside or under the picture.
- **Do** use each photo once; put the place without a photo rather than a repeat.
- **Do** keep text at 4.5:1 or better on both grounds.
- **Do** give everything that moves an end and a still version for `prefers-reduced-motion`.

### Don't:
- **Don't** retouch faces or use posters that a neural network has made. Hair, ears and earrings belong to the person: a quiet ground must not eat them.
- **Don't** bring back the cards "hall / second floor / corridor / yard" or a list of model files as a block of its own.
- **Don't** add a second gold button, a shadow, a gradient on text or an icon card.
- **Don't** write a number, name or award that has no source.
