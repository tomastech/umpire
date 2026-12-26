# Illustration prompts

The three ImageGen masters and four original lane illustrations define the artwork for [the walkthrough](../walkthrough.html). Use the placement and reuse notes below for edits. Each text block preserves the original generation prompt verbatim for provenance.

## Shared direction

Use the [Ready](../../../runtime/ui/assets/ready.webp), [In progress](../../../runtime/ui/assets/in-progress.webp), [Needs Review](../../../runtime/ui/assets/code-review.webp) and [Done](../../../runtime/ui/assets/done.webp) illustrations as style references. Match flat spot-color regions, #110F0C outer contours, paper flecks and stippled shadows. Compare strokes, shadow dots and edge cutouts at equal subject scale.

Keep pink within the master's painted regions, including the tablet backdrop and roller stripe. Use amber and turquoise as flat edge accents and the specified machinery guides. Keep the return arrow, geometric marks, checks and registration targets. Add readable words, brand marks and status labels only in the walkthrough overlay.

```text
Campaign production artwork for an Umpire software commercial. Match the supplied Umpire lane artwork precisely: vintage tactile spot-color screenprint / letterpress packaging illustration, chunky carved near-black keylines, grain and finely stippled etched shadows, cobalt #014BB0, ink #110F0C, warm ivory #FEF6EB, golden yellow #FFCA07, vermilion #CF3C09 and restrained bubblegum pink #FCA1BD. Dynamic cinematic compositions; amber and turquoise are actual slivers of spot ink at rim highlights. Handsome midcentury maker's printshop, dramatic editorial poster art. No typography, words, captions, logos, UI text, lettering, labels, gradients, photorealism, neon sci-fi HUDs or watermarks.
```

## Builder atlas

Use [builder-atlas.png](builder-atlas.png) at 1448×1086. Split at x=724 and y=543 to produce four independent 724×543 cells with no gutters. Preserve the edge crops in each source. A fingertip or face may extend outside a crop, but never carry artwork across a cell boundary.

Use the desk portrait as Maya's identity reference. Match the eye, skin, wavy black hair and indigo work shirt wherever visible.

| Cell            | Source and placement                                                                                                                                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0, top left     | [Eye](eye.png) shows one right-facing eye, hair above and the nose cut by the right edge. Keep ivory bars inside the gold-rimmed iris, cobalt lashes and red background.                                                       |
| 1, top right    | [Keypress](enter.png) shows a finger entering from the upper right against blue. Keep the contact point at atlas pixel (1150, 289) for `spark()`. Place yellow rays behind the finger and expose the key's black return arrow. |
| 2, bottom left  | [Review](tablet.png) places the profile at left, hand below center and blue dot grid with four red targets at right. Keep the pink backdrop, mug above the tablet and diagonal amber bands on the glass.                       |
| 3, bottom right | [Desk](desk.png) places Maya at left, facing right with mug in hand. Keep the single monitor at right, gridded window behind the desk, hanging lamp and proof tools.                                                           |

```text
Make ONE 2-by-2 seamless uniform storyboard atlas of four matching FULL-BLEED screenprinted illustrations, 4:3 overall canvas. Four completely distinct frames with precise midpoint grid, zero gutters, zero dividing lines, no borders. Each frame is horizontal 4:3 with its important subject near its center. The SAME product builder with wavy black hair and an indigo work shirt in each frame. TOP LEFT: EXTREME macro profile of a single expressive human eye reflecting a monitor's ivory lines, cobalt eyelashes, golden rim. TOP RIGHT: low, ultra-close macro of this person's index finger physically striking a large golden mechanical Enter key on a cream and black computer keyboard, yellow starburst and directional ink streaks. BOTTOM LEFT: medium close-up of their hand actively swiping a marked proof on a cyan-blue glass tablet, steaming coffee cup behind, sliced amber reflection. BOTTOM RIGHT: calm product builder seated in profile at a broad desk with one working monitor, morning window behind and mug in hand. Use rich colored backgrounds that reach all four edges. The four subjects must stay fully inside their quadrant.
```

## Printworks

Use [printworks.png](printworks.png) at its native 1672×941. Let `plate()` fit the source into the 1920×1080 frame. Use source coordinates measured from the top left. The rails converge at (1187, 323), the origin of the opening rays in `assembly()`.

- Fill the upper left with press cylinders and gears. Place the yellow burst at the press outlet, immediately left of the four cut blocks.
- Align three ivory sheets along the center conveyor. Preserve the binder clips, red targets, blue grids, yellow guide pins and solid cyan rays.
- Place the red brayer over the pink stripe in the lower right. Angle its black handle up and right. Match the hard contact shadows beneath the blocks, press and brayer.
- Keep the rails, gears and roof trusses behind the foreground objects. Exclude people and screen UI. Apply the camera move and three moving proofs in `assembly()`.

```text
Create one exquisite wide panoramic 16:9 illustration inside an impossible mechanical software printworks. Extreme wide-angle FPV perspective dives between parallel printing presses and conveyor rails. A giant vermilion BRAYER ink roller with black handle lays a pink stripe in foreground lower right; cut blocks and 3 modular ivory interface proofs snap into position on parallel cobalt conveyor beds; turquoise/cyan beams and golden pin-registration guides connect the machines. Golden ink sparks. Show actual press hardware and rollers at large dramatic scale, strong vanishing point just right of center, cheeky graphic hard shadows, no figures. Dense dynamic foreground, crisp edges, atmospheric layered depth, finely screenprinted.
```

## Release globe

Use [release-globe.png](release-globe.png) at 1672×941. Keep the mounted halftone sphere at right and press at left. Preserve the master’s ivory land, cobalt sea, green land overprint, violet rim dots and off-black paper.

Place one browser sheet above one handset left of the globe. Carry the vermilion arcs across the globe's rim to the painted nodes. Keep the continents and device drawings fixed in the image. Apply the camera transform in `deployment()`. Animate only the four rings centered on `rolloutNodes` in source pixels, (979, 373), (1074, 536), (1284, 393) and (1463, 322).

```text
Create one wide landscape 16:9 Umpire printmaker poster illustration of an enormous rotating physical globe built as a halftone printing plate. The detailed ivory continents over cobalt seas and a few green/violet offset inks form a recognizable three-dimensional Earth, centered on the RIGHT half of the poster, with enough room around it to show its orbit. A series of warm amber nodes across continents, orbital vermilion ink streaks and a single cream web-browser proof and a mobile handset impression travel from city to city like sheets coming off a press. Deep near-black paper background, energetic perspective, rich stipple / engraved texture. No writing, letters, logos or text.
```
