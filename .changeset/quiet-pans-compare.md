---
'@ankhorage/rules-design': minor
---

Project a component color (`bg`, `borderColor`, `Icon` and `Divider` `color`) only when every viewport
and emulated color scheme of the observed state proves the same value. Differing observations leave
the prop absent instead of taking one of them, and are kept as
`unresolved:<state>:<viewport>:viewport-color:<prop>` or `...:scheme-color:<prop>` recognition
properties with their color scheme and origin. Color props accept no breakpoint values.

`Divider` `color`, `thickness` and `orientation` are proven independently, so a differing or
unprovable color no longer removes the other two. Explicitly transparent `Divider` colors are kept
literally instead of being dropped.

A computed `borderColor` or `Icon` `color` observed under only one color scheme is not projected when
its own authored declaration depends on the scheme (`prefers-color-scheme` or `light-dark()`).

Consume ZORA 35.1.0 component metadata and Contracts 30.3.0.
