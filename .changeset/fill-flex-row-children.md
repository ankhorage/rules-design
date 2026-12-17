---
'@ankhorage/rules-design': patch
---

Keep full-width layout in the website recognition. A column flex container no longer projects a cross-axis `align` that every measured child's full width makes inert, since that alignment shrinks such children to their content width in a renderer. The only in-flow child of a flex row that spans the row's measured content width keeps its share as `flex: 1`.
