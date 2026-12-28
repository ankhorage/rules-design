import { expect, test } from 'bun:test';

import type { WebsiteForegroundOrigin, WebsiteNodeObservation } from '@ankhorage/contracts/website';

import { websiteObservationDocumentFixture } from '../../../test/fixtures/websiteObservationDocument';
import type { WebsiteDesignRecognition } from '../../types/websiteDesignRecognition';
import { websiteAuthoredStyleValue } from '../../utils/websiteAuthoredStyleValue';

import { recognizeWebsiteDesignProperties } from './recognizeWebsiteDesignProperties';
import { recognizeWebsiteDocument } from './recognizeWebsiteDocument';

const theme: WebsiteForegroundOrigin = {
  declaration: {
    condition: null,
    resolved: { condition: null, status: 'resolved', value: '#c00' },
    status: 'authored',
    value: 'var(--text)',
  },
  kind: 'theme',
  reference: '--text',
};
const origins: readonly WebsiteForegroundOrigin[] = [
  { kind: 'explicit', value: 'rgb(255, 0, 0)' },
  { kind: 'inherited' },
  theme,
  { kind: 'unknown' },
];

test.each(origins)('retains $kind foreground origin without touching computed paint', (origin) => {
  const baseline = recognizeWebsiteDesignProperties(websiteObservationDocumentFixture());
  const recognition = recognizeWebsiteDesignProperties(documentWith({ '#inherited': origin }));
  const node = recognition.nodes.find((candidate) => candidate.sourceRef === '#inherited');
  const retained = node?.colors.filter((property) => property.name === 'foregroundOrigin');

  expect(retained?.length).toBeGreaterThan(0);
  expect(
    retained?.every(
      (property) =>
        JSON.stringify(property.value) === JSON.stringify(websiteAuthoredStyleValue(origin)),
    ),
  ).toBe(true);
  const otherEvidence: WebsiteDesignRecognition['nodes'] = recognition.nodes.map((candidate) => ({
    ...candidate,
    colors: candidate.colors.filter((property) => property.name !== 'foregroundOrigin'),
  }));
  expect(otherEvidence).toEqual(baseline.nodes);
  expect(recognition.tokenCandidates).toEqual(baseline.tokenCandidates);
});

test('records nothing for absent evidence, whether or not other authored facts exist', () => {
  const recognition = recognizeWebsiteDesignProperties(documentWith({ '#inherited': undefined }));

  expect(JSON.stringify(recognition)).not.toContain('foregroundOrigin');
});

test('carries foreground origin into assembled node properties', () => {
  const recognition = recognizeWebsiteDocument(documentWith({ '#inherited': theme }));
  const node = recognition.pages
    .flatMap((page) => page.nodes)
    .find((candidate) => candidate.id === JSON.stringify(['home', '#inherited']));

  expect(node?.props.find((property) => property.name === 'foregroundOrigin')?.value).toEqual(
    websiteAuthoredStyleValue(theme),
  );
});

test('keeps observed paint and its provenance where the component accepts only color roles', () => {
  const document = documentWith({ '#inherited': theme });
  const design = recognizeWebsiteDesignProperties(document);
  const observed = design.nodes
    .find((node) => node.sourceRef === '#inherited')
    ?.colors.find((property) => property.name === 'color');
  const heading = assembledHeading(theme);
  const [page] = recognizeWebsiteDocument(document).pages;

  expect(observed?.provenance).toBeDefined();
  expect(heading.props.map((property) => property.name)).toContain('color');
  expect(JSON.stringify(page.root)).not.toContain('"color"');
  expect(JSON.stringify(page.root)).not.toContain('--text');
  expect(design.tokenCandidates.map((token) => token.property)).not.toContain('foregroundOrigin');
});

test('never lends a folded wrapper origin to an owner without evidence', () => {
  const absent = assembledHeading(undefined);
  const inherited = assembledHeading({ kind: 'inherited' });

  expect(absent.sourceRefs).toContain(JSON.stringify(['home', '#wrapper']));
  expect(absent.props.map((property) => property.name)).not.toContain('foregroundOrigin');
  expect(inherited.props.find((property) => property.name === 'foregroundOrigin')?.value).toEqual({
    kind: 'inherited',
  });
});

test('keeps samples that differ only in their scheme verdict', () => {
  const dependent: WebsiteForegroundOrigin = { ...theme, scheme: { status: 'dependent' } };
  const invariant: WebsiteForegroundOrigin = { ...theme, scheme: { status: 'invariant' } };
  const document = documentWith({ '#inherited': dependent });
  const [page] = document.pages;
  const nodes = page.nodes.map((node) => ({
    ...node,
    observations:
      node.sourceRef === '#inherited'
        ? node.observations.flatMap((observation) => [
            observation,
            { ...observation, authored: authored(invariant), stateId: 'focus' },
          ])
        : node.observations,
  }));
  const states = [...page.states, { id: 'focus', name: 'Focus' }];
  const retained = recognizeWebsiteDesignProperties({
    ...document,
    pages: [{ ...page, nodes, states }],
  })
    .nodes.find((candidate) => candidate.sourceRef === '#inherited')
    ?.colors.filter((property) => property.name === 'foregroundOrigin')
    .map((property) => property.value);

  expect(retained).toContainEqual(websiteAuthoredStyleValue(dependent));
  expect(retained).toContainEqual(websiteAuthoredStyleValue(invariant));
});

