import type { SerializableValue } from '@ankhorage/contracts';
import type {
  WebsiteMediaReference,
  WebsiteMissingValue,
  WebsiteObservationProvenance,
} from '@ankhorage/contracts/website';

/*** Identifies one observed DOM node within the page that owns its local source reference. */
export interface WebsiteDesignSourceReference {
  readonly pageId: string;
  readonly sourceRef: string;
}

/*** Describes one exact observed design value without assigning a quality verdict. */
export interface WebsiteDesignPropertyObservation {
  readonly name: string;
  readonly pageId: string;
  readonly provenance: WebsiteObservationProvenance;
  readonly sourceRef: string;
  readonly stateId: string;
  readonly value: SerializableValue;
  readonly viewportId: string;
}

/*** Retains an unavailable observation instead of substituting or silently omitting design evidence. */
export interface WebsiteDesignUnresolvedObservation {
  readonly kind: 'animation-evidence' | 'computed-css' | 'geometry';
  readonly missing: WebsiteMissingValue;
  readonly pageId: string;
  readonly provenance: WebsiteObservationProvenance;
  readonly sourceRef: string;
  readonly stateId: string;
  readonly viewportId: string;
  readonly subject?: string;
}

/*** Groups all factual design observations for one stable observed DOM node. */
export interface WebsiteDesignNodeRecognition {
  readonly accessibility: readonly WebsiteDesignPropertyObservation[];
  readonly animation: readonly WebsiteDesignPropertyObservation[];
  readonly colors: readonly WebsiteDesignPropertyObservation[];
  readonly layout: readonly WebsiteDesignPropertyObservation[];
  readonly media: readonly WebsiteMediaReference[];
  readonly pageId: string;
  readonly responsive: readonly WebsiteDesignPropertyObservation[];
  readonly sourceRef: string;
  readonly typography: readonly WebsiteDesignPropertyObservation[];
  readonly unresolved: readonly WebsiteDesignUnresolvedObservation[];
}

/*** Records a repeated observed value as a reusable token candidate without inventing a role. */
export interface WebsiteDesignTokenCandidate {
  readonly confidence: number;
  readonly inferredRole: null;
  readonly kind: 'color' | 'radius' | 'shadow' | 'spacing' | 'typography';
  readonly originalValues: readonly string[];
  readonly property: string;
  readonly sourceRefs: readonly WebsiteDesignSourceReference[];
  readonly value: string;
}

/*** Provides the factual design-property contribution for later website recognition assembly. */
export interface WebsiteDesignRecognition {
  readonly nodes: readonly WebsiteDesignNodeRecognition[];
  readonly tokenCandidates: readonly WebsiteDesignTokenCandidate[];
}
