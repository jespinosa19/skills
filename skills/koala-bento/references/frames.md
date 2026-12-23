# Frames

Tailwind for brevity; the numbers matter, not the syntax. `ring` is the project's 8% foreground stroke.

## The cell

```tsx
<div data-bento className="grid grid-cols-1 gap-4 md:grid-cols-2 min-[75rem]:grid-cols-6">
  <article data-bento-cell className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/8 md:col-span-2 min-[75rem]:col-span-4">
    <div data-bento-stage data-fade="br" className="relative flex-1 overflow-clip [contain:size]">
      {piece}
    </div>
    <div data-bento-caption className="flex flex-col gap-1 p-6 md:px-8 md:pb-8">
      <h3>Title</h3>
      <p>One sentence.</p>
    </div>
  </article>
</div>
```

`overflow-clip`, not `hidden`: a hidden box still scrolls when a control inside takes focus, and the crop jumps.

Stages keep 1px of room for the piece's ring: a piece flush with the clipping edge loses its outline.

`contain: size` stops a tall piece from stretching its row. It also means the stage has no height of its own, so the cell needs `min-h` (or the stage a fixed height). For a WHOLE piece on a phone, drop the containment so the cell grows to fit.

One frame instead of cards: `gap-px` on the grid, `outline outline-foreground/8` on each cell, and radius, ring and `overflow-hidden` on the root. Each cell draws its own hairline, so an empty track never shows as a grey block.

## WHOLE

```tsx
<div data-bento-stage className="flex h-88 items-start justify-center p-8">
  <Approval className="w-full" />
</div>
```

Top-aligned when its neighbours start at the top, so the row shares a line; centered only for an object with no surface of its own. Whole does not mean small: the piece fills the stage's width up to its own maximum.

## BLEED

```tsx
<div data-bento-stage data-fade="br" className="relative flex-1 overflow-hidden [contain:size]">
  <div className="w-[440px] pt-8 pl-8"><Inbox /></div>
</div>
```

The width is the component's own, a little more than the cell's. Anchor top left, because that is where UI keeps its title and first rows. Anchor to another corner only when the focal point lives there.

A chart that must keep its right end: run the card past the cell by 40px and pad the plot by the same amount inside, with `data-fade="b"`. The card bleeds, the last data point stays.

Interactive: controls first, history after. An approval card with its button in the solid part and last week's approvals leaving through the fade; a cart whose lines work and whose totals run off. Give the piece a `min-height` taller than the stage, so a search with one result does not leave the fade on nothing, and make the rows inside the fade `inert`.

Two components side by side: 16px between them, the focal one first, the second one leaving through the fade.

## CROP

Crop the file, then size it as a share of the stage. A cut placed in a gap then stays in the gap at every width; fixed rems move it onto a letter as soon as the cell changes.

```tsx
<div data-bento-stage data-fade="b" className="relative h-88 overflow-hidden [container-type:size]">
  <div className="absolute top-8 left-8 w-[118cqw] overflow-hidden rounded-md ring-1 ring-foreground/8">
    <img src="billing-dark.webp" alt="Billing settings" className="w-full" />
  </div>
</div>
```

Leave the sidebar and the top bar out of the file (`--selector` on the content area, or crop it). Check that the still is taller than the stage at every width, or the fade falls on nothing. To let the page run off to the right and keep the last bar of its chart, photograph it with extra padding on the right: the surface is cut, the data stays. Zoom steps for a 1440px page: 832px (overview), 1024px (one area), 1152px (one panel).

## CASCADE

```tsx
{pages.map((page, i) => (
  <div className="absolute w-[52rem] overflow-hidden rounded-md shadow-2xl ring-1 ring-foreground/8"
       style={{ top: `${2 + i * 3}rem`, left: `calc(2rem + ${i * 20}%)` }}>
    <img src={page.src} alt={page.alt} />
  </div>
))}
```

2 or 3 pages, never 4. Each step shows the title of the page behind: that strip is what says "many". The best page goes in front. Bottom fade only; the right edge is a clean cut. This is the only frame that casts a shadow, because it is the only one with layers.

## BARE

A chart, donut or list drawn straight on the cell, no card around it. A card inside a card with the same ground adds a box and says nothing. Center it with at least 32px of air. A paragraph as the piece is set in `cqw` (about 8cqw, 1.5 line height) so it fills the stage at every width.

## PHONE

The screen without the phone: no device frame, no status bar, no home indicator. Those repeat in every cell and turn a product into a gallery of mobiles.

Pick the part of the screen that proves the claim and show it at 90% of its real size or more (75% between 768 and 1200px). Small pieces go larger than real: chat bubbles and short lists at 110 to 125%, with fewer of them. Then vary the ground, or five cropped screens look like one long form:

- **On the cell:** the screen's ground and the cell's are the same color, so its controls sit straight on the cell. For keypads, amounts, code inputs, chats.
- **As a sheet:** rounded top corners, 1px ring, rising from the bottom edge of the cell and cut by it. For bottom sheets, calendars, anything with a photo. Two sheets rise to different heights, 48px apart, side by side with 16px between. On a phone they overlap, the second over the first, as in the app itself.
- **Tall:** one screen from its title to its main button, in a cell two rows tall or beside a lead cell of the same height. Whole. Use it once.

A set of 4 or 5 phone cells uses all three. At least one carries a photo or a strong color, and it leads.

## APP WINDOW

A working miniature of the app: its real sidebar with 2 or 3 items that open real pages, in one surface with a 1px ring. Each page holds one main figure and one thing under it that leaves through the fade. No row of small stat cards, no sorting, no toolbar: at this size, detail reads as a heavy screenshot instead of a picture. The lead cell, never a small one. Natural size, bleeding at the bottom or right; the sidebar and the page's main figure stay solid. On phones the sidebar becomes a row of tabs or goes away.

## Quiet until touched

For a bento where all cells are live and compete: stages rest at 80% opacity and go to 100% on hover or `:focus-within`, 200ms ease-out. Never on stills, because nothing answers.
