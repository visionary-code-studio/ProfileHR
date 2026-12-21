(function (root) {
  'use strict';
  const reserved = new Set(['settings','explore','marketplace','features','topics','collections','orgs','login','signup','about','enterprise','sponsors','codespaces','notifications','pulls','issues','discussions','search','pricing','contact','security','site','apps','new','organizations','users','account','sessions','join','logout','readme']);
  function detectPlatform(value) {
    try {
      const u = new URL(value);
      if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
      const host = u.hostname.toLowerCase();
      if (['linkedin.com','www.linkedin.com'].includes(host)) {
        const match = u.pathname.match(/^\/in\/([a-zA-Z0-9_%.-]+)\/?$/);
        return match ? { platform: 'linkedin', kind: 'profile', url: `https://www.linkedin.com/in/${match[1]}`, label: 'LinkedIn Profile Analysis' } : null;
      }
      if (!['github.com','www.github.com'].includes(host)) return null;
      const match = u.pathname.match(/^\/([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?)(?:\/([a-zA-Z0-9_.-]+))?\/?$/);
      if (!match || reserved.has(match[1].toLowerCase()) || ['.', '..'].includes(match[2])) return null;
      const username = match[1];
      const repository = match[2] || null;
      return { platform: 'github', kind: repository ? 'repository' : 'profile', username, repository, url: `https://github.com/${username}${repository ? '/' + repository : ''}`, label: repository ? 'Repository Analysis' : 'GitHub Profile Analysis' };
    } catch { return null; }
  }
  if (typeof module === 'object' && module.exports) module.exports = { detectPlatform };
  else root.ProfileHRPlatform = { detectPlatform };
})(typeof globalThis !== 'undefined' ? globalThis : this);
