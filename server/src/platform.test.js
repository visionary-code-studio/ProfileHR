const test = require('node:test');
const assert = require('node:assert/strict');
const { detectPlatform } = require('../public/platform');
test('independent URL detection canonicalizes supported profile and repository URLs', () => {
  assert.equal(detectPlatform('https://github.com/octocat?tab=repositories').kind, 'profile');
  assert.equal(detectPlatform('https://github.com/octocat/Hello-World/').kind, 'repository');
  assert.equal(detectPlatform('https://www.linkedin.com/in/example/?trk=foo').platform, 'linkedin');
});
test('rejects unrelated, credential-bearing, reserved and nested pages', () => {
  for (const url of ['http://github.com/a','https://github.com.evil.test/a','https://evil-linkedin.com/in/a','https://a@github.com/b','https://github.com:444/a','https://github.com/settings/profile','https://github.com/a/b/issues','https://www.linkedin.com/company/a','https://example.com','chrome://settings']) assert.equal(detectPlatform(url), null, url);
});
