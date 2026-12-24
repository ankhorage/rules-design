---
'@ankhorage/rules-design': minor
---

Consume the canonical ZORA 35.0.1 component metadata and Contracts 30.2.0.

Projected values are validated against the published `colorDomain`, element, item, field and
discriminated schemas. Observed paint literals are never emitted as color roles, and swatch
references are never emitted because factual recognition holds no color definitions. Observed
colors stay available in the recognized node properties. `Grid`, `Tabs`, `TabPanel` and `Button`
now receive the box paint props their published interface declares, while a `Divider` line is not
painted a second time as a box border.
