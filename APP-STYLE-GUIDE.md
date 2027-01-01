# Ankhorage Apps — UI style guide

The common product-interface standard for Ankhorage applications. It defines how a product's approved
brand is translated into a consistent, understandable interface across desktop, tablet and mobile.
It does not establish new corporate identity or replace individual product branding.

## 1. Brand architecture

| Layer                 | Owns                                                           | Does not own                               |
| --------------------- | -------------------------------------------------------------- | ------------------------------------------ |
| Corporate identity    | Purpose, positioning, values, voice and the umbrella brand     | Component styling                          |
| Corporate design      | Approved logo, typography, corporate palette and visual assets | Individual interaction patterns            |
| Product branding      | Approved product name, logo, palette and artwork               | New UI primitives and independent UI rules |
| Product design system | Semantic roles, tokens, layouts, interaction and UI components | Product-specific brand and business logic  |

Reuse existing approved brand assets. Individual products may have different palettes; comparable
interactions must nevertheless have the same visual and semantic meaning. Do not invent a new
corporate palette, font or logo in an app. Record missing brand decisions as open decisions.

The design character is clear, composed and restrained. Contrast, repetition, alignment and proximity
make related controls and information recognizable. Visual emphasis serves the task; unnecessary
badges, panels, ornament and copy do not compete with it.

## 2. Color and emphasis

Define an intentional palette using the existing theme's semantic color roles and swatch steps.
The current palette roles are primary, secondary, tertiary, quaternary and neutral. Use those roles
rather than disconnected hex values in application components. A role identifies a purpose; a variant selects the corresponding presentation from the theme. Neither a descriptive
color adjective nor a custom saturation adjustment is another role or variant.

| Purpose                   | Application                                                            |
| ------------------------- | ---------------------------------------------------------------------- |
| Primary                   | The dominant action and principal interactive emphasis                 |
| Secondary                 | Complementary brand emphasis and subordinate actions                   |
| Tertiary or quaternary    | Meaningful additional emphasis when the product actually needs it      |
| Neutral and surface roles | Content backgrounds, content text, borders and other structural roles  |
| Semantic feedback roles   | Actual success, warning, error and other supported feedback purposes   |
| Navigation theme mappings | Navigation background and foreground, selection and interaction states |

Accent describes a design purpose, not an additional ZORA color role. Map a deliberate accent to an
existing appropriate palette role.

A navigation background may independently map to a product's secondary color while primary actions use
its primary color. Alternatively, one shared brand hue can serve both purposes if the tone relationships
and visual hierarchy support it. More colors are not inherently better. A predominantly neutral content
surface with a coherent action color and optional complementary navigation color is a valid composition.
There is no mandatory color count or area ratio; the existing `design.60-30-10` profile is advisory.

