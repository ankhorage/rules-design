import { expect, test } from 'bun:test';

import { authoredNode, authoredValue } from '../../../test/fixtures/websiteAuthoredLayout';

import { recognizeWebsiteStructureProps } from './recognizeWebsiteStructureProps.js';
import { websiteStructureAuthoredMargin } from './websiteStructureAuthoredMargin.js';
import { websiteStructureLayoutProps } from './websiteStructureLayoutProps.js';

const declared = (value: string, condition: null | string = null) =>
  ({ condition, status: 'authored', value }) as never;

test('keeps authored placement literals and drops conditional or unsupported ones', () => {
  expect(
    websiteStructureAuthoredMargin({
      margin: {
        bottom: declared('0'),
        left: declared('auto'),
        right: declared('5%'),
        top: declared('2em'),
      },
    } as never),
  ).toEqual({ bottom: '0px', left: 'auto', right: '5%' });
  expect(
    websiteStructureAuthoredMargin({
      margin: {
        bottom: { status: 'unknown' },
        left: declared('auto', '(max-width: 767px)'),
        right: declared('calc(1px + 1%)'),
        top: { status: 'unknown' },
      },
    } as never),
  ).toEqual({});
  expect(websiteStructureAuthoredMargin(undefined)).toEqual({});
});

test('records authored auto margins and never pins them with an inline computed margin', () => {
  const zero = { bottom: '0px', left: '0px', right: '0px', top: '0px' };
  const node = authoredNode({ margin: zero }, {});
  const centred = {
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      authored: observation.authored && {
        ...observation.authored,
        margin: {
          bottom: authoredValue('0'),
          left: authoredValue('auto'),
          right: authoredValue('auto'),
          top: authoredValue('0'),
        },
      },
    })),
  };

  expect(
    recognizeWebsiteStructureProps(centred).find(({ name }) => name === 'margin')?.value,
  ).toEqual({ bottom: '0px', left: 'auto', right: 'auto', top: '0px' });
  expect(websiteStructureLayoutProps(centred)).not.toHaveProperty('m');
  expect(websiteStructureLayoutProps(node)).toHaveProperty('m', '0px');
});
