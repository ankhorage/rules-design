---
'@ankhorage/rules-design': minor
---

Project a component color (`bg`, `borderColor`, `Icon` and `Divider` `color`) only when every viewport
of the observed state and color scheme proves the same value. Differing viewports leave the prop
absent instead of taking the first one, and are kept per viewport as
`unresolved:<state>:<viewport>:viewport-color:<prop>` recognition properties. Color props accept no
breakpoint values.

Consume ZORA 35.1.0 component metadata and Contracts 30.3.0.
