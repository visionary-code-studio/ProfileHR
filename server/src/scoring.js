function weightedScore(dimensions, model) {
  const observed = dimensions.filter(d => Number.isFinite(d.score));
  const availableWeight = observed.reduce((sum, d) => sum + d.weight, 0);
  const totalWeight = dimensions.reduce((sum, d) => sum + d.weight, 0);
  return { model, score: availableWeight ? Math.round(observed.reduce((sum,d) => sum + d.score * d.weight,0) / availableWeight) : null, observed: observed.length, coverage: totalWeight ? Math.round(100 * availableWeight / totalWeight) : 0, confidence: !availableWeight ? 'unavailable' : availableWeight < 70 ? 'low' : 'moderate', explanation: 'Evidence presentation index, not ability or employability. Sum(score × weight) / sum(observed weights). Unavailable dimensions are excluded; confidence describes evidence coverage, not statistical certainty.', components: dimensions, missingInformation: dimensions.filter(d => d.score == null).map(d => d.label) };
}
const dimension = (label, weight, score, explanation, evidence = []) => ({ label, weight, score, explanation, evidence, missingInformation: score == null ? 'Insufficient evidence to assess this dimension.' : null });
function githubScore(repositories = []) {
  const facts = repositories.flatMap(r => r.facts || []), ids = type => facts.filter(f => f.type === type).map(f => f.id);
  const documented = repositories.filter(r => r.readmeStatus === 'available');
  const docChecks = [/install|setup|getting started/i, /usage|example/i, /architect|design/i, /test/i];
  const docs = documented.length ? Math.round(100 * documented.reduce((sum,r) => sum + docChecks.filter(re => re.test(r.readme)).length,0) / (documented.length * docChecks.length)) : null;
  return weightedScore([
    dimension('Project purpose evidence',25,ids('description').length ? 100 : null,'A repository description states its intended purpose; implementation is unverified.',ids('description')),
    dimension('Documentation presentation',25,docs,'For available READMEs only: 25 points each for setup, usage/example, architecture/design and test terms. Keywords do not verify documentation accuracy.',ids('documentation')),
    dimension('Declared technology evidence',20,ids('dependencies').length ? 100 : ids('language').length ? 50 : null,'100 for declared dependencies; 50 for language metadata alone. Neither establishes proficiency.',[...ids('dependencies'),...ids('language')]),
    dimension('Engineering explanation',15,documented.length ? (documented.some(r => /architect|trade.?off|design decision/i.test(r.readme)) ? 100 : 0) : null,'Available README discusses architecture or tradeoffs; actual engineering quality is not assessed.',ids('documentation')),
    dimension('Implementation complexity',15,null,'Requires source review and contribution verification; not inferred from repository size or popularity.')
  ],'github-evidence-v1');
}
function linkedinScore(input = {}, skills = []) {
  const supported = skills.filter(s => s.evidence.length);
  return weightedScore([
    dimension('Professional positioning',20,input.headline ? 100 : null,'A professional headline is supplied; accuracy and relevance require review.',input.headline ? ['linkedin-headline'] : []),
    dimension('Experience narrative',25,input.experienceText ? (/\b(built|developed|led|designed|delivered|managed|implemented)\b/i.test(input.experienceText) ? 100 : 50) : null,'100 when the narrative contains a concrete action verb; 50 for supplied experience without that marker. This is an English-language presentation heuristic.',input.experienceText ? ['linkedin-experienceText'] : []),
    dimension('Skills evidence',25,supported.length ? 100 : null,'At least one skill is mentioned in supplied experience, education or certifications. Claims remain unverified.',supported.flatMap(s => s.evidence)),
    dimension('Education and certification evidence',15,input.education || input.certifications ? 100 : null,'Supplied education/certifications provide reviewable claims; no preference for institutions or credentials.',[...(input.education ? ['linkedin-education'] : []),...(input.certifications ? ['linkedin-certifications'] : [])]),
    dimension('Professional summary',15,input.about ? 100 : null,'About information is supplied; identity, seniority and career progression are not inferred.',input.about ? ['linkedin-about'] : [])
  ],'linkedin-evidence-v1');
}
function triage(report) {
  const supported = report.skillEvidence.filter(s => s.evidence.length);
  return {
    strongSignals: report.evidence.filter(f => ['description','dependencies','experienceText'].includes(f.type)).map(f => ({ text: `Available evidence: ${f.text.slice(0,220)}`, evidence: [f.id] })),
    relevantSkills: supported.map(s => ({ text: `${s.skill}: ${s.strength}. ${s.attribution}`, evidence: s.evidence })),
    missingInformation: report.score.missingInformation.map(text => ({ text, evidence: [] })),
    requiresVerification: [{ text: report.platform === 'github' ? 'Verify the candidate’s personal contribution, implementation depth and project ownership.' : 'Verify submitted experience, certifications and skill claims directly with the candidate.', evidence: [] }, ...report.skillEvidence.filter(s => !s.evidence.length).map(s => ({ text: `${s.skill} is listed without supporting evidence.`, evidence: [] }))],
    potentialConcerns: report.platform === 'github' ? report.repositories.filter(r => r.archived || r.fork).map(r => ({ text: `${r.fullName} is ${r.fork ? 'a fork' : 'archived'}; clarify maintenance and individual contribution. This is not evidence of poor ability.`, evidence: r.facts.map(f => f.id) })) : [],
    followUpQuestions: [{ text: report.platform === 'github' ? 'Walk through your own contribution and one technical tradeoff in this project.' : 'Describe one project demonstrating a listed skill, your contribution and the outcome.', evidence: supported[0]?.evidence || [] }]
  };
}
module.exports = { weightedScore, githubScore, linkedinScore, triage };
