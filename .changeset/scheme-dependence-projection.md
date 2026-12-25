---
'@ankhorage/rules-design': minor
---

Project a theme background or divider color only when its own color-scheme verdict is `invariant`; the document-wide `colorScheme.variants` list no longer decides it. Foreground origins keep their verdict verbatim. Requires Contracts 31.2.0.
