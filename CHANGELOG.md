# Changelog

## 0.28.0

### Minor Changes

- 9cc4c40: Add `resolveDesignGeometryPolicy(theme)` on `@ankhorage/rules-design/geometry`, which resolves the geometry policy from the published
  ZORA theme API and applies the Rules-Design-owned measurement tolerance. Update ZORA to 36.17.1
  and Contracts to 31.17.1.

## 0.27.0

### Minor Changes

- e090a61: Evaluate geometry, density, interaction targets and container fit against an explicit trusted
  `DesignGeometryPolicy` (`createDesignRuleProvider({ geometry })`). Adds seven catalog rules,
  role-keyed typography pairs (`visualRoles`), effective hit bounds for
  `design.responsive.touch-target`, and lets the trusted spacing scale replace adapter-supplied
  spacing expectations. Rules without policy or complete evidence report `INCOMPLETE`. Adopts the
  latest published Ankhorage packages and the current Devtools repository policy.

## 0.26.1

### Patch Changes

- 357272d: Accept viewport containing blocks outside the captured body descendant node collection.

## 0.26.0

### Minor Changes

- 570b8d0: Retain verified opened mobile navigation measurements in page recognition results.

## 0.25.4

### Patch Changes

- ae51820: Update the exact ZORA dependency to the verified 36.10.7 release.

## 0.25.3

### Patch Changes

- 4c7ce0c: Retain observed light and dark source color evidence and render source-proven heading links through canonical ZORA children.

## 0.25.2

### Patch Changes

- fd4f401: Keep the observed ProgressBar height, track border width and inside-label typography as recognition evidence.

## 0.25.1

### Patch Changes

- 7a0a0ae: Align the published Recognition owner contract with ZORA 36.9.2.

## 0.25.0

### Minor Changes

- 7bba3b4: Project formatted heading text as ordered `Text` children, and preserve visual link children in
  their source-proven leading or trailing slots.
- 8d1888c: Identify the painted fill of a full progressbar, and keep the source position of an inside progressbar label as evidence.

### Patch Changes

- da7dcfa: Keep an authored divider color, including a resolved `var()` color, unless it is proven to depend on the color scheme.
- 2513c8c: Recognition no longer draws source subtrees which no capture displays, including elements hidden
  through an ancestor. Their text, links and media stay in the UI tree behind `View.when: false`; only
  subtrees without any of these are omitted. Tab panels stay under the control of `Tabs`, and
  button-styled links keep their destination.

## 0.24.0

### Minor Changes

- eedecb9: Project a theme background or divider color only when its own color-scheme verdict is `invariant`; the document-wide `colorScheme.variants` list no longer decides it. Foreground origins keep their verdict verbatim. Requires Contracts 31.2.0.

## 0.23.0

### Minor Changes

- 196d7d0: Recognition projects a source-proven CSS background image onto `View.backgroundLayers`, including its intrinsic size and position. Requires ZORA 36.2.1.

## 0.22.0

### Minor Changes

- ac2f920: Project `ProgressBar.animated` only when the source fill declares a width, transform or keyframe motion and was observed moving. Keep the source fill and track paints as evidence of `color` and `trackColor`, which name theme colors that a captured paint does not prove. Requires ZORA 36.1.0.

## 0.21.1

### Patch Changes

- 8d7a4c7: A button hidden by `display: none` in every captured viewport and state no longer appears as a visible empty View. It stays as source evidence; buttons shown anywhere are unchanged.

## 0.21.0

### Minor Changes

- 0e13167: Keep authored `auto`, percentage and length margins instead of the captured pixel margins.

## 0.20.2

### Patch Changes

- d22d623: Recognize a progressbar's inside label when `aria-valuetext` announces it and its fill structure wraps it, even while the animated fill still measures zero wide. The label is emitted once, as `ProgressBar` `label` with `labelPlacement: 'inside'`.

## 0.20.1

### Patch Changes

