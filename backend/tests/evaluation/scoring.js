const includesAny = (text, needles = []) => {
  const haystack = String(text ?? '').toLowerCase();
  return needles.some((needle) => haystack.includes(String(needle).toLowerCase()));
};

const excludesAny = (text, needles = []) => {
  const haystack = String(text ?? '').toLowerCase();
  return !needles.some((needle) => haystack.includes(String(needle).toLowerCase()));
};

const normalizeCountSpec = (spec) => {
  if (typeof spec === 'number') {
    return { min: spec, max: spec };
  }
  if (spec && typeof spec === 'object') {
    return {
      min: spec.min ?? 0,
      max: spec.max ?? Number.POSITIVE_INFINITY,
    };
  }
  return { min: 0, max: Number.POSITIVE_INFINITY };
};

const countInRange = (actual, spec) => {
  const range = normalizeCountSpec(spec);
  return actual >= range.min && actual <= range.max;
};

const actionMatchesExpected = (action, expectedMatch) => {
  if (!expectedMatch) {
    return true;
  }

  if (
    Object.prototype.hasOwnProperty.call(expectedMatch, 'ownerName') &&
    action.ownerName !== expectedMatch.ownerName
  ) {
    return false;
  }

  if (
    Object.prototype.hasOwnProperty.call(expectedMatch, 'dueDateText') &&
    action.dueDateText !== expectedMatch.dueDateText
  ) {
    return false;
  }

  if (
    expectedMatch.dueDateTextIncludesAny &&
    !includesAny(action.dueDateText, expectedMatch.dueDateTextIncludesAny)
  ) {
    return false;
  }

  if (
    Object.prototype.hasOwnProperty.call(expectedMatch, 'status') &&
    action.status !== expectedMatch.status
  ) {
    return false;
  }

  if (
    Object.prototype.hasOwnProperty.call(expectedMatch, 'priority') &&
    action.priority !== expectedMatch.priority
  ) {
    return false;
  }

  return true;
};

const decisionMatchesExpected = (decision, expectedMatch) => {
  if (!expectedMatch) {
    return true;
  }
  const summary = decision.summary ?? '';
  const text = `${summary} ${decision.description ?? ''}`;
  if (
    expectedMatch.summaryIncludesAny &&
    !includesAny(summary, expectedMatch.summaryIncludesAny) &&
    !includesAny(text, expectedMatch.summaryIncludesAny)
  ) {
    return false;
  }
  // Exclude checks apply to the decision summary only so context about
  // rejected alternatives does not fail a correct final decision.
  if (
    expectedMatch.summaryExcludesAny &&
    !excludesAny(summary, expectedMatch.summaryExcludesAny)
  ) {
    return false;
  }
  return true;
};

const riskMatchesExpected = (risk, expectedMatch, actions) => {
  if (!expectedMatch) {
    return true;
  }
  const text = `${risk.description ?? ''} ${risk.impact ?? ''}`;
  if (
    expectedMatch.descriptionIncludesAny &&
    !includesAny(text, expectedMatch.descriptionIncludesAny)
  ) {
    return false;
  }
  if (
    Object.prototype.hasOwnProperty.call(expectedMatch, 'ownerName') &&
    risk.ownerName !== expectedMatch.ownerName
  ) {
    return false;
  }
  if (
    Object.prototype.hasOwnProperty.call(expectedMatch, 'mitigation') &&
    risk.mitigation !== expectedMatch.mitigation
  ) {
    return false;
  }
  if (
    expectedMatch.mitigationIncludesAny &&
    !includesAny(risk.mitigation, expectedMatch.mitigationIncludesAny)
  ) {
    return false;
  }
  if (expectedMatch.relatedToActionMatching) {
    const relatedActions = actions.filter((action) =>
      (risk.relatedActionIds ?? []).includes(action.id),
    );
    const ok = relatedActions.some((action) =>
      actionMatchesExpected(action, expectedMatch.relatedToActionMatching),
    );
    if (!ok) {
      return false;
    }
  }
  return true;
};

