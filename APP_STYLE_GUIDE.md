# Ankhorage Apps Style Guide

This is the authoritative UI policy for Ankhorage apps. Product teams apply it with their approved brand assets and current published design tokens. It governs app presentation and interaction; it does not define a new corporate identity or replace a product's corporate design.

## Brand architecture and decision order

Ankhorage is the umbrella identity. An individual app may have its own name, logo, imagery, and palette. Corporate Identity defines purpose, positioning, and voice; Corporate Design supplies approved visual assets. Use the approved assets for the relevant product. If an asset or brand decision is missing, record the decision as open with its owner; do not invent a logo, font, palette, or positioning in implementation.

Resolve visual decisions in this order: approved product brand and existing assets; published palette and semantic token contracts; this guide's role and component rules; product-specific implementation. Keep product-specific values in the owning product's theme. Shared components consume semantic roles rather than product hex values.

### Color roles

Use the existing primary, secondary, tertiary, and accent palette roles and their defined swatch steps. Give each role a purpose in the product theme. Primary expresses the main action. Secondary and tertiary support subordinate actions and surfaces as approved. Accent marks deliberate highlights; it is optional. Do not add vague tokens such as `pale`, arbitrary saturation, or local hex overrides to approximate a role.

Define separate semantic tokens for `brand`, `action`, `navigation`, `status`, `surface`, `content`, and `border`. Navigation must define background, foreground, selected, hover, pressed, and focus states independently of `action.primary`; it may map to secondary swatches. Status uses meaning-specific roles and readable text, never color alone. A palette role's `base` swatch used as an action fill is not automatically a suitable foreground. Resolve each actual foreground/background pair for every state and theme.

For Social Media Manager, the stated product direction is blue primary actions and the existing purple secondary/navigation. Select approved existing swatches and verify resolved pairs. This is a product decision, not a universal Ankhorage palette.

## Design principles

1. **Clarity before decoration.** Make identity, current state, next action, and hierarchy apparent. Avoid decorative badges, copy, shadows, or containers that add no meaning.
2. **Consistent semantics.** Reuse published tokens and shared component behavior. Equal roles look and act alike across an app; distinct roles remain distinguishable.
3. **Responsive use of space.** Let content use available width, reflow with the viewport, and preserve reading and interaction order. Choose navigation form by available space and content need, not a product-specific fixed width.
4. **Visible and operable states.** Every interactive state has a clear visual treatment and accessible name. Keyboard, touch, and assistive technology users can operate the same choices.
5. **Truthful information.** Show real backend state and only actions valid for that state and the user's authorization. Decoration never substitutes for status or changes security flow.

## Foundations

### Typography and contrast

Use the canonical typography scale and semantic title, body, and supporting-content roles. Keep body text readable on its resolved surface; muted text is for supporting information and still needs sufficient contrast. Preserve semantic heading order independently of visual size. Check normal text against WCAG AA 4.5:1, large text against 3:1, and essential non-text UI against 3:1 where applicable. Evaluate effective foreground and background after transparency and layering in light, dark, inverted, and interactive states. Use explicit swatches and existing semantic diagnostics rather than guessing from role names.

### Geometry and layout

Use shared geometry, density, spacing, radius, and interaction-target tokens. Align related content and controls, group by proximity, and allow sufficient room for labels. Avoid ad hoc pixel sizes, fixed dimensions that break reflow, and cards used solely to create spacing. Header, Sidebar, and Rail are distinct navigation patterns: each uses its own navigation roles and available width. Approved artwork may decorate them only while branding, labels, focus, and interaction remain legible.

## Component rules

### Buttons and forms

- Use a solid primary button for the main action. Use secondary, soft, or outline treatment for subordinate actions and ghost treatment for low-emphasis actions. The theme supplies swatches for every state.
- Place form submission after the entire form. Align an action tied to one field with that field. Group only actions that belong to the same choice or workflow.
- A `MenuButton` presents alternatives of equal standing. A `SplitButton` has one dominant action and a related menu; both parts operate independently. Give the combined control a semantic outer border and divider with token-based swatch separation.
- Labels describe actions directly. Avoid heavy decoration and redundant badges or explanatory copy.

### Lists and rows

Use one semantic `List` with `ListItem` roles. The Surface owner selects the native or virtualized implementation. Support optional sections and optional stable, locale-aware ordering; preserve source order unless ordering was requested. Do not expose app-specific convenience list types through the shared public API.

Rows may represent navigation, an action, a switch, static information, or status. Use spacious token geometry. A leading icon is approximately the height of two content lines; align trailing controls and metadata consistently. Separators are optional. Do not add a card, shadow, or outer border by default. Avoid nested scrolling when the containing layout can scroll. Keep status and identity data authoritative rather than inferring them from row styling.

### Status and empty states

Show human-readable current status on the relevant row, with text or an accessible equivalent beyond color. Offer only contextually valid actions. An empty state explains the next real action. Do not display a detail pane implying a selection when there is no selectable object. Prefer observed state over raw technical workflow controls when the system can determine progress automatically. Preserve backend authorization, security checks, and the actual status transition.

### Media

Use approved product artwork before requesting new imagery. Layer backgrounds with semantic surface and content roles so foreground remains legible. Treat decorative media as decoration and give meaningful content media appropriate alternatives. Media does not define component behavior.

## Application and review

For each app, record the approved brand assets and the mapping from palette swatches to semantic roles in its owning theme. Review resolved light, dark, inverted, and interactive pairs; responsive layouts; component semantics; and real status behavior at the affected UI boundary. The declarative rules in this package can provide evidence for applicable checks, but a planned catalog rule is not proof that a product conforms. Product implementations and their validation belong in the owning consumer repositories.

Open decisions remain with the product or brand owner: product logos, fonts, palette swatches, artwork, voice, and any brand-specific navigation treatment not already approved. Until decided, use existing approved assets and contracts without substituting invented values.

## References

- [WCAG 2.2: Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- [WCAG 2.2: Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- [Material Design components](https://m3.material.io/components)
- [Fluent 2 components](https://fluent2.microsoft.design/components/web/react)
- [React Native accessibility](https://reactnative.dev/docs/accessibility)
