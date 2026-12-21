function compact(value) {
  return (value || '').toString().replace(/\s+/g, ' ').trim();
}
function countSignal(value, cap = 5000) {
  if (value == null || Number.isNaN(Number(value))) return null;
  return Math.max(0, Math.min(100, (Math.log1p(Number(value)) / Math.log1p(cap)) * 100));
}
function freshness(date) {
  if (!date) return null;
  const days = Math.max(0, (Date.now() - new Date(date).getTime()) / 86400000);
  if (days <= 30) return 100;
  if (days <= 90) return 70;
  if (days <= 180) return 40;
  return 10;
}
function weightedIndex(parts) {
  const observed = parts.filter((p) => p.value !== null && p.value !== undefined);
  if (!observed.length) return { score: null, observed: 0, coverage: 0, components: [] };
  const totalWeight = observed.reduce((n, p) => n + p.weight, 0);
  const score = Math.round(observed.reduce((n, p) => n + p.value * p.weight, 0) / totalWeight);
  return {
    score,
    observed: observed.length,
    coverage: Math.round(totalWeight),
    components: parts.map((p) => ({ label: p.label, score: p.value == null ? null : Math.round(p.value), weight: p.weight }))
  };
}
function linkedinSignals(candidate) {
  const { understandLinkedIn } = require('./understanding');
  return require('./scoring').linkedinScore(candidate, understandLinkedIn(candidate).skillEvidence);
}
function githubSignals(github) {
  return require('./scoring').githubScore((github?.repositories || []).map(require('./understanding').understandRepository));
}
function summarize(candidate, github) {
  const bits = [];
  if (candidate.headline) bits.push(candidate.headline);
  if (candidate.location) bits.push(`Location: ${candidate.location}`);
  if (candidate.about) bits.push(compact(candidate.about).slice(0, 380));
  const experience = compact(candidate.experienceText);
  if (experience) bits.push(`Experience supplied: ${experience.slice(0, 280)}`);
  if (candidate.linkedinSkills?.length) bits.push(`Candidate-listed skills: ${candidate.linkedinSkills.slice(0, 10).join(', ')}`);
  if (github) {
    bits.push(`GitHub: ${github.publicRepoCount} public repositories; ${github.languages.slice(0, 5).join(', ') || 'no language metadata detected'}.`);
    if (github.lastPushAt) bits.push(`Latest observed public repository push: ${new Date(github.lastPushAt).toISOString().slice(0, 10)}.`);
  }
  return bits.length ? bits.join('\n\n') : 'The candidate has not supplied enough profile information for a useful summary yet.';
}
function buildReport(candidate, github) {
  return {
    candidate: { id: candidate.id, name: candidate.name, headline: candidate.headline, location: candidate.location },
    linkedin: {
      source: 'candidate-submitted',
      profileUrl: candidate.linkedinUrl,
      postRecency: candidate.linkedinPostRecency,
      lastPostAt: candidate.linkedinLastPostAt ? new Date(candidate.linkedinLastPostAt).toISOString() : null,
      followers: candidate.linkedinFollowers,
      connections: candidate.linkedinConnections,
      skills: candidate.linkedinSkills,
      index: linkedinSignals(candidate)
    },
    github: github ? { source: 'GitHub public REST API', ...github, index: githubSignals(github) } : null,
    summary: summarize(candidate, github),
    limitations: [
      'LinkedIn fields are candidate-supplied and have not been independently verified by ProfileHR.',
      'GitHub evidence describes public repository metadata, not verified proficiency or code quality.',
      ...(github && github.profileType !== 'User' ? ['This GitHub account is an organisation; individual skill evidence is not assessed.'] : []),
      'The indices describe profile evidence and activity only. They are not hiring recommendations, job-fit scores, or grounds for automatic rejection.'
    ],
    generatedAt: new Date().toISOString()
  };
}
module.exports = { buildReport, linkedinSignals, githubSignals };