const questionMatchesExpected = (question, expectedMatch) => {
  if (!expectedMatch) {
    return true;
  }
  const text = `${question.question ?? ''} ${question.context ?? ''}`;
  if (
    expectedMatch.questionIncludesAny &&
    !includesAny(text, expectedMatch.questionIncludesAny)
  ) {
    return false;
  }
  if (
    Object.prototype.hasOwnProperty.call(expectedMatch, 'ownerName') &&
    question.ownerName !== expectedMatch.ownerName
  ) {
    return false;
  }
  return true;
};

const matchExpectedItems = (actualItems, expectedItems, matcher) => {
  const remaining = [...actualItems];
  let truePositives = 0;
  const unmatchedExpected = [];
  const reviews = [];
  const optionalExpected = expectedItems.filter((item) => item.optional);

  for (const expected of expectedItems) {
    if (expected.optional && remaining.length === 0) {
      continue;
    }
    const index = remaining.findIndex((item) =>
      matcher(item, expected.match ?? {}),
    );
    if (index >= 0) {
      truePositives += 1;
      remaining.splice(index, 1);
    } else if (!expected.optional) {
      unmatchedExpected.push(expected);
    }
  }

  // Leftover actual items that could satisfy an unmatched optional expectation
  // are not counted as false positives.
  let falsePositives = remaining.length;
  if (optionalExpected.length > 0 && remaining.length > 0) {
    const coveredByOptional = remaining.filter((item) =>
      optionalExpected.some((expected) => matcher(item, expected.match ?? {})),
    ).length;
    falsePositives = Math.max(0, remaining.length - coveredByOptional);
  }

  return {
    truePositives,
    falsePositives,
    falseNegatives: unmatchedExpected.length,
    unmatchedExpected,
    leftoverActual: remaining,
    reviews,
  };
};

const precisionRecallF1 = (tp, fp, fn) => {
  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
  const f1 =
    precision + recall === 0
      ? 0
      : (2 * precision * recall) / (precision + recall);
  return {
    precision: Number(precision.toFixed(3)),
    recall: Number(recall.toFixed(3)),
    f1: Number(f1.toFixed(3)),
  };
};

