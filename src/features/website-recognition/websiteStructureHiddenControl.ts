import type { WebsiteObservedNode, WebsitePageObservation } from '@ankhorage/contracts/website';

const BUTTON_INPUT_TYPES: ReadonlySet<string> = new Set(['button', 'image', 'reset', 'submit']);

/***
 * Identifies a button control which the source never renders: every captured viewport and state
 * computes `display: none`. A button shown anywhere stays, and a missing capture proves nothing.
 */
export function websiteStructureHiddenControl(
  node: WebsiteObservedNode,
  viewports: WebsitePageObservation['viewports'],
): boolean {
  return (
    isButtonControl(node) &&
    node.observations.length > 0 &&
    node.observations.every(
      (observation) =>
        observation.availability.status === 'available' && observation.css?.display === 'none',
    ) &&
    viewports.every(({ id }) =>
      node.observations.some((observation) => observation.viewportId === id),
    )
  );
}

/*** Matches native buttons, button-like inputs, and elements which declare the button role. */
function isButtonControl(node: WebsiteObservedNode): boolean {
  const tagName = node.dom.tagName.toLowerCase();
  const { role, type } = node.dom.attributes;
  return (
    tagName === 'button' ||
    role === 'button' ||
    (tagName === 'input' && BUTTON_INPUT_TYPES.has(String(type).toLowerCase()))
  );
}
