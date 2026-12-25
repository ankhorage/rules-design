---
'@ankhorage/rules-design': patch
---

Recognize a progressbar's inside label when `aria-valuetext` announces it and its fill structure wraps it, even while the animated fill still measures zero wide. The label is emitted once, as `ProgressBar` `label` with `labelPlacement: 'inside'`.