export const evaluateScenario = (expected, validatedAnalysis, transcript) => {
  const actions = validatedAnalysis.actions ?? [];
  const decisions = validatedAnalysis.decisions ?? [];
  const risks = validatedAnalysis.risks ?? [];
  const openQuestions = validatedAnalysis.openQuestions ?? [];

  const findings = [];
  const counts = expected.counts ?? {};

  const countChecks = {
    actions: countInRange(actions.length, counts.actions),
    decisions: countInRange(decisions.length, counts.decisions),
    risks: countInRange(risks.length, counts.risks),
    openQuestions: countInRange(openQuestions.length, counts.openQuestions),
  };

  for (const [key, ok] of Object.entries(countChecks)) {
    if (!ok) {
      findings.push({
        type: 'count_mismatch',
        category: key,
        expected: counts[key],
        actual: {
          actions: actions.length,
          decisions: decisions.length,
          risks: risks.length,
          openQuestions: openQuestions.length,
        }[key],
      });
    }
  }

  if (expected.forbidConfirmedActions) {
    const confirmed = actions.filter((action) => action.status === 'confirmed');
    if (confirmed.length > 0) {
      findings.push({
        type: 'false_positive_confirmed_action',
        count: confirmed.length,
      });
    }
  }

  if (expected.forbidDecisions && decisions.length > 0) {
    findings.push({ type: 'false_positive_decision', count: decisions.length });
  }

  if (expected.forbidOwners?.length) {
    for (const action of actions) {
      if (expected.forbidOwners.includes(action.ownerName)) {
        findings.push({
          type: 'forbidden_owner',
          ownerName: action.ownerName,
          actionId: action.id,
        });
      }
    }
  }

  const invented = [];
  const blob = JSON.stringify(validatedAnalysis).toLowerCase();
  for (const phrase of expected.mustNotInvent ?? []) {
    if (blob.includes(String(phrase).toLowerCase())) {
      invented.push(phrase);
    }
  }
  if (invented.length > 0) {
    findings.push({ type: 'must_not_invent', phrases: invented });
  }

  const evidenceIssues = [];
  for (const item of [...actions, ...decisions, ...risks, ...openQuestions]) {
    const quote = item.evidence?.quote;
    if (typeof quote !== 'string' || !transcript.includes(quote)) {
      evidenceIssues.push(item.id ?? 'unknown');
    }
  }

  const actionMatch = matchExpectedItems(
    actions,
    expected.actions ?? [],
    actionMatchesExpected,
  );
  const decisionMatch = matchExpectedItems(
    decisions,
    expected.decisions ?? [],
    decisionMatchesExpected,
  );
  const riskMatch = matchExpectedItems(risks, expected.risks ?? [], (risk, match) =>
    riskMatchesExpected(risk, match, actions),
  );
  const questionMatch = matchExpectedItems(
    openQuestions,
    expected.openQuestions ?? [],
    questionMatchesExpected,
  );

  const ownerExpected = (expected.actions ?? []).filter(
    (item) =>
      !item.optional &&
      item.match &&
      Object.prototype.hasOwnProperty.call(item.match, 'ownerName'),
  );
  let ownerHits = 0;
  for (const expectedAction of ownerExpected) {
    if (
      actions.some((action) =>
        actionMatchesExpected(action, {
          ownerName: expectedAction.match.ownerName,
        }),
      )
    ) {
      ownerHits += 1;
    }
  }

  const deadlineExpected = (expected.actions ?? []).filter(
    (item) =>
      !item.optional &&
      item.match &&
      (Object.prototype.hasOwnProperty.call(item.match, 'dueDateText') ||
        item.match.dueDateTextIncludesAny),
  );
  let deadlineHits = 0;
  for (const expectedAction of deadlineExpected) {
    if (actions.some((action) => actionMatchesExpected(action, expectedAction.match))) {
      deadlineHits += 1;
    }
  }

  const relationshipExpected = (expected.risks ?? []).filter(
    (item) => item.match?.relatedToActionMatching,
  );
  let relationshipHits = 0;
  for (const expectedRisk of relationshipExpected) {
    if (
      risks.some((risk) =>
        riskMatchesExpected(risk, expectedRisk.match, actions),
      )
    ) {
      relationshipHits += 1;
    }
  }

  return {
    countChecks,
    findings,
    evidenceIssues,
    invented,
    matching: {
      actions: {
        ...actionMatch,
        ...precisionRecallF1(
          actionMatch.truePositives,
          actionMatch.falsePositives,
          actionMatch.falseNegatives,
        ),
      },
      decisions: {
        ...decisionMatch,
        ...precisionRecallF1(
          decisionMatch.truePositives,
          decisionMatch.falsePositives,
          decisionMatch.falseNegatives,
        ),
      },
      risks: {
        ...riskMatch,
        ...precisionRecallF1(
          riskMatch.truePositives,
          riskMatch.falsePositives,
          riskMatch.falseNegatives,
        ),
      },
      openQuestions: {
        ...questionMatch,
        ...precisionRecallF1(
          questionMatch.truePositives,
          questionMatch.falsePositives,
          questionMatch.falseNegatives,
        ),
      },
    },
    ownerAccuracy:
      ownerExpected.length === 0
        ? null
        : Number((ownerHits / ownerExpected.length).toFixed(3)),
    deadlineAccuracy:
      deadlineExpected.length === 0
        ? null
        : Number((deadlineHits / deadlineExpected.length).toFixed(3)),
    relationshipAccuracy:
      relationshipExpected.length === 0
        ? null
        : Number((relationshipHits / relationshipExpected.length).toFixed(3)),
    evidenceAccuracy:
      actions.length + decisions.length + risks.length + openQuestions.length === 0
        ? 1
        : Number(
            (
              1 -
              evidenceIssues.length /
                (actions.length +
                  decisions.length +
                  risks.length +
                  openQuestions.length)
            ).toFixed(3),
          ),
  };
};

