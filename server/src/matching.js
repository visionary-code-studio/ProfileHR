const { httpError } = require('./report-store');
function normalizeJob(job) {
  if (job == null) return null;
  if (typeof job !== 'object' || Array.isArray(job) || typeof job.title !== 'string' || !job.title.trim() || job.title.length > 160 || typeof job.description !== 'string' || job.description.length > 12000) throw httpError(400, 'Provide a job title (up to 160 characters) and description (up to 12000).');
  const normalize = (value) => {
    if (!Array.isArray(value) || value.length > 40 || value.some(x => typeof x !== 'string' || !x.trim() || x.length > 80)) throw httpError(400, 'Provide up to 40 skill labels per requirement list.');
    return [...new Map(value.map(s => [s.trim().toLowerCase(),s.trim()])).values()];
  };
  const requiredSkills=normalize(job.requiredSkills), preferredSkills=normalize(job.preferredSkills || []);
  if (!requiredSkills.length) throw httpError(400, 'Specify at least one required skill.');
  return { title:job.title.trim(),description:job.description.trim(),requiredSkills,preferredSkills:preferredSkills.filter(s=>!requiredSkills.some(r=>r.toLowerCase()===s.toLowerCase())) };
}
const canonical = s => ({'node':'node.js','nodejs':'node.js','react.js':'react','reactjs':'react','postgres':'postgresql','typescript':'typescript'})[s.toLowerCase()] || s.toLowerCase();
function matchJob(report, raw) {
  const job=normalizeJob(raw); if (!job) return null;
  const repositoryOnly = report.platform === 'github';
  const match = (skill, required) => {
    const signals=report.skillEvidence.filter(s=>canonical(s.skill)===canonical(skill));
    const evidence=[...new Set(signals.flatMap(s=>s.evidence))];
    return { skill, required, status:evidence.length ? (repositoryOnly ? 'repository evidence; personal contribution unverified' : 'submitted narrative evidence; unverified') : signals.length ? 'listed only; requires verification' : 'not evidenced in supplied information', evidence, strength:evidence.length ? 'moderate' : 'unknown' };
  };
  const requirements=[...job.requiredSkills.map(s=>match(s,true)),...job.preferredSkills.map(s=>match(s,false))];
  const supported=requirements.filter(r=>r.evidence.length), denominator=requirements.reduce((s,r)=>s+(r.required ? 2 : 1),0);
  const coverage=Math.round(100*supported.reduce((s,r)=>s+(r.required ? 2 : 1),0)/denominator);
  return { job, requirements, matchScore:coverage, scoreMeaning:'Requirement evidence coverage, not a competency or hiring score. Required skills have weight 2; preferred skills weight 1. Missing evidence means unknown ability.', confidence:supported.length ? 'low' : 'unavailable', missingSkills:requirements.filter(r=>!r.evidence.length).map(r=>r.skill), relevantExperience:report.evidence.filter(f=>f.type==='experienceText').map(f=>({text:f.text,evidence:[f.id]})), recommendation: supported.length ? `Potential role for further review: ${job.title}. ${repositoryOnly ? 'Repository technologies overlap with requirements; verify the person’s contribution before assessing fit.' : 'Supplied claims overlap with requirements; verify depth, outcomes and role expectations.'}` : `Insufficient evidence to assess potential fit for ${job.title}. Request role-relevant examples.`, interviewQuestions:requirements.map(r=>({text:`Describe your own use of ${r.skill} in a project relevant to ${job.title}. Explain a tradeoff, your contribution and how you validated the outcome.`,evidence:r.evidence})), limitations:['Matching uses only the explicit required/preferred skill lists. The title and job description provide review context; semantic experience/seniority matching is not inferred.','Never infer absent skills, qualification or rejection from missing profile information.'] };
}
module.exports={ normalizeJob, matchJob };