- 8505cbf: Keep authored layout bounds of migrated sources: `max-width: min(100%, x)`, a constant `calc((a - b) * p%)` width, and a border authored on the top edge only (`borderTopColor`, `borderTopWidth`).

## 0.20.0

### Minor Changes

- acba698: Project a component color (`bg`, `borderColor`, `Icon` and `Divider` `color`) only when every viewport
  and emulated color scheme of the observed state proves the same value. Differing observations leave
  the prop absent instead of taking one of them, and are kept as
  `unresolved:<state>:<viewport>:viewport-color:<prop>` or `...:scheme-color:<prop>` recognition
  properties with their color scheme and origin. Color props accept no breakpoint values.

  `Divider` `color`, `thickness` and `orientation` are proven independently, so a differing or
  unprovable color no longer removes the other two. Explicitly transparent `Divider` colors are kept
  literally instead of being dropped.

  A computed `borderColor` or `Icon` `color` observed under only one color scheme is not projected when
  its own authored declaration depends on the scheme (`prefers-color-scheme` or `light-dark()`).

  Consume ZORA 36.0.0 component metadata and Contracts 31.0.0.

## 0.19.0

### Minor Changes

- f814d57: Consume the canonical ZORA 35.0.1 component metadata and Contracts 30.2.0.

  Projected values are validated against the published `colorDomain`, element, item, field and
  discriminated schemas. Observed paint literals are never emitted as color roles, and swatch
  references are never emitted because factual recognition holds no color definitions. Observed
  colors stay available in the recognized node properties. `Grid`, `Tabs`, `TabPanel` and `Button`
  now receive the box paint props their published interface declares, while a `Divider` line is not
  painted a second time as a box border.

## 0.18.8

### Patch Changes

- 22d2972: Retain authored foreground-origin evidence as a `foregroundOrigin` recognition design property, so
  explicit, inherited, theme and unknown origins stay distinct from each other, from absent evidence
  and from the computed foreground paint. Requires `@ankhorage/contracts@30.1.0`.

## 0.18.7

### Patch Changes

- a1b61c2: Preserve authored responsive widths including `auto`, `flexBasis`/`flexGrow`/`flexShrink`, equal
  Grid columns, and container controls only where the flex or grid layout is active. Requires
  `@ankhorage/zora@34.1.1` and `@ankhorage/contracts@30.1.0`.

## 0.18.6

### Patch Changes

- 0b1f012: Preserve canonical progress, nested link labels, and inline-link recognition evidence. A progressbar
  label measured inside its progressbar is now emitted through the `ProgressBar` `label` and
  `labelPlacement` properties published by `@ankhorage/zora@34.1.1`; upgrade Contracts to 30.1.0.

## 0.18.5

### Patch Changes

- 465a33d: Retain source-qualified current-page navigation background and text-decoration evidence.

## 0.18.4

### Patch Changes

- a62efdd: Retain verified source-linked FontGlyph descendants when text projections cannot represent them.

## 0.18.3

### Patch Changes

- 088c7a8: Retain source-bound current-page navigation colors in website recognition.

## 0.18.2

### Patch Changes

- 1f4f316: Preserve authored responsive flex layout baselines and standard only screen conditions.

## 0.18.1

### Patch Changes

- 6add930: Preserve responsive layout and verified font glyph evidence.

## 0.18.0

### Minor Changes

- 8c6c7d8: Project verified website font glyph evidence to canonical ZORA FontGlyph nodes without replacing semantic text or unverified sources.

## 0.17.2

### Patch Changes

- 869de03: Project source-authored divider side borders onto canonical ZORA props without inventing fallback colors.

## 0.17.1

### Patch Changes

- 716480d: Preserve source-backed responsive layout, theme color, typography, and semantic content evidence in website recognition.

## 0.17.0

### Minor Changes

- 73108b9: Project published authored website style evidence into canonical responsive View and Divider props while preserving theme-dependent Card backgrounds and source-linked SVG Icon references.

