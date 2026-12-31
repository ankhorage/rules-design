---
'@ankhorage/rules-design': minor
---

Evaluate geometry, density, interaction targets and container fit against an explicit trusted
`DesignGeometryPolicy` (`createDesignRuleProvider({ geometry })`). Adds seven catalog rules,
role-keyed typography pairs (`visualRoles`), effective hit bounds for
`design.responsive.touch-target`, and lets the trusted spacing scale replace adapter-supplied
spacing expectations. Rules without policy or complete evidence report `INCOMPLETE`. Adopts the
latest published Ankhorage packages and the current Devtools repository policy.