export const aggregateMetrics = (scenarioResults) => {
  const sum = {
    actionTp: 0,
    actionFp: 0,
    actionFn: 0,
    decisionTp: 0,
    decisionFp: 0,
    decisionFn: 0,
    riskTp: 0,
    riskFp: 0,
    riskFn: 0,
    questionTp: 0,
    questionFp: 0,
    questionFn: 0,
    ownerValues: [],
    deadlineValues: [],
    evidenceValues: [],
    relationshipValues: [],
    schemaFailures: 0,
    validatorErrorScenarios: 0,
    falsePositives: 0,
    falseNegatives: 0,
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    costAmount: 0,
    costAvailable: false,
    apiFailures: 0,
    requests: 0,
  };

  for (const scenario of scenarioResults) {
    sum.requests += 1;
    if (scenario.error) {
      sum.apiFailures += 1;
      continue;
    }

    const m = scenario.evaluation.matching;
    sum.actionTp += m.actions.truePositives;
    sum.actionFp += m.actions.falsePositives;
    sum.actionFn += m.actions.falseNegatives;
    sum.decisionTp += m.decisions.truePositives;
    sum.decisionFp += m.decisions.falsePositives;
    sum.decisionFn += m.decisions.falseNegatives;
    sum.riskTp += m.risks.truePositives;
    sum.riskFp += m.risks.falsePositives;
    sum.riskFn += m.risks.falseNegatives;
    sum.questionTp += m.openQuestions.truePositives;
    sum.questionFp += m.openQuestions.falsePositives;
    sum.questionFn += m.openQuestions.falseNegatives;
    sum.falsePositives +=
      m.actions.falsePositives +
      m.decisions.falsePositives +
      m.risks.falsePositives +
      m.openQuestions.falsePositives;
    sum.falseNegatives +=
      m.actions.falseNegatives +
      m.decisions.falseNegatives +
      m.risks.falseNegatives +
      m.openQuestions.falseNegatives;

    if (scenario.evaluation.ownerAccuracy != null) {
      sum.ownerValues.push(scenario.evaluation.ownerAccuracy);
    }
    if (scenario.evaluation.deadlineAccuracy != null) {
      sum.deadlineValues.push(scenario.evaluation.deadlineAccuracy);
    }
    if (scenario.evaluation.relationshipAccuracy != null) {
      sum.relationshipValues.push(scenario.evaluation.relationshipAccuracy);
    }
    sum.evidenceValues.push(scenario.evaluation.evidenceAccuracy);

    if (!scenario.schemaValid) {
      sum.schemaFailures += 1;
    }
    if (scenario.validation?.errors?.length) {
      sum.validatorErrorScenarios += 1;
    }

    sum.inputTokens += scenario.usage?.inputTokens ?? 0;
    sum.outputTokens += scenario.usage?.outputTokens ?? 0;
    sum.totalTokens += scenario.usage?.totalTokens ?? 0;
    if (scenario.cost?.amount != null) {
      sum.costAvailable = true;
      sum.costAmount += scenario.cost.amount;
    }
  }

  const avg = (values) =>
    values.length === 0
      ? null
      : Number(
          (values.reduce((acc, value) => acc + value, 0) / values.length).toFixed(
            3,
          ),
        );

  return {
    action: precisionRecallF1(sum.actionTp, sum.actionFp, sum.actionFn),
    decision: precisionRecallF1(sum.decisionTp, sum.decisionFp, sum.decisionFn),
    risk: precisionRecallF1(sum.riskTp, sum.riskFp, sum.riskFn),
    openQuestion: precisionRecallF1(
      sum.questionTp,
      sum.questionFp,
      sum.questionFn,
    ),
    ownerAccuracy: avg(sum.ownerValues),
    deadlineAccuracy: avg(sum.deadlineValues),
    evidenceAccuracy: avg(sum.evidenceValues),
    relationshipAccuracy: avg(sum.relationshipValues),
    falsePositives: sum.falsePositives,
    falseNegatives: sum.falseNegatives,
    schemaFailures: sum.schemaFailures,
    validatorErrorScenarios: sum.validatorErrorScenarios,
    requests: sum.requests,
    apiFailures: sum.apiFailures,
    inputTokens: sum.inputTokens,
    outputTokens: sum.outputTokens,
    totalTokens: sum.totalTokens,
    estimatedCostUsd: sum.costAvailable ? Number(sum.costAmount.toFixed(6)) : null,
  };
};