**Social Media Manager example:** Blue is the intended primary action color; the existing violet is the
secondary brand and vertical navigation color. The content remains predominantly neutral. This is a
product direction, not the universal Ankhorage palette. Exact blue swatches and mode-specific
navigation mappings belong to the product's approved theme configuration
([Templates #1868](https://github.com/ankhorage/templates/issues/1868)).

### Action hierarchy

- Use a solid primary button for the main action. Its fill, text and semantic border come from the
  existing theme recipe. The border delineates the control without unnecessary decoration.
- Use secondary, soft or outline treatments for supporting actions as their context requires. A
  `soft` variant is intentionally lower emphasis; it does not mean a weakly chosen primary color.
- Use ghost treatment for low-emphasis actions. Avoid a screen full of equally prominent actions.
- Express disabled, selected, hover, pressed and focus states through the canonical state recipes,
  keeping geometry stable and the intended interaction understandable.

### Foreground contrast

Use semantic text/foreground roles resolved against the actual background. The action-fill swatch of a
named role is not automatically an appropriate text color. Respect explicit swatch selections and
intended inverted surfaces rather than adding local text-color overrides.

Use WCAG 2.2 Level AA as the contrast baseline:

- Normal text: at least 4.5:1.
- Large text: at least 3:1, applying WCAG's definition of large text rather than guessing from the
  apparent screenshot size.
- Non-text information required to identify an active control or understand a meaningful graphic:
  at least 3:1 against adjacent colors, where the criterion applies.

Evaluate the effective foreground/background combination in light, dark and inverted contexts,
including composition with overlays and artwork. Supporting text must still be readable. Do not
round a measured ratio upwards to pass a threshold. Text, icons and states must convey the meaning
of information, not only its color.

## 3. Typography, geometry and spacing

- Use the canonical heading, body and supporting-text scales, weights, line heights and spacing.
  Semantic heading level and visual size are separate decisions. The screen title identifies the
  current context; subordinate descriptions clarify actual content or an action.
- Use the existing ZORA/Surface spacing, component-size, radius, target and density recipes. Use
  available container width and the appropriate density and input mode rather than arbitrary
  per-app pixel adjustments or device-name heuristics.
- Related content and its action share one coherent group. Align equivalent content and controls on
  common axes; provide room between distinct groups and within controls.
- Cards represent meaningful standalone content containers. Do not wrap ordinary list rows, labels
  or controls in repeated Cards merely to create space, borders or visual hierarchy.
- Shared styling must preserve text wrapping, meaningful reading order and non-overlapping input
  targets as the available width changes. Reuse responsive composition and geometry rather than
  hardcoding separately styled desktop and mobile screens.

`resolveZoraGeometryPolicy` is the source of trusted geometry values through
`@ankhorage/zora/theme`; Rules-Design evaluates their observed application. The existing
`resolveDesignGeometryPolicy` adds measurement tolerance rather than a competing geometry scale.

## 4. Navigation and surfaces

Use the released Navigator and ZORA navigation components. On a compact layout, appropriately scoped
root navigation may use bottom navigation; on a medium layout a navigation rail; on an expanded
layout a sidebar. Choose placements using the existing responsive navigation policy and current
available space. Retain consistent route hierarchy and affordances across placements.

The navigation theme mapping determines the background, readable foreground and interaction states.
A sidebar or rail may use the approved product artwork as a decorative background. Keep gradients,
images and overlays subordinate to navigation labels, brand and selected state. Do not make
artwork a click target; avoid an unnecessary image on bottom navigation. Use an appropriate
background fallback if artwork is unavailable.

The content header belongs to its actual surface: a readable title, meaningful back affordance and
only relevant actions. A low-contrast header is a foreground resolution defect, not an additional
brand color.

## 5. Action patterns

Choose the control by the interaction, not by decoration.

| Situation                                           | Recommended control or arrangement                       |
| --------------------------------------------------- | -------------------------------------------------------- |
| Submit a complete multi-field form                  | Primary Button below the complete form                   |
| An action directly associated with one input        | Input and related action grouped on the same visual axis |
| One direct action                                   | Standard Button                                          |
| Choose from alternatives without a dominant default | MenuButton                                               |
| Dominant direct action plus related alternatives    | SplitButton                                              |
| Per-object action or status                         | Action in the corresponding ListItem                     |
| Immediately change a binary setting                 | Switch in the corresponding ListItem                     |

On narrow layouts an input/action group may wrap or stack where required; preserve its association
and sufficient space for independent controls. A split button is not a generic substitute for a
form action or selector.

A SplitButton has a recognizable outer boundary and a vertical divider or semantic swatch
distinction between its two segments. The primary label executes its dominant action directly;
the secondary segment opens the related menu. Both targets are independently operable and have
appropriate accessible names and interaction feedback. Do not duplicate the dominant action
inside its menu. A MenuButton opens alternatives and does not imply a default operation.

## 6. Lists and per-row status

Use one semantic List with a consistent ListItem. Surface owns its native-backed rendering; apps
and authoring tools consume the corresponding ZORA public API. `FlatList` and `SectionList` are
implementation choices for flat or sectioned data, not separate visual design systems. Do not build
an additional private list component for settings, connections or simple enumerations.

A row consists of an optional leading visual, primary text, optional supporting text and an
optional trailing element. For a two-line row the leading visual should occupy approximately
the height of its text block, balanced against the row padding and sufficient space before text.
Keep primary and supporting text aligned; align trailing controls consistently. Use shared token
geometry and adapt to content wrapping. Separation or grouping may use a lightweight divider or
section heading without default card chrome, shadow or an outer border around every item.

| Row purpose                | Trailing element                                    |
| -------------------------- | --------------------------------------------------- |
| Read-only information      | None, text value or meaningful status               |
| Navigation to another view | Directional affordance, with a clear row activation |
| Immediate binary setting   | Switch with the actual current value                |
| Object-specific operation  | Button for the available operation                  |
| Connection                 | Current status and valid action, such as Connect    |

Rows may present a related status and action together. A static row is not implicitly interactive.
Do not nest independent tap or focus targets in another interactive hit area; a row with a switch
or button must not accidentally trigger navigation when the trailing control is used.

Use section headings to group settings such as General and Notifications, or other meaningful
categories. A list is an ordered data collection. Preserve input order by default; request optional
stable locale-aware sorting when a logical alphabetic or numerical order helps the user. For grouped
lists, preserve section order and grouping unless explicitly requested otherwise. Sort source
items, not rendered children, and retain their stable identities. Keep changing status and item
state in authoritative data, not ephemeral virtualized rows. Avoid same-axis nested scrolling that
defeats the native list's virtualization. Preserve supported list capabilities such as refresh
or loading further data as required by the actual task.

### Connections and empty states

A connections view should show one row per actual provider/account presentation with a meaningful
status and the corresponding action. Do not interpret unknown or loading state as disconnected.
Connected, pending and disconnected rows must reflect authoritative state; show only operations
valid for that state. An icon and color can reinforce a readable status but cannot substitute for it.

A selection-details view is useful only when there is a meaningful choice and detail content.
When there is no selectable object, avoid a blank or explanatory card for a nonexistent interaction;
show the actual list, empty state and next useful operation. A global technical status-check action
does not substitute for current row status. If an authorization flow genuinely needs action from the
user, expose it where it is relevant without weakening security or hiding its actual state.

## 7. Media

Reuse approved product artwork, illustrations and logos before creating new ones. Choose purposeful
image placement, aspect ratio and focal point; decorate only when supporting the brand and task
hierarchy. In decorative navigation artwork, preserve labels and interaction-state visibility
across modes and responsive placements. Keep decorative images distinct from meaningful content
images and their text alternatives.

## Ownership and applicability

| Repository                 | Responsibility                                                  |
| -------------------------- | --------------------------------------------------------------- |
| Rules-Design               | This guide, declarative policy and evidence-backed design rules |
| Surface                    | Reusable UI primitives, rendering and semantic recipes          |
| ZORA                       | Public app design-system API and manifest authoring             |
| Contracts and Runtime      | Portable data and binding semantics and their execution         |
| Navigator                  | Navigation composition and rendering                            |
| Templates and applications | Product themes, approved imagery and functional composition     |

Apply this guide using the published owner APIs. The List, split/menu-button and vertical navigation
artwork targets are introduced through the associated implementation issues; the guide is not a
claim that all releases already support them. Existing owner issues carry the concrete rollout work.
Do not add an application-local component workaround to duplicate an unreleased shared primitive.

Existing Rules-Design policies already cover relevant design facts: color roles, theme coverage,
foreground/background contrast, typography, spacing and proximity, alignment, component geometry,
density, target separation, reflow, list semantics, status feedback and media overlays. Their
evidence definitions and trusted policies remain the authority for executable rule evaluation.
This guide interprets the product design intent without adding speculative checks or asserting
compliance where evidence is absent.

## References

- [WCAG 2.2: Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum)
  and [Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast).
- [Fluent 2: Button usage](https://fluent2.microsoft.design/components/web/react/core/button/usage)
  for the distinction between standard, menu and split buttons.
- [Material Design 3: Lists](https://m3.material.io/components/lists/overview) and
  [Navigation rail](https://m3.material.io/components/navigation-rail/specs) for consistent row
  structure and navigation state.
- React Native: [FlatList](https://reactnative.dev/docs/flatlist) and
  [SectionList](https://reactnative.dev/docs/sectionlist), including virtualization and state
  implications.
- [Official Expo native UI skill](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-native-ui)
  as platform design guidance, not a second runtime component system.
