const $ = id => document.getElementById(id);
let config = {}, target = null, pending = false;
function status(message, error = false) { $('status').textContent = message; $('status').classList.toggle('error', error); }
async function api(path, body) {
  if (!config.apiKey) throw new Error('Connect your workspace key in Settings first.');
  let response;
  try { response = await fetch(config.apiBase + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) }); }
  catch { throw new Error('Could not reach ProfileHR. Check your workspace URL and origin permission, then retry.'); }
  const result = await response.json().catch(() => ({}));
  if (response.status === 401) throw new Error('Your connection expired or the key was revoked. Open Settings and reconnect.');
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}). Please retry.`);
  return result;
}
document.addEventListener('DOMContentLoaded', async () => {
  $('settings').onclick = () => chrome.runtime.openOptionsPage();
  try {
    config = await chrome.storage.local.get(['apiBase','apiKey']);
    const base = new URL(config.apiBase || 'https://app.profilehr.in');
    if (base.protocol !== 'https:' && !(base.protocol === 'http:' && base.hostname === 'localhost' && base.port === '4000')) throw new Error('Configure a secure workspace URL in Settings.');
    config.apiBase = base.origin;
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    target = ProfileHRPlatform.detectPlatform(tab?.url || '');
    $('tabTitle').textContent = target?.label || 'No profile analysis available';
    $('tabUrl').textContent = target?.url || 'Open a supported profile or repository.';
    $('platform').textContent = target?.platform.toUpperCase() || 'UNSUPPORTED';
    $('analysisTitle').textContent = target?.label || 'Unsupported page';
    $('instructions').textContent = target?.platform === 'linkedin' ? 'LinkedIn content is not fetched. Supply authorized information or request it from the candidate.' : target ? 'Analyze this public GitHub resource and save a report to your authenticated workspace.' : 'Supported pages: GitHub profiles, repository roots and LinkedIn /in/ profiles.';
    $('analysisForm').classList.toggle('hidden', !target);
    $('linkedinFields').classList.toggle('hidden', target?.platform !== 'linkedin');
    if (target) $('analyze').textContent = target.label;
    status(config.apiKey ? 'Workspace connected. Ready when you are.' : 'Add your workspace key in Settings.');
  } catch (error) { status(error.message, true); }
  $('requestInfo').onclick = async () => {
    $('requestInfo').disabled = true;
    try { const result = await api('/api/candidate-requests', { candidateName: $('name').value }); await navigator.clipboard.writeText(result.link); status('Candidate request link copied. Share it with the candidate.'); }
    catch (error) { status(error.message, true); } finally { $('requestInfo').disabled = false; }
  };
  $('analysisForm').onsubmit = async event => {
    event.preventDefault(); if (pending || !target) return;
    pending = true; $('analyze').disabled = true; $('result').classList.add('hidden'); status('Analyzing authorized evidence and saving your report…');
    try {
      const payload = { profileUrl: target.url, processingBasisConfirmed: $('basis').checked, aiConsent: $('aiConsent').checked };
      if (target.platform === 'linkedin') {
        payload.dataSource = $('source').value;
        payload.linkedinData = Object.fromEntries(['name','headline','about','experienceText','education','certifications','posts'].map(k => [k, $(k).value]));
        payload.linkedinData.skills = $('skills').value.split(',').map(s => s.trim()).filter(Boolean);
      }
      // Store only a digest and request ID, never the submitted profile contents.
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(payload))))).map(b => b.toString(16).padStart(2,'0')).join('');
      const key = `request:${config.apiBase}:${target.url}`;
      const saved = (await chrome.storage.session.get(key))[key];
      payload.requestId = saved?.digest === digest ? saved.id : crypto.randomUUID();
      await chrome.storage.session.set({ [key]: { digest, id: payload.requestId } });
      const result = await api('/api/analyses', payload);
      $('personName').textContent = result.report.candidate?.name || target.label;
      $('summary').textContent = result.report.summary;
      $('reportLink').href = `${config.apiBase}/?report=${encodeURIComponent(result.reportId)}`;
      $('result').classList.remove('hidden');
      status(`Saved to your workspace. ${result.usage.remaining} reports remain this month. Repeated clicks reopen the same saved report.`);
    } catch (error) { status(error.message, true); }
    finally { pending = false; $('analyze').disabled = false; }
  };
});