## 0.16.1

### Patch Changes

- 02faf82: Preserve evidenced website component contracts for skip links, typography, cards, dividers, and icons.

## 0.16.0

### Minor Changes

- 035bea8: Project responsive website layout evidence through the canonical responsive ZORA props. Authored `width`, `minWidth`, `maxWidth`, `flex` and gap values, including `var()` resolutions and their media conditions from Scraper 0.8.0, are placed on the Surface breakpoints `base`, `sm`, `md`, `lg` and `xl` for View, Card and Image. Scalar props stay scalar, the Elementor 1025px/1024px split is aligned to `lg`, and every other condition Surface cannot express leaves the prop absent. Updates `@ankhorage/zora` to 33.2.0.

## 0.15.0

### Minor Changes

- a162ba4: Project unconditional authored image `max-width` values, including percentages, through the canonical ZORA `Image.maxWidth` property published in ZORA 33.1.5. Conditional values remain unprojected.

## 0.14.0

### Minor Changes

- 9f4bfc6: Project proven `var()` resolutions of authored layout declarations (`WebsiteAuthoredValue.resolved`) through the canonical ZORA width, min/max-width, flex and gap props, and update `@ankhorage/contracts` to 29.12.0. Conditional or unproven values stay absent.

## 0.13.4

### Patch Changes

- fa1d561: Project backgrounds, pixel and percentage sizes and bounds, flex shares, gaps, and image fit and proportion from the observation's source-authored evidence. A background is retained only when its origin is explicit, so equal colors no longer remove an explicit surface and transparent, theme-dependent, and unknown origins stay absent. An image whose authored height is `auto` keeps its measured width-to-height proportion instead of a frozen pixel height, unless its box was constrained away from the authored size. Conditional, relative, and unknown authored values such as `var(--width)` are never replaced by computed or measured values. Requires `@ankhorage/contracts` 29.11.0 and `@ankhorage/zora` 33.1.4.

## 0.13.3

### Patch Changes

- 444f782: Recognize a measured leading hidden same-document link when one semantic content landmark is available but the source fragment id is absent.

## 0.13.2

### Patch Changes

- 3a6c890: Project observed Card background colors through the canonical Card.bg property.

## 0.13.1

### Patch Changes

- 9bf8300: Keep full-width layout in the website recognition. A column flex container no longer projects a cross-axis `align` that every measured child's full width makes inert, since that alignment shrinks such children to their content width in a renderer. The only in-flow child of a flex row that spans the row's measured content width keeps its share as `flex: 1`.
- ec4645b: Verify hidden skip links without a scraper-observed focus state, and keep header and footer ownership independent of entrance-animation samples. Closes #80.

## 0.13.0

### Minor Changes

- ea2993d: Produce verified, page-local skip-link recognition evidence from website observations.

## 0.12.4

### Patch Changes

- 3682393: Preserve evidence-backed flex and grid layout in the initial website recognition. Computed `gap`
  shorthands are split into axis-specific `rowGap`/`columnGap` (`colGap` for Grid) instead of passing
  non-scalar strings, flex containers keep `wrap`, logical `start`/`end` alignment maps to the
  canonical values, exact `flex: <n>` item shares and resolved grid column counts are retained, and
  an inert `gap` on block flow is no longer projected. Measured viewport rectangles stay out of flow
  containers.

  Not representable from the published evidence (reported on the issue): `width`/`max-width`,
  `object-fit`, natural image aspect ratio, and flex-basis/shrink values other than `flex: <n>` are
  not captured by the scraper or `@ankhorage/contracts/website`.

## 0.12.3

### Patch Changes

- e7cc088: Stop projecting the initial computed `flex-direction: row` of block containers as a horizontal layout, and stop turning measured capture geometry of flow containers into fixed width and height. Flex alignment and direction remain for genuine flex containers, grid alignment is unchanged, and measured image or video size is preserved.

## 0.12.2

