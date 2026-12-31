/*** A measured dimension must equal `equals` or reach at least `min`, in logical units. */
export interface DesignDimensionExpectation {
  readonly equals?: number;
  readonly min?: number;
}

export type DesignDimensions = Readonly<Record<string, DesignDimensionExpectation>>;

/*** Trusted recipe of one semantic component role. */
export interface DesignComponentRecipe {
  readonly defaultSize?: string;
  readonly densities?: Readonly<
    Record<string, { readonly dimensions?: DesignDimensions; readonly size?: string }>
  >;
  readonly dimensions?: DesignDimensions;
  readonly sizes?: Readonly<Record<string, DesignDimensions>>;
}

/*** Trusted, explicitly resolved geometry policy supplied by the policy owner, never by evidence. */
export interface DesignGeometryPolicy {
  readonly components: Readonly<Record<string, DesignComponentRecipe>>;
  readonly gutters: readonly { readonly inline: number; readonly minWidth: number }[];
  readonly spacing: Readonly<Record<string, number>>;
  readonly targets: {
    readonly comfort: number;
    readonly fineComfort: number;
    readonly floor: number;
  };
  readonly tolerance: number;
  readonly version: 1;
}

export type DesignGeometryRuleId =
  | 'design.density.selection'
  | 'design.geometry.component-recipe'
  | 'design.geometry.nested-radius'
  | 'design.geometry.state-stability'
  | 'design.interaction.target-comfort'
  | 'design.interaction.target-separation'
  | 'design.responsive.container-fit';

/*** Conditions under which one subject was measured. */
export interface DesignGeometryContext {
  readonly availableWidth?: number;
  readonly density?: string;
  readonly inputMethod?: string;
}

/*** One raw measured or declared observation. It carries no expected values or verdicts. */
export interface DesignGeometryObservation {
  readonly context: DesignGeometryContext;
  readonly kind: DesignGeometryRuleId;
  readonly subjectId: string;
  readonly value: Readonly<Record<string, unknown>>;
}

export interface DesignGeometryViolation {
  readonly actual: number | string;
  readonly correction: string;
  readonly expected: number | string;
  readonly relationship: string;
}

/*** `complete` is false when evidence needed for a passing verdict is missing or ambiguous. */
export interface DesignGeometryAssessment {
  readonly complete: boolean;
  readonly violations: readonly DesignGeometryViolation[];
}
