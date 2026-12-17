---
'@ankhorage/rules-design': patch
---

Project backgrounds, pixel sizes and bounds, flex shares, gaps, and image fit and aspect ratio from the observation's source-authored evidence. A background is retained only when its origin is explicit, so equal colors no longer remove an explicit surface and transparent, theme-dependent, and unknown origins stay absent. Conditional, relative, and unknown authored values are never replaced by computed or measured values. Requires `@ankhorage/contracts` 29.11.0.
