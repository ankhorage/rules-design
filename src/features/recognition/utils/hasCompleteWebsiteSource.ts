import { isRecord } from '@ankhorage/utility/object';

/*** Checks the producer metadata every canonical website document must carry. */
export function hasCompleteWebsiteSource(value: unknown): boolean {
  return (
    isRecord(value) &&
    [value.crawlerId, value.crawlerVersion, value.crawlId].every(
      (field) => typeof field === 'string' && field.length > 0,
    ) &&
    (value.revision === null || typeof value.revision === 'string')
  );
}
