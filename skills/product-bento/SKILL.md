---
name: product-bento
description: "Build a bento grid that sells a product with its real UI: takes pages, screens and components and frames each one in a cell, whole or cropped with a fade, live or still. Use when asked for a bento, a feature grid, a product showcase or 'show the product on the landing', when turning screenshots, app pages or components into marketing cells, or when an existing bento looks generic, cramped, cut off or empty. Not for dashboards or card grids inside an app."
---

# Product Bento

The product is the illustration. Every cell shows one real piece of it, framed so a visitor gets the point in a second. The work is choosing what to show and where to cut it; the grid is the easy part.

Work in this order. Do not write markup before step 3 is filled in.

## 1. Collect the pieces

Look at the product before deciding anything: open its pages, read its components, check whether the project already has a bento, a fade utility, a card, motion tokens. Those win over the ones here.

A folder of images: make a contact sheet and look at all of it. A URL with a parameter: confirm the parameter really changes the screen.

List every candidate with its **focal point**: the one element that proves the claim (a total, a chart's last stretch, a highlighted row, an open menu). A piece with no focal point is decoration. Drop it.

**Then test its shape.** Photograph the candidates, put them on one contact sheet and shrink each to 120px wide, where no text can be read. Keep the ones you still tell apart: bars, a photo, a video track, chat bubbles, a calendar, a keypad, a menu open over a picture. Drop the ones that turn into grey lines: a checklist of steps, a text field over a list of titles, a paragraph with underlines. They may prove the claim and work perfectly, and the cell still looks dull, because a visitor sees the shape before reading a word.

A text piece gets in only if something in the product gives it a shape: files, avatars, a thumbnail, a chart beside it. Allow one per bento. If a claim only has text pieces, change the claim. Choose from the whole product, not only from the folder whose name matches the topic.

A command menu at rest is only a list of labels: show it with a query typed and real results, or leave it out. A price with a stepper is a line of text in an empty cell.

Never draw UI the product does not have, and never use an icon in a circle, a 3D shape or an abstract gradient as a cell's picture. A visitor who buys because of a cell must find that screen inside.

Read the content of each piece too. Discard a screen with a typo, an impossible date, a sum that does not add up, another language or someone else's brand, or fix it at the source, and tell the owner what you found.

## 2. Live, still, or both

For each piece:

```
Can the page import the real component?
├── No (other codebase, native app, only images or a URL) → STILL
└── Yes
    ├── Is it an editor, map or 3D view that would slow the landing? → STILL
    ├── Is it a whole page? → STILL, or an APP WINDOW if the owner asked for interactive
    └── Otherwise → LIVE
        └── Does one touch prove the claim, in place, with no explanation?
            (change a quantity and the total follows, hover a week and the headline reads it)
            ├── Yes → INTERACTIVE
            └── No  → LIVE but `inert`
```

If the owner said interactive or not interactive, that settles it. If they asked for a mix, the page is one still in the lead cell and the components around it are live.

- **Interactive** means every visible control works. One dead button teaches the visitor that the rest is fake. Remove controls you will not wire.
- **Cells may share one state** when the claim is that the parts fit together: approve in one, the total moves in another. Each cell still confirms the change inside itself, because on a phone the other one is off screen.
- **At rest it looks ready.** No disabled primary button, no empty form as the first impression: start from the state with the most to show.
- **`inert`**, not only `pointer-events: none`: otherwise the keyboard walks through controls that do nothing. The caption then carries the meaning for screen readers.
- **Stills** come from `scripts/shoot.mjs`, at 2x the size they are displayed, one per theme the product has. Never photograph a loading state. If the owner's files are smaller than 2x, look for a larger original (a web build, Storybook, a demo route you can shoot), otherwise show them at 1:1 at most, and say so in the report. Never pass off a redraw as the product.

```sh
node <skill>/scripts/shoot.mjs http://localhost:3000/orders --out public/bento/orders-dark.webp --theme dark
node <skill>/scripts/shoot.mjs <url> --out cart.webp --selector "[data-slot=cart]" --click "button.add"
```

Look at every still before using it: right theme all over, data loaded, every chart drawn (an empty gap where the bars go passes the checker), no floating chat or dev button. `--theme` sets `prefers-color-scheme` and `localStorage.theme`; a site that switches another way needs its own URL parameter, `--storage` or `--click`.

## 3. Fill in the plan

Write this table and show it to the owner with the result. It is the design; the code only carries it out.

| Cell | Claim (what the visitor gets) | Piece | Focal point | Frame | Fade | Span | Live? |
| --- | --- | --- | --- | --- | --- | --- | --- |

Then check it:

- **3 to 6 cells.** More becomes a catalog nobody reads; split it by topic with tabs instead.
- **One claim per cell, no claim twice.** If two cells need the same sentence, cut one.
- **The strongest claim takes the widest cell, top left.** That is where reading starts.
- **Neighbours differ** in kind of content (page, chart, list, form, object) or in frame. Two adjacent cells that match in both read as one.
- **One world.** The same company, people, currency and dates in every cell, and sums that add up. Visitors check the arithmetic without meaning to, and one wrong total makes all of it look mocked. Pin "now" to a fixed date so nothing drifts or breaks hydration.

## 4. Choose the frame

Walk this for every cell. Code for each is in [references/frames.md](references/frames.md).

```
Is the claim "there are many of these"? → CASCADE: 2 or 3 pages, stepped
Is it a phone screen?                   → PHONE: the screen without the phone
Is it a figure with no surface of its own
(a donut, a line chart, a logo)?        → BARE: straight on the cell
Is it a page?
├── still → CROP: zoomed in, starting past the sidebar and top bar
└── live  → APP WINDOW: a sidebar and one or two working pages
Is it a component?
├── Would hiding its lower or right part destroy the claim (a total at the bottom,
│   a price beside its button)? → WHOLE: standing alone, no fade
└── Otherwise → BLEED: natural size, anchored top left, running off the cell
```

**BLEED is the default for a component, live or not.** An interactive piece bleeds too: its working controls sit in the solid part and its passive rest (older rows, more products, later hours) runs off. A bento where everything fits its box looks like a dashboard; running off the edge is what says there is more product than this.

**Count before going on:** at least half the cells run off an edge, one or two are WHOLE. If you have three WHOLE, give one a longer piece: more rows, a second component beside it.

Rules for all of them:

- **Natural width, then cut.** Give the piece the width it was designed for and let the cell crop it. Squeezed into the cell it wraps, truncates and stops looking like the product. A still may scale down to the legibility floor; a live component never does.
- **Fill the stage.** The piece reaches at least three quarters of the way down. A small form floating in a tall cell looks unfinished: show it larger or give it a shorter row, and if it still does not fill, choose another piece. Do not spread it out with gaps. A list always gets more rows than fit, so it leaves through the bottom fade.
- **One inset, 32px (24px on phones),** from the cell's edge to the piece on every side it does not run off. The caption uses the same left edge. When a borderless screenshot carries its own padding, measure to its content, not to the image. This shared line is what makes different pieces look like one set.
- **The piece's own text never sits right above the caption.** A headline and a paragraph at the bottom of the picture, then the title and sentence of the cell, read as two captions. Cut the piece before its copy and let the caption say it.
- **A bento is a picture first.** One idea per cell with fewer, bigger things: three chat bubbles, not seven. Take out whatever the claim does not need, even if the real screen has it.
- **Crops start past the app's own chrome.** A sliver of sidebar or a second rounded corner inside the frame reads as a mistake.
- **Legibility floor:** the focal point's text displays at 13px or more, everything else at 8px or more. A 1440px page therefore goes no smaller than 832px wide in a cascade, and a crop goes as small as its text allows: photograph the page at a narrower `--width` rather than shrinking a wide one.
- **Separate from the ground.** Check every surface inside the piece against the cell's color: a grey bubble or chip on a grey cell disappears. Change the cell's ground, not the product's.
- **One cell may take the brand color as its ground,** never two: it gives the grid a second landing point after the lead. The piece on it keeps its own surface, and the caption keeps a contrast of 4.5:1.
- **A quiet edge:** 1px ring at 8% of the foreground. At 15% you see the boxes before the product.

## 5. Cut it

A fade says "it goes on". Use it only where something does.

```
Does the piece run off this edge?
├── No → no fade on this edge
└── Yes
    ├── Would the cut go through text or a control? → fade
    ├── Is the newest or key data on this edge (the right end of a chart)? → keep it inside, no fade
    └── Only surface or image crosses it → a clean cut is fine
```

Then place the cut:

- Copy [assets/bento.css](assets/bento.css) and set `data-fade="b"`, `"r"` or `"br"` on the stage. It is a mask, so it works on any ground and in both themes; a gradient painted on top needs the exact ground color and blocks clicks.
- The ramp is eased. A linear one shows a line where it starts.
- **Bands:** 35% of the stage at the bottom, 45% on the right when it fades both ways. Shorter looks like a rendering fault, longer eats the product.
- **The focal point sits entirely in the solid part.** So do prices, totals and primary actions. If the fade reaches them, make the stage taller or move the piece; do not shorten the band. On phones, where the stage is narrow, set `--bento-fade-r: 0%` when the piece no longer runs off to the right. When two pieces share a stage and only one runs off, put `data-fade` on a wrapper around that piece instead of the stage.
- **Fade only downwards when the piece keeps values or controls on its right side,** as live lists and tables do; fit its width to the stage. Fade right when what leaves is more of the same: columns, days, cards.

**Noise:** none by default. It lowers the contrast of small text and makes real UI look like a render. The one use is a soft gradient wider than 300px that shows bands: put `.bento-noise` on that gradient at 4%, under the product, never over it.

## 6. Build the grid

- **Surface:** separate cards (16px gap, 16px radius) when each cell stands alone; one frame split by hairlines when the cells are parts of one topic. Never both.
- **Spans:** 6 columns, `4+2` then `2+2+2`; 5 columns, `3+2` then `2+3`; or, when a piece is portrait (a phone, a long form, a feed), 3 columns with that piece two rows tall.
- **Seams:** the seam between columns must not line up from row to row, unless the row has thirds.
- **Stage and caption are separate boxes.** The stage takes the free height and does not grow with its content (`contain: size`, or a fixed height); the caption sits below it. That is what keeps the titles of a row on one line. Give captions the same number of lines per row (`min-height` of two lines), or a longer one moves its title.
- **Heights:** one stage height per row, set by the row's focal points: stage height = bottom of the lowest focal point ÷ 0.65 when it fades. Usually 350px for a wide cell with one figure, 420 to 480px when it holds a header and a chart, 380 to 440px for narrow ones, up to 560px for portrait pieces.
- **Between 768 and 1200px** the desktop spans are too narrow: go to 2 columns, with the lead cell across both. Check the columns in the picture: in Tailwind v4 a `min-[1200px]:` can lose to `md:`; `min-[75rem]:` does not.
- **Caption:** title of 1 to 6 words, one sentence under 90 characters, naming something visible in the picture. Below the stage; above it only when the pieces run off the bottom of the cell. Same position in every cell. No icon, eyebrow or "Learn more".
- **A cell that is not a link does not react.** No lift, no glow, no arrow: they promise a click. Hover belongs to the live piece inside.
- **Phones:** one column. Whole pieces get their own height; bleeds and crops get a stage tall enough for their focal point to end in the solid 65%, usually 300 to 420px. A wide still that loses its point needs a second one shot at `--width 390`, swapped with `<picture>`.
- **A bento of one theme on a site with two:** menus and tooltips open in a portal outside the section, so give them the theme too: the component's container prop, or the theme class on the portal's root. Then read how the project defines `dark:`. If it matches any `.dark` ancestor, a light wrapper on a dark page still gets the dark styles, and the theme has to be set on the root while the page is open. Load the page in the opposite theme, open a menu and look.

## 7. Look at it

Mark the parts so the checker can find them: `data-bento` on the root, `data-bento-cell`, `data-bento-stage`, `data-bento-caption` in each cell, `data-bento-focal` on the focal point (for a still, on an empty box positioned exactly over it).

```sh
node <skill>/scripts/check.mjs http://localhost:3000/page --out .bento-check
```

It measures at 1440, 1024, 768 and 390px, writes a picture of each and reports faded focal points, text cut by a hard edge, half-empty stages, captions out of line, soft images, overflow and dead controls. Fix every FAIL. Judge every WARN. On a dev server run it twice after adding classes: the first load can arrive before their CSS and report faults that are not there. Use `--hide` for the site's header or cookie bar and `--click` to photograph another state.

It cannot see inside a still and it runs with reduced motion: half-cut icons, slivers and motion are yours to check.

Then open the pictures and answer, cell by cell:

1. Shrink the whole bento to 300px wide. Can you still tell every cell from the others? A cell that is only grey lines gets another piece.
2. Cover the caption. Is the claim still visible? If not, the piece or the crop is wrong.
3. Does the eye land on the focal point first?
4. Does anything look like an accident: a half word, a stray corner, an empty third of a stage?
5. Squint at the whole. Is there one clear lead cell, or is it wallpaper?
6. Look at every state you built, at 1440 and 390: menus open, after the click, the error.

Fix and run again until there is nothing to say. Use the live cells yourself, by mouse and by keyboard. Finish with the plan table, the pictures and anything you left out and why.
