# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Parents who choose a school in Dushanbe, pupils and their families, teachers and the administration of the gymnasium. Most of them open the site on a phone, often from the link in the gymnasium's Instagram profile. They read Russian, Tajik or English.

## Product Purpose

The public site of the state gymnasium named after Asadullo Gulomov (Гимназия имени Асадулло Гуломова), Dushanbe, Mirzo Tursunzade St. 76. A visitor sees the real building, walks inside, learns who leads the school, what happened there lately and how to find it. Success: a parent who has never been there knows what the school looks like, where it stands and whom to ask.

## Positioning

The visitor can walk into this very building in the browser: the front, the yard, the hall with the staircase, the second floor and the corridor are modelled from the opening video and photographs.

## Operating Context

Static page on GitHub Pages, served straight from `master`. News lives in the gymnasium's Instagram (@gym.asadullo.gulomov); the site links to the posts it quotes.

## Capabilities and Constraints

- HTML, CSS and JavaScript without a build step; Three.js. Free tools and services only.
- Three languages (ru, tj, en) and two times of day (light theme: midday, dark theme: blue hour).
- Rules of the owner are in `CLAUDE.md`: faces are never altered, every photo appears once, no invented numbers, names or awards.
- The inside is reconstructed from video frames; rooms that were not filmed are not shown, and the page says that the inner layout is conditional.

## Brand Commitments

- Name and seal of the gymnasium (`originals/logo.jpg`), navy and gold.
- Rejected by the owner: fairy-tale and cartoon looks, a flag stripe on top, small decorations, recognisable children on the main picture, cranes and unfinished houses behind the school, the group photo of teachers with hands on hearts.

## Evidence on Hand

- Opening on 20 August 2021 with 52 classrooms, 13 subject rooms, a library of 10 thousand books, a sports hall, an assembly hall for 110 and a canteen for 210 people; teaching in Tajik and Russian (Asia-Plus, 20.08.2021).
- People, events and awards only from captions of the gymnasium's own posts (links are on the page).
- Not on hand, not to be invented: phone, e-mail, admission dates, number of pupils and teachers, exam results.

## Accessibility & Inclusion

WCAG 2.2 AA: contrast, keyboard, visible focus, `prefers-reduced-motion`. Weak phones get still renders of the same model instead of live 3D.
