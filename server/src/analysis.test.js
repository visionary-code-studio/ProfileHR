const test = require('node:test');
const assert = require('node:assert/strict');
const { linkedinSignals, githubSignals, buildReport } = require('./analysis');

test('LinkedIn evidence index excludes unavailable inputs from denominator', () => {
  const result = linkedinSignals({ linkedinSkills: [], experienceText: '', linkedinPostRecency: 'NOT_SHARED', linkedinFollowers: null, linkedinConnections: null, about: '' });
  assert.equal(result.score, null);
  assert.equal(result.observed, 0);
});

test('LinkedIn evidence index is based on supplied fields and stays within 0..100', () => {
  const result = linkedinSignals({ linkedinSkills: ['JavaScript', 'SQL'], experienceText: 'Engineer at Example', linkedinPostRecency: 'WITHIN_30_DAYS', linkedinFollowers: 500, linkedinConnections: 350, about: 'Backend engineer' });
  assert.ok(result.score >= 0 && result.score <= 100);
  assert.equal(result.observed, 2);
});

test('GitHub index omits unavailable repository activity', () => {
  const result = githubSignals({ nonForkRepoCount: 4, skills: ['TypeScript', 'SQL'], lastPushAt: null, bio: '' });
  assert.equal(result.observed, 0);
  assert.equal(result.score, null);
});

test('Report states the limits of candidate-provided and public API evidence', () => {
  const candidate = { id: 'c1', name: 'Test Candidate', headline: 'Developer', location: null, about: 'Summary', experienceText: 'Engineer', linkedinUrl: null, linkedinFollowers: null, linkedinConnections: null, linkedinPostRecency: 'NOT_SHARED', linkedinLastPostAt: null, linkedinSkills: ['JavaScript'] };
  const report = buildReport(candidate, null);
  assert.ok(report.limitations.some((x) => x.includes('candidate-supplied')));
  assert.ok(report.summary.includes('Developer'));
});


test('GitHub organisation profiles do not receive an individual skills component', () => {
  const result = githubSignals({ profileType: 'Organization', nonForkRepoCount: 5, skills: ['Python', 'Go'], lastPushAt: null, bio: 'Open source org' });
  assert.equal(result.score, null);
  assert.ok(!result.components.some(item => item.label === 'Individual skills evidence'));
});
