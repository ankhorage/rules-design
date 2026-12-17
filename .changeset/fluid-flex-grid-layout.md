---
'@ankhorage/rules-design': patch
---

Preserve evidence-backed flex and grid layout in the initial website recognition. Computed `gap`
shorthands are split into axis-specific `rowGap`/`columnGap` (`colGap` for Grid) instead of passing
non-scalar strings, flex containers keep `wrap`, logical `start`/`end` alignment maps to the
canonical values, exact `flex: <n>` item shares and resolved grid column counts are retained, and
an inert `gap` on block flow is no longer projected. Measured viewport rectangles stay out of flow
containers.

Not representable from the published evidence (reported on the issue): `width`/`max-width`,
`object-fit`, natural image aspect ratio, and flex-basis/shrink values other than `flex: <n>` are
not captured by the scraper or `@ankhorage/contracts/website`.
