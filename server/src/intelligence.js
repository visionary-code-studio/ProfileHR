const { understandRepository, understandLinkedIn } = require('./understanding');
const { githubScore, linkedinScore, triage } = require('./scoring');
const { improvements } = require('./improvements');
const { matchJob } = require('./matching');
function buildIntelligence({ target, input = {}, github, dataSource = 'candidate-provided', job }) {
  const report = { version: '3.0', platform: target.platform, kind: target.kind, profileUrl: target.url, generatedAt: new Date().toISOString(), candidate: { name: input.name || github?.name || target.username || 'Submitted professional profile' }, limitations: ['This report describes available professional evidence. It does not establish competency or make a hiring or rejection decision.', 'Missing information is unknown, not poor performance.'] };
  if (target.platform === 'github') {
    report.repositories = (github.repositories || []).map(understandRepository);
    report.evidence = report.repositories.flatMap(r => r.facts);
    report.skillEvidence = report.repositories.flatMap(r => r.skillEvidence);
    const { repositories: rawRepositories, ...metadata } = github;
    report.github = { ...metadata, skills: [...new Set(report.skillEvidence.map(s => s.skill))] };
    report.summary = report.repositories.map(r => `${r.fullName}: ${r.explanation}`).join('\n\n') || 'No public non-fork repository evidence was available in the inspected sample.';
    report.limitations.push('Up to 100 repository metadata records and five repository README/root manifest samples are inspected. Source code is not executed or fully reviewed.', 'Repository ownership, languages and dependency declarations do not prove an individual contribution or proficiency. Organization repositories are never attributed to a person.');
  } else {
    const understanding = understandLinkedIn(input);
    report.evidence = understanding.facts;
    report.skillEvidence = understanding.skillEvidence;
    report.linkedin = { source: dataSource, profileUrl: target.url, fetched: false, skills: input.linkedinSkills || [] };
    report.summary = understanding.explanation;
    report.limitations.push('LinkedIn was not fetched or scraped. All professional information is supplied and has not been independently verified.');
  }
  report.score = target.platform === 'github' ? githubScore(report.repositories) : linkedinScore(input, report.skillEvidence);
  report[target.platform].index = report.score;
  report.triage = triage(report);
  report.improvements = improvements(report, input);
  report.jobMatch = matchJob(report, job);
  if (report.repositories) report.repositories = report.repositories.map(({ readme, files, rootEntries, ...repository }) => repository);
  return report;
}
module.exports = { buildIntelligence };
