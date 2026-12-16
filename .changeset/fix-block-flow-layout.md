---
'@ankhorage/rules-design': patch
---

Stop projecting the initial computed `flex-direction: row` of block containers as a horizontal layout, and stop turning measured capture geometry of flow containers into fixed width and height. Flex alignment and direction remain for genuine flex containers, grid alignment is unchanged, and measured image or video size is preserved.
