---
'@ankhorage/rules-design': patch
---

Retain authored foreground-origin evidence as a `foregroundOrigin` recognition design property, so
explicit, inherited, theme and unknown origins stay distinct from each other, from absent evidence
and from the computed foreground paint. Requires `@ankhorage/contracts@30.1.0`.
