# Navigation atlas

Lossless RGBA crops from the supplied `nav-panel.png` (2172 × 724).
Coordinates are `(left, top, right, bottom)`; no background removal or recoloring.

| Piece | Source rectangle |
| --- | --- |
| medallion-normal | 0, 408, 249, 696 |
| medallion-active | 249, 408, 496, 696 |
| label-normal | 740, 424, 1005, 534 |
| label-active | 1015, 424, 1289, 534 |
| base-left | 738, 542, 990, 710 |
| base-center | 1001, 542, 1584, 710 |
| base-right | 1593, 542, 1829, 710 |

The lower atlas pieces allow each item to change state independently. Medallions,
labels and end caps retain their proportions; the center board fills the remaining
width. Transparent margins position the pin and seal. Render decorative crops
with `image-rendering: pixelated`; section photos remain smoothly sampled.
