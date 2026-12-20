import { expect, test } from 'bun:test';

import { layoutNode, mediaOf } from '../../../test/fixtures/websiteAuthoredLayout';

import { websiteStructureLayoutProps } from './websiteStructureLayoutProps.ts';

test('does not retain a first viewport scalar when responsive authored evidence is incomplete', () => {
  const base = layoutNode(
    { display: 'flex', flexDirection: 'row', flexWrap: 'nowrap' },
    { height: 100, width: 300 },
  );
  const [observation] = base.observations;
  if (observation.css === null || observation.rect === null)
    throw new Error('Fixture observation must carry CSS and geometry.');
  const mobileObservation: typeof observation = {
    ...observation,
    css: { ...observation.css, flexDirection: 'column', flexWrap: 'wrap' },
    rect: { ...observation.rect, height: 200, width: 100 },
    viewportId: 'mobile',
  };
  const image = {
    ...base,
    media: mediaOf('image'),
    observations: [observation, mobileObservation],
  };

  const props = websiteStructureLayoutProps(image);

  expect(props).not.toHaveProperty('direction');
  expect(props).not.toHaveProperty('wrap');
  expect(props).not.toHaveProperty('width');
  expect(props).not.toHaveProperty('height');
});