### Patch Changes

- 511a61a: Preserve canonical website-recognition component identities and source content during projection.

## 0.12.1

### Patch Changes

- 0e54dd5: Correct website recognition projection for fixed computed grids, responsive layout evidence, and leaf component content.

## 0.12.0

### Minor Changes

- a5d5ae4: Recognize the canonical ZORA component vocabulary from semantic, layout, media, and composite DOM evidence.

### Patch Changes

- 87d63a9: Project evidence-backed canonical ZORA component props from website observations.

## 0.11.0

### Minor Changes

- 6e27c4b: Retain published website animation evidence in recognition output, including state-paired target CSS, pseudo-elements, availability, uncertainty, and provenance.

### Patch Changes

- 3be8856: Emit canonical ZORA UI nodes from website recognition.
- b47638c: Refresh Devtools release synchronization to the published package-status contract.

## 0.10.2

### Patch Changes

- 654f719: Emit Node-compatible relative ESM imports from the public package entrypoint.

## 0.10.1

### Patch Changes

- 086f47b: Replace Node-only Color sequence equality with the portable Utility array comparator for React Native consumers.

## 0.10.0

### Minor Changes

- d6ba244: Define versioned website Card recognition through the canonical Rules evaluator with reusable, inspectable owned-background and shadow signals. Decorative borders and radius no longer imply Cards.

## 0.9.4

### Patch Changes

- c0b4205: Recognize HTML and ARIA navigation and main landmarks as canonical website regions while retaining source-linked responsive evidence.

## 0.9.3

### Patch Changes

- 94478d7: Recognize independently visible website cards and provider-neutral CSS dividers.

## 0.9.2

### Patch Changes

- b614a47: Recognize source-grounded site header and footer evidence without asserting cross-page identity.

## 0.9.1

### Patch Changes

- 3346adc: Recognize semantic HTML landmarks and content alongside evidence-backed layout, card, and transparent-wrapper structures without losing child provenance.

## 0.9.0

### Minor Changes

- 8ed1957: Expose canonical website recognition and token inspection through the Ankh CLI provider.

## 0.8.0

### Minor Changes

- cd12383: Add the deterministic `recognizeWebsiteDocument` public recognition assembly API.

## 0.7.0

### Minor Changes

- e6da8f0: Add a pure website structure recognizer that maps observed pages to source-linked canonical UI trees.

## 0.6.0

### Minor Changes

- 34695ae: Add factual website design-property recognition with retained provenance and unresolved evidence.

## 0.5.0

### Minor Changes

- 9dab376: Add composable website, contact, privacy, tracking, and media assessment rules.

## 0.4.0

### Minor Changes

- 416c5b3: Register all Design rule families and the C.R.A.P. composition graph through a configured provider factory, with executable C.R.A.P. and 60-30-10 profile selection.

## 0.3.3

### Patch Changes

- 54f082b: Add the facts-backed Images and Media rule factory.
- 7132fe6: Add deterministic responsive design rules based on versioned viewport facts.

## 0.3.2

### Patch Changes

- 66a4de6: Implement Color and Tokens rules with rendered-area 60-30-10 evaluation.

## 0.3.1

### Patch Changes

- d715c7a: Fix Contrast rule evaluation to apply canonical standards to observed facts.

## 0.3.0

### Minor Changes

- c1bd0c9: Support normalized versioned facts for Typography and Heading rule evaluation.

## 0.2.2

### Patch Changes

- bc8863f: Add the published contracts and utility dependencies required by the alignment rules.

## 0.2.1

### Patch Changes

- ca19eea: Depend on the published Rules facts contract for independently owned Design rule families.

## 0.2.0

### Minor Changes

- 41ed755: Expose the reusable Design RuleSet provider through the generic Rules engine.

## 0.1.0

### Minor Changes

- 676d01f: Publish the frozen design-rule catalog and provider manifest.

All notable changes to this package will be documented in this file by the managed release workflow.
