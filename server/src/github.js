const { httpError } = require('./report-store');
function createGithubClient({ fetchImpl = fetch, token = process.env.GITHUB_API_TOKEN || '' } = {}) {
  async function get(path, optional = false) {
    const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'ProfileHR' };
    if (token) headers.Authorization = `Bearer ${token}`;
    let response;
    try { response = await fetchImpl(`https://api.github.com${path}`, { headers, redirect: 'error', signal: AbortSignal.timeout(12000) }); }
    catch { throw httpError(502, 'GitHub could not be reached. Retry later.'); }
    if (response.status === 404 && optional) return null;
    if (response.status === 404) throw httpError(422, 'Public GitHub profile or repository not found.');
    if ([403,429].includes(response.status)) throw httpError(429, 'GitHub API access is temporarily limited. Retry later.');
    if (!response.ok) throw httpError(502, 'GitHub returned an unavailable response.');
    // Bound streamed response size, including responses without Content-Length.
    let bytes = 0; const chunks = [];
    for await (const chunk of response.body) { bytes += chunk.length; if (bytes > 2000000) throw httpError(502, 'GitHub response exceeded the analysis limit.'); chunks.push(chunk); }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  const metadata = r => ({ name: r.name, fullName: r.full_name, url: r.html_url, description: r.description || '', language: r.language || null, topics: r.topics || [], fork: !!r.fork, archived: !!r.archived, pushedAt: r.pushed_at, ownerType: r.owner?.type, owner: r.owner?.login, defaultBranch: r.default_branch, license: r.license?.spdx_id || null });
  async function inspect(repo) {
    const base = `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}`;
    const warnings = [];
    const optional = async path => { try { return await get(path, true); } catch { warnings.push('Some repository evidence could not be retrieved.'); return undefined; } };
    const [readme, root] = await Promise.all([optional(`${base}/readme`), optional(`${base}/contents`)]);
    const decode = file => file?.encoding === 'base64' && file.size <= 100000 ? Buffer.from(file.content || '', 'base64').toString('utf8').slice(0, 16000) : '';
    const paths = Array.isArray(root) ? root.filter(x => x.type === 'file' && ['package.json','requirements.txt','pyproject.toml','Cargo.toml','go.mod'].includes(x.name)).slice(0, 3).map(x => x.name) : [];
    const files = await Promise.all(paths.map(async name => ({ name, text: decode(await optional(`${base}/contents/${encodeURIComponent(name)}`)) })));
    return { ...repo, readme: decode(readme), readmeStatus: readme === null ? 'missing' : readme === undefined || !decode(readme) ? 'unavailable' : 'available', files, rootEntries: Array.isArray(root) ? root.map(x => ({ name: x.name, type: x.type })).slice(0, 200) : null, warnings: [...new Set(warnings)] };
  }
  async function repository(target) {
    const r = await get(`/repos/${encodeURIComponent(target.username)}/${encodeURIComponent(target.repository)}`);
    if (r.private) throw httpError(422, 'Only public repositories can be analyzed.');
    return { name: r.full_name, username: r.owner.login, profileType: r.owner.type, profileUrl: r.html_url, repositories: [await inspect(metadata(r))], languages: r.language ? [r.language] : [], skills: [], repositorySampleSize: 1, publicRepoCount: null, nonForkRepoCount: r.fork ? 0 : 1 };
  }
  async function profile(login) {
    const name = encodeURIComponent(login);
    const [p, list] = await Promise.all([get(`/users/${name}`), get(`/users/${name}/repos?per_page=100&sort=pushed&type=owner`)]);
    const repos = list.filter(r => !r.private && !r.fork && r.owner?.login?.toLowerCase() === login.toLowerCase());
    const languages = [...new Set(repos.map(r => r.language).filter(Boolean))];
    return { name: p.name || p.login, username: p.login, bio: p.bio || '', profileType: p.type, profileUrl: p.html_url, publicRepoCount: p.public_repos, nonForkRepoCount: repos.length, repositories: await Promise.all(repos.slice(0, 5).map(r => inspect(metadata(r)))), repositorySampleSize: list.length, repositorySampleLimited: p.public_repos > list.length, languages, skills: [], lastPushAt: repos[0]?.pushed_at || null };
  }
  return { profile, repository, get };
}
module.exports = { createGithubClient };
