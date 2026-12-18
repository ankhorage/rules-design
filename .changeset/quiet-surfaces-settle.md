---
'@ankhorage/rules-design': patch
---

Project backgrounds, pixel and percentage sizes and bounds, flex shares, gaps, and image fit and proportion from the observation's source-authored evidence. A background is retained only when its origin is explicit, so equal colors no longer remove an explicit surface and transparent, theme-dependent, and unknown origins stay absent. An image whose authored height is `auto` keeps its measured width-to-height proportion instead of a frozen pixel height, unless its box was constrained away from the authored size. Conditional, relative, and unknown authored values such as `var(--width)` are never replaced by computed or measured values. Requires `@ankhorage/contracts` 29.11.0 and `@ankhorage/zora` 33.1.4.
