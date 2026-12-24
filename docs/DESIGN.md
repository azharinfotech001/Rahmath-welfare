# Design direction and system

Status: Phase 1 draft. The palette and tagline come from spec section 1 and are fixed. Everything else here is a proposal for the society's review.

## Direction: "the public register"

- **Purpose.** The public site explains who the society is, how interest-free welfare support and member contributions work, and how to join or donate. Its job is to earn trust before anyone hands over money or personal details.
- **Audience.** Members and families in Karimnagar, many on affordable Android phones and slow mobile data, some with limited reading or technical confidence. They read English, Urdu or Telugu. Donors and partners also check the society's credibility.
- **Tone.** Calm, civic and plain-spoken, like a well-kept public notice board or ledger, not a fundraising advert. Restraint signals honesty: no countdowns, no urgency banners, no stock photos of people the society has not helped.
- **Memorable detail: transparency is visible.** Any fact the society has not yet confirmed is shown as a "To be confirmed" marker: a dashed gold border on navy, or a dashed slate border on light backgrounds. Nothing is quietly invented. A thin gold rule above section headings is the one decorative motif, and it echoes a ledger line.
- **Constraints.** WCAG 2.2 AA; right-to-left Urdu; three scripts; mobile-first at 360 px; no third-party scripts or font requests at runtime; Lighthouse mobile performance of 90 or more.

## Colour

| Token                | Value   | Use                                                       |
| -------------------- | ------- | --------------------------------------------------------- |
| `emerald`            | #075E45 | Primary actions, links, active states                     |
| `navy`               | #102A43 | Body text, header and footer bands                        |
| `gold`               | #D4AF6A | Accent rules, focus ring on navy, text **only on navy**   |
| `off-white`          | #F8FAF8 | Page background                                           |
| `white`              | #FFFFFF | Raised surfaces (cards, form fields)                      |
| `slate` (derived)    | #486581 | Secondary text, captions                                  |
| `line` (derived)     | #D9E2EC | Borders and dividers; never text                          |

The only approved text pairs are the ones in `packages/shared/src/design/tokens.ts`, and a test checks each of them reaches at least 4.5:1. Gold on white is about 2.1:1, so it is never used for text, icons or focus rings on light backgrounds. The focus ring is emerald on light surfaces and gold on navy, and both reach 3:1 against their background (WCAG 1.4.11 and 2.4.13).

Meaning is never carried by colour alone: placeholder markers have a text label, and errors have an icon and text.

## Typography

All fonts are self-hosted through `next/font`, so no request goes to a font CDN at runtime.

| Script  | Headings           | Body              | Notes                                                       |
| ------- | ------------------ | ----------------- | ----------------------------------------------------------- |
| Latin   | Noto Serif         | Noto Sans         | The serif headings give the register feel                   |
| Urdu    | Noto Nastaliq Urdu | Noto Naskh Arabic | Nastaliq needs about 1.9 line height; Naskh is used for body because it stays legible at small sizes |
| Telugu  | Noto Sans Telugu   | Noto Sans Telugu  | Taller glyphs; line height 1.7                              |

- The scale is fluid, from 16 px body text at 360 px up to 18 px on desktop. Headings use a 1.25 ratio and are capped, so the h1 never forces horizontal scrolling at 360 px in any script.
- Digits are Western in every language (ADR-0006), including in Urdu.
- Line length is limited to about 70 characters.

## Space, shape and motion

- Spacing is on a 4 px base: 4, 8, 12, 16, 24, 32, 48 and 64.
- Corner radius is 6 px on controls and 10 px on cards. Pills are not used for buttons.
- Touch targets are at least 44 × 44 px, above the WCAG 2.2 minimum of 24 px, because many users are on small phones.
- Layout uses logical properties only (`margin-inline-start`, `text-align: start`), so Urdu mirrors with no separate stylesheet.
- Motion is limited to short colour and opacity transitions (150 ms). Content does not animate on scroll, and `prefers-reduced-motion` turns transitions off.
- There is no dark mode in Phase 1. Its token structure allows one to be added later.

## Content states (public site)

| State      | Applies? | Behaviour                                                                                           |
| ---------- | -------- | --------------------------------------------------------------------------------------------------- |
| Loading    | Yes      | Pages are statically rendered, so there is no loading spinner. The language switcher keeps its layout while the next page loads. |
| Empty      | Yes      | Sections with no confirmed content (for example impact numbers or committee members) show a "To be confirmed" marker and a short explanation, never an empty grid. |
| Partial    | Yes      | Verified facts are shown, and each unverified field is marked individually.                         |
| Error      | Yes      | The 404 and error pages are translated and give a way back to the home page and the contact page.   |
| Success    | No       | Phase 1 has no form submissions: registration and donations are not open yet, and the pages say so. |
| Permission | No       | The public site has no sign-in. The member and admin portals arrive in later phases.                |

## Target viewports

360 × 800 (affordable Android), 390 × 844, 768 × 1024 and 1440 × 900. Playwright captures each target viewport for the rendered finish gate.
