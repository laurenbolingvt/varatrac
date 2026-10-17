# Sticker ID convention
- Root: `<svg id="sticker-name" viewBox="0 0 120 120">`
- `#fills`: all colorable shapes (default #FFFFFF)
  - `#zone-1`, `#zone-2`, `#zone-3`: one group per mood color. Each path inside is named `zone-N-part`.
  - 3 moods: fill zone-1, zone-2, zone-3 separately. 2 moods: color zone-1, and zone-2 + zone-3 together. 1 mood: color all three.
  - `#extras`: shapes outside the mood zones (stem, handle, clouds); leave white or style freely.
- `#details`: stroke-only lines (ribs, veins, highlights, eyes). Never filled.
- Strokes: 4px on fillable shapes, 3px on details, #2C2C2C, round caps and joins.