test('keeps the scheme verdict of a folded wrapper beside its owner', () => {
  const dependent: WebsiteForegroundOrigin = {
    kind: 'explicit',
    scheme: { status: 'dependent' },
    value: 'red',
  };
  const origin = assembledHeading(dependent).props.find(
    (property) => property.name === 'foregroundOrigin',
  );

  expect(JSON.stringify(origin)).toContain('"scheme":{"status":"dependent"}');
  expect(JSON.stringify(origin?.originalValues)).toContain('{"kind":"explicit","value":"red"}');
});

test('retains observed scheme colors for inherited foregrounds and authored surfaces', () => {
  const scheme = {
    observed: {
      context: 'computed' as const,
      dark: 'rgb(240, 240, 240)',
      light: 'rgb(16, 16, 16)',
    },
    status: 'dependent' as const,
  };
  const document = websiteObservationDocumentFixture();
  const [page] = document.pages;
  const nodes = page.nodes.map((node) => {
    if (node.sourceRef !== '#inherited') return node;
    const background = {
      declaration: { condition: null, status: 'authored' as const, value: 'var(--surface)' },
      kind: 'theme' as const,
      reference: '--surface',
      scheme,
    };
    const foreground = { kind: 'inherited' as const, scheme };
    return {
      ...node,
      observations: node.observations.map((observation) => ({
        ...observation,
        authored: { ...authored(foreground), background },
      })),
    };
  });
  const recognition = recognizeWebsiteDocument({ ...document, pages: [{ ...page, nodes }] });
  const properties = recognition.pages[0]?.nodes.flatMap((node) => node.props) ?? [];

  expect(properties.find((property) => property.name === 'backgroundOrigin')?.value).toMatchObject({
    kind: 'theme',
    scheme,
  });
  expect(properties.find((property) => property.name === 'foregroundOrigin')?.value).toEqual({
    kind: 'inherited',
    scheme,
  });
});

/*** Assembles a heading that absorbs its explicitly colored transparent wrapper. */
function assembledHeading(foreground: undefined | WebsiteForegroundOrigin) {
  const document = websiteObservationDocumentFixture();
  const [page] = document.pages;
  const source = page.nodes.find((node) => node.sourceRef === '#inherited');
  if (source === undefined) throw new Error('Missing fixture node.');
  const textNode = (
    sourceRef: string,
    tagName: string,
    text: string,
    origin: undefined | WebsiteForegroundOrigin,
  ) => ({
    ...source,
    dom: { ...source.dom, childIndex: 20, tagName },
    observations: source.observations.map((observation) => ({
      ...observation,
      authored: authored(origin),
    })),
    sourceRef,
    textRuns: [{ end: text.length, sourceRef: `${sourceRef}:text`, start: 0, text }],
  });
  const wrapper = textNode('#wrapper', 'div', '', { kind: 'explicit', value: 'red' });
  const heading = {
    ...textNode('#heading', 'h2', 'Title', foreground),
    ancestorSourceRefs: ['#wrapper'],
    parentSourceRef: '#wrapper',
  };
  const recognition = recognizeWebsiteDocument({
    ...document,
    pages: [{ ...page, nodes: [...page.nodes, { ...wrapper, textRuns: [] }, heading] }],
  });
  const node = recognition.pages[0]?.nodes.find(
    (candidate) => candidate.id === JSON.stringify(['home', '#heading']),
  );
  if (node === undefined) throw new Error('Missing assembled heading.');
  return node;
}

/*** Adds authored evidence to the named fixture nodes, with an omitted origin left truly absent. */
function documentWith(foregrounds: Readonly<Record<string, undefined | WebsiteForegroundOrigin>>) {
  const document = websiteObservationDocumentFixture();
  return {
    ...document,
    pages: document.pages.map((page) => ({
      ...page,
      nodes: page.nodes.map((node) =>
        node.sourceRef in foregrounds
          ? {
              ...node,
              observations: node.observations.map((observation) => ({
                ...observation,
                authored: authored(foregrounds[node.sourceRef]),
              })),
            }
          : node,
      ),
    })),
  };
}

/*** Builds authored evidence whose facts other than the foreground are all unobserved. */
function authored(
  foreground: undefined | WebsiteForegroundOrigin,
): NonNullable<WebsiteNodeObservation['authored']> {
  const value = { status: 'unknown' } as const;
  return {
    background: { kind: 'unknown' },
    colorScheme: { declared: value, emulated: 'unknown', variants: null },
    divider: { color: value, style: value, width: value },
    ...(foreground === undefined ? {} : { foreground }),
    layout: {
      alignItems: value,
      aspectRatio: value,
      flexBasis: value,
      flexDirection: value,
      flexGrow: value,
      flexShrink: value,
      flexWrap: value,
      gap: value,
      gridTemplateColumns: value,
      height: value,
      justifyContent: value,
      maxWidth: value,
      minWidth: value,
      objectFit: value,
      objectPosition: value,
      width: value,
    },
  };
}
