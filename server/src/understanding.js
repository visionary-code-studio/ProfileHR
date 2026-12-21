const compact = value => String(value || '').replace(/\s+/g, ' ').trim();
const terms = ['JavaScript','TypeScript','Python','Java','Go','Rust','C++','C#','React','Next.js','Node.js','Express','Django','Flask','FastAPI','PostgreSQL','SQL','MongoDB','Docker','Kubernetes','AWS','Git','Testing','Communication','Leadership','Project management'];
const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function mentions(text, skill) { return new RegExp(`(^|[^a-z0-9])${escapeRegex(skill)}(?=$|[^a-z0-9])`, 'i').test(text || ''); }
function understandRepository(repo, index = 0) {
  const facts = [], add = (type, text, source = repo.url) => { const fact = { id: `repo-${index}-${facts.length}`, type, text, source }; facts.push(fact); return fact.id; };
  if (repo.description) add('description', repo.description);
  if (repo.language) add('language', `Primary language reported by GitHub: ${repo.language}`);
  const dependencies = [];
  for (const file of repo.files || []) {
    if (file.name === 'package.json') {
      try { const pkg = JSON.parse(file.text); dependencies.push(...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.devDependencies || {})); } catch { /* malformed manifests are not evidence */ }
    } else if (file.name === 'requirements.txt') {
      dependencies.push(...file.text.split('\n').map(line => line.trim().match(/^([a-zA-Z][\w.-]*)\s*(?:[<>=!~;[]|$)/)?.[1]).filter(Boolean));
    } else add('manifest', `${file.name}: ${compact(file.text).slice(0, 1500)}`);
  }
  if (dependencies.length) add('dependencies', `Declared dependencies: ${[...new Set(dependencies)].slice(0, 40).join(', ')}`);
  if (repo.readme) add('documentation', `README excerpt: ${compact(repo.readme).slice(0, 4000)}`, `${repo.url}#readme`);
  const skillEvidence = [];
  if (repo.language) skillEvidence.push({ skill: repo.language, strength: 'metadata', evidence: facts.filter(f => f.type === 'language').map(f => f.id), attribution: 'repository technology; individual contribution unverified' });
  const aliases = { react:'React', next:'Next.js', express:'Express', flask:'Flask', django:'Django', fastapi:'FastAPI', pg:'PostgreSQL', mongoose:'MongoDB', typescript:'TypeScript' };
  for (const dep of [...new Set(dependencies)]) skillEvidence.push({ skill: aliases[dep.toLowerCase()] || dep, strength: 'declared dependency', evidence: facts.filter(f => f.type === 'dependencies').map(f => f.id), attribution: 'dependency declaration; implementation and contribution unverified' });
  const inference = [];
  if (dependencies.includes('react') && dependencies.includes('express')) inference.push({ text: 'The declared React and Express dependencies suggest a JavaScript web application with frontend and API components. The actual architecture requires code review.', evidence: facts.filter(f => f.type === 'dependencies').map(f => f.id), label: 'Rule-based inference' });
  const purpose = repo.description ? `The repository describes its purpose as: ${repo.description}` : 'Project purpose is not stated in the available description; ask for a project overview.';
  return { ...repo, facts, dependencies: [...new Set(dependencies)], skillEvidence, inferences: inference, explanation: purpose, complexity: { level: 'unassessed', explanation: 'Metadata, dependencies and README do not establish implementation complexity or personal contribution.' } };
}
function understandLinkedIn(input) {
  const facts = [];
  for (const [key, label] of Object.entries({ headline:'Headline', about:'About', experienceText:'Experience', education:'Education', certifications:'Certifications', posts:'Authorized posts' })) {
    if (input[key]) facts.push({ id: `linkedin-${key}`, type: key, text: `${label}: ${compact(input[key]).slice(0, 6000)}`, source: 'supplied information; unverified' });
  }
  const skills = [...new Set([...(input.linkedinSkills || []), ...terms.filter(t => [input.experienceText,input.education,input.certifications].some(text => mentions(text,t)))])];
  const skillEvidence = skills.map(skill => {
    const evidence = facts.filter(f => ['experienceText','education','certifications'].includes(f.type) && mentions(f.text, skill)).map(f => f.id);
    return { skill, category: ['Communication','Leadership','Project management'].includes(skill) ? 'non-technical' : 'technical or domain-specific', strength: evidence.length ? 'supported by submitted narrative' : 'listed only', evidence, attribution: 'candidate-supplied; competency not independently verified' };
  });
  return { facts, skillEvidence, explanation: input.headline ? `Submitted professional positioning: ${compact(input.headline)}. ${input.experienceText ? 'Experience narrative supplied for verification.' : 'Experience details are unavailable.'}` : 'Professional headline unavailable; review the submitted evidence and request missing details.' };
}
module.exports = { understandRepository, understandLinkedIn, mentions, compact };
