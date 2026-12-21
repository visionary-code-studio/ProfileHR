function improvements(report, input = {}) {
  const suggestions = [];
  if (report.platform === 'github') {
    for (const repo of report.repositories) {
      const evidence = repo.facts.filter(f => f.type === 'documentation').map(f => f.id);
      if (repo.readmeStatus !== 'available') { suggestions.push({ text: `${repo.fullName}: supply a README with project purpose, setup steps, a usage example and your contribution. README ${repo.readmeStatus}.`, evidence: [] }); continue; }
      for (const [pattern, advice] of [[/install|setup|getting started/i,'Add reproducible installation commands, prerequisites and environment variable names (never secrets).'],[/usage|example/i,'Add a worked usage example and expected output or screenshots.'],[/architect|design/i,'Explain component boundaries and one architectural tradeoff; include a diagram.'],[/test/i,'Document how to run tests, the behavior covered and known limitations.'],[/contribut|my role|i built/i,'Explain your individual contribution and distinguish it from collaborators’ work.']]) if (!pattern.test(repo.readme)) suggestions.push({ text: `${repo.fullName}: ${advice}`, evidence });
    }
  } else {
    if (!input.headline) suggestions.push({ text:'Provide a headline describing your professional focus and evidence-backed skills.', evidence:[] });
    if (!input.about) suggestions.push({ text:'Add an About section with the problems you work on and one concrete project example.', evidence:[] });
    for (const s of report.skillEvidence.filter(s => !s.evidence.length)) suggestions.push({ text:`Support ${s.skill} with a specific project, your contribution and a verifiable outcome.`, evidence:[] });
    if (input.posts) {
      const text = input.posts, evidence = ['linkedin-posts'];
      report.postAnalysis = { source:'authorized supplied content', confidence:'low', method:'English-language structural heuristics; no LinkedIn retrieval or engagement metrics', assessment:[
        { dimension:'Professional relevance', observation:'Review the supplied post against the intended role and audience; relevance is not inferred from posting frequency.', evidence },
        { dimension:'Technical depth', observation:/example|trade.?off|benchmark|code|implementation/i.test(text) ? 'Contains a technical example/detail marker; factual accuracy requires review.' : 'No explicit technical example/detail marker found. Add a concrete example where appropriate.', evidence },
        { dimension:'Communication', observation:/\n\s*\n/.test(text) ? 'Paragraph breaks provide visible structure.' : 'Consider separating context, approach and takeaway into paragraphs.', evidence },
        { dimension:'Consistency', observation:'Consistency across posts cannot be established without individually dated, comparable samples.', evidence }
      ] };
      if (!/\d/.test(text)) suggestions.push({ text:'Where appropriate, add a verifiable result or concrete example to the supplied post; avoid unsupported performance claims.', evidence });
      if (!/example|trade.?off|benchmark|code|implementation/i.test(text)) suggestions.push({ text:'Explain a technical decision in the post and include a worked example or source.', evidence });
    } else report.postAnalysis = { source:'unavailable', confidence:'unavailable', assessment:[], explanation:'No authorized post content supplied. No posts were fetched.' };
  }
  return suggestions;
}
module.exports = { improvements };
