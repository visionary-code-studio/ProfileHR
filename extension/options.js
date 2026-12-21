const $ = (id) => document.getElementById(id);
document.addEventListener('DOMContentLoaded', async () => {
  const saved = await chrome.storage.local.get(['apiBase','apiKey']);
  $('apiBase').value = saved.apiBase || 'https://app.profilehr.in';
  $('apiKey').value = saved.apiKey || '';
  $('settingsForm').onsubmit = async (event) => {
    event.preventDefault();
    const rawBase = $('apiBase').value.trim().replace(/\/$/, '');
    let parsed;
    try { parsed = new URL(rawBase); } catch { $('status').textContent = 'Enter a valid workspace URL.'; return; }
    if (parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash || !['https:', 'http:'].includes(parsed.protocol) || (parsed.protocol === 'http:' && (parsed.hostname !== 'localhost' || parsed.port !== '4000'))) {
      $('status').textContent = 'Use HTTPS, except for localhost development.'; return;
    }
    const originPattern = `${parsed.origin}/*`;
    const granted = await chrome.permissions.contains({ origins: [originPattern] });
    if (!granted) {
      const approved = await chrome.permissions.request({ origins: [originPattern] });
      if (!approved) { $('status').textContent = 'Chrome did not grant permission for this workspace domain.'; return; }
    }
    await chrome.storage.local.set({ apiBase: parsed.origin, apiKey: $('apiKey').value.trim() });
    $('status').textContent = 'Settings saved. Open a GitHub profile/repository or LinkedIn profile, then click ProfileHR.';
  };
});
