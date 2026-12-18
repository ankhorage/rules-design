---
'@ankhorage/rules-design': minor
---

Project responsive website layout evidence through the canonical responsive ZORA props. Authored `width`, `minWidth`, `maxWidth`, `flex` and gap values, including `var()` resolutions and their media conditions from Scraper 0.8.0, are placed on the Surface breakpoints `base`, `sm`, `md`, `lg` and `xl` for View, Card and Image. Scalar props stay scalar, the Elementor 1025px/1024px split is aligned to `lg`, and every other condition Surface cannot express leaves the prop absent. Updates `@ankhorage/zora` to 33.2.0.
