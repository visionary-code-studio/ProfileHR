(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const app = $('#app');
  const header = $('#header-actions');
  const tokenKey = 'profilehr.session.v1';
  const getToken = () => localStorage.getItem(tokenKey) || '';
  const setToken = (token) => token ? localStorage.setItem(tokenKey, 'cookie-session') : localStorage.removeItem(tokenKey);
  const esc = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (paise) => `₹${Math.round((paise || 0) / 100).toLocaleString('en-IN')}`;
  const dateLabel = (value) => value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const toast = (message) => { const el = document.createElement('div'); el.className = 'toast'; el.textContent = message; document.body.append(el); setTimeout(() => el.remove(), 2600); };

  async function api(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    if (options.auth !== false && getToken() && getToken() !== 'cookie-session') headers.Authorization = `Bearer ${getToken()}`;
    const response = await fetch(url, { ...options, headers, body: options.body && !(options.body instanceof FormData) ? JSON.stringify(options.body) : options.body });
    const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || `Request failed (${response.status})`);
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function landing() {
    header.innerHTML = `<button class="btn btn-ghost" id="signinTop">Sign in</button><button class="btn btn-primary" id="signupTop">Start free</button>`;
    app.innerHTML = `
      <section class="hero">
        <div><div class="eyebrow">A RECRUITER'S PROFILE WORKSPACE</div><h1>Understand the profile.<br><span>Respect the person.</span></h1><p>Turn candidate-submitted professional information and public GitHub evidence into concise, transparent profile briefs. No LinkedIn scraping. No hidden browser collection. No automated hiring decisions.</p><div class="hero-actions"><button class="btn btn-primary" id="startFree">Create free workspace ↗</button><a class="text-link" href="#features">Explore capabilities ↓</a></div><div class="hero-note">India-first subscription plans · Candidate-authorized profile intake · Public GitHub API</div></div>
        <div class="hero-visual"><div class="mock-top"><div class="mock-brand"><span class="mock-dot"></span> ProfileHR <span class="muted">· Workspace</span></div><span class="mock-pill">CONSENT RECORDED</span></div><div class="mock-profile"><div class="avatar">AR</div><div><strong>Candidate profile brief</strong><small>Submitted directly by candidate · GitHub evidence</small></div></div><div class="mock-score"><div><small>PROFILE EVIDENCE INDEX</small><div class="muted" style="font-size:10px;margin-top:5px">Observable signals only</div></div><strong>78<span style="font-size:13px;color:#8c9a8e">/100</span></strong></div><div class="mock-bars"><div class="mock-bar"><span>GitHub repositories</span><b>24</b></div><div class="mock-bar"><span>Tech signals</span><b>TypeScript · Python</b></div><div class="mock-bar"><span>LinkedIn data</span><b>Candidate provided</b></div><div class="mock-bar"><span>Retention</span><b>180 days</b></div></div></div>
      </section>
      <section id="features"><div class="section-title"><div><div class="eyebrow">BUILT FOR RESPONSIBLE REVIEW</div><h2>One brief. Clear evidence.</h2></div><p>Designed for recruiter workflow, not ranking people.</p></div><div class="feature-grid">
        <article class="feature"><div class="feature-icon">⌁</div><h3>Candidate-led LinkedIn details</h3><p>Invite the candidate to supply their own profile summary, experience, skills and optional activity details.</p></article>
        <article class="feature"><div class="feature-icon">⌘</div><h3>Public GitHub evidence</h3><p>Summarize public repository count, languages, topics and latest observed push from GitHub's public API.</p></article>
        <article class="feature"><div class="feature-icon">▤</div><h3>Readable profile briefs</h3><p>Bring submitted experience and public technical metadata into one concise, copyable report.</p></article>
        <article class="feature"><div class="feature-icon">◈</div><h3>Transparent signal index</h3><p>Show observed data coverage and activity indicators with component-level explanations and limitations.</p></article>
        <article class="feature"><div class="feature-icon">♙</div><h3>Consent-first workspace</h3><p>Each candidate submission is tied to a one-time request, recorded consent text and retention date.</p></article>
        <article class="feature"><div class="feature-icon">₹</div><h3>India-ready subscriptions</h3><p>Recurring plan billing through Razorpay, account-level quotas and optional Agency seats.</p></article>
      </div></section>
      <section id="pricing"><div class="section-title"><div><div class="eyebrow">SIMPLE MONTHLY PLANS</div><h2>Start small. Grow with your desk.</h2></div><p>Prices shown in INR, billed monthly.</p></div><div class="plan-grid">
        ${planCard('Starter',499,'100 reports/month',['One recruiter seat','Candidate consent links','GitHub profile evidence','Saved reports'])}
        ${planCard('Recruiter Pro',1499,'500 reports/month',['One recruiter seat','All Starter features','Priority report workflow','Chrome extension access'],true)}
        ${planCard('Agency',4999,'2,000 reports/month',['Up to 5 recruiter seats','Shared workspace','All Pro features','Team invitations'])}
      </div><p class="small-hint" style="margin-top:12px">A free plan includes 10 reports per month. A paid plan activates only after Razorpay confirms subscription status via webhook.</p></section>
      <section class="notice" style="margin-top:30px"><strong>LinkedIn compatibility note.</strong> LinkedIn prohibits third-party extensions and other tools that scrape/copy profile data or modify/automate its site. ProfileHR does not access LinkedIn pages. Candidate-submitted information is used instead. Public GitHub metadata is retrieved separately through GitHub's public REST API.</section>`;
    $('#signinTop').onclick = () => authPage('login');
    $('#signupTop').onclick = () => authPage('register');
    $('#startFree').onclick = () => authPage('register');
    document.querySelectorAll('[data-plan]').forEach((btn) => btn.addEventListener('click', () => authPage('register')));
  }

  function planCard(name, price, quota, items, featured = false) {
    return `<article class="plan-card ${featured ? 'featured' : ''}"><div class="eyebrow">${featured ? 'MOST POPULAR' : 'MONTHLY PLAN'}</div><h3>${name}</h3><div class="price">₹${price.toLocaleString('en-IN')}<small> / month</small></div><div class="small-hint">${quota}</div><ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><button class="btn ${featured ? 'btn-primary' : ''}" data-plan="${name}">Create account</button></article>`;
  }

  function authPage(mode = 'login') {
    header.innerHTML = `<button class="btn btn-ghost" id="backHome">← Home</button>`;
    app.innerHTML = `<section class="auth-wrap"><div class="auth-card"><div class="eyebrow">PROFILEHR WORKSPACE</div><h1>${mode === 'register' ? 'Create your workspace' : 'Welcome back'}</h1><p>${mode === 'register' ? 'Start with 10 free profile reports every month. No payment details required.' : 'Sign in to manage candidate consent requests and reports.'}</p><div class="tabs"><button class="tab ${mode === 'login' ? 'active' : ''}" id="loginTab">Sign in</button><button class="tab ${mode === 'register' ? 'active' : ''}" id="registerTab">Create account</button></div><form id="authForm">
      ${mode === 'register' ? `<div class="field"><label for="name">Your name</label><input id="name" name="name" required maxlength="80" autocomplete="name"></div><div class="field"><label for="org">Organisation / company</label><input id="org" name="organizationName" maxlength="120" placeholder="Your recruitment desk"></div>` : ''}
      <div class="field"><label for="email">Work email</label><input id="email" name="email" type="email" required autocomplete="email"></div><div class="field"><label for="password">Password</label><input id="password" name="password" type="password" minlength="10" required autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}"><small>${mode === 'register' ? 'Use at least 10 characters.' : 'Your password is transmitted over HTTPS in production.'}</small></div>${mode === 'login' ? '<div style="display:flex;justify-content:flex-end;margin:0 0 8px"><a class="text-link" href="/forgot-password">Forgot password?</a></div>' : ''}<button class="btn btn-primary" style="width:100%;margin-top:7px" type="submit">${mode === 'register' ? 'Create free workspace' : 'Sign in'} ↗</button><div id="authError" class="notice error hidden" style="margin-top:13px"></div></form><p class="small-hint" style="margin-top:17px">By continuing, you agree to the <a class="text-link" href="/terms.html">Terms</a> and acknowledge the <a class="text-link" href="/privacy.html">Privacy Notice</a>.</p></div></section>`;
    $('#backHome').onclick = landing;
    $('#loginTab').onclick = () => authPage('login');
    $('#registerTab').onclick = () => authPage('register');
    $('#authForm').onsubmit = async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const payload = Object.fromEntries(form.entries());
      const errorBox = $('#authError');
      const submit = $('button[type="submit"]', event.currentTarget);
      submit.disabled = true;
      submit.textContent = 'Please wait…';
      try {
        const result = await api(`/api/auth/${mode}`, { method: 'POST', auth: false, body: payload });
        setToken(result.token);
        await dashboard();
      } catch (error) {
        errorBox.textContent = error.message;
        errorBox.classList.remove('hidden');
      } finally { submit.disabled = false; submit.textContent = mode === 'register' ? 'Create free workspace ↗' : 'Sign in ↗'; }
    };
  }

  async function dashboard() {
    let me;
    try { me = await api('/api/me'); }
    catch (error) { setToken(''); authPage('login'); toast(error.message); return; }
    const [candidateData, requestData, keyData] = await Promise.all([
      api('/api/candidates').catch(() => ({ candidates: [] })),
      api('/api/candidate-requests').catch(() => ({ requests: [] })),
      api('/api/extension-keys').catch(() => ({ keys: [] }))
    ]);
    header.innerHTML = `<span class="pill">${esc(me.plan.name)} PLAN</span><button class="btn btn-ghost" id="signout">Sign out</button>`;
    app.innerHTML = `
      <nav class="workspace-nav" aria-label="Workspace"><a href="#analysisPanel">Analyze</a><a href="#candidateList">Candidates</a><a href="#reportHistory">Report history</a><a href="#planSection" id="billingNav">Billing</a></nav><section class="dashboard-head"><div><div class="eyebrow">YOUR RECRUITMENT WORKSPACE</div><h1>Good work, ${esc(me.user.name.split(' ')[0])}.</h1><p>${esc(me.organization.name)} · ${esc(me.user.role.toLowerCase())} workspace</p></div><div class="inline-row"><button class="btn" id="refreshDashboard">↻ Refresh</button><button class="btn btn-primary" id="newRequestTop">+ Invite candidate</button></div></section>
      <section class="stats-grid"><div class="stat"><small>MONTHLY REPORTS USED</small><strong>${me.usage.used}<span class="muted" style="font-size:13px"> / ${me.usage.quota}</span></strong><em>${me.usage.remaining} remaining this month</em></div><div class="stat"><small>CONSENTED CANDIDATES</small><strong>${candidateData.candidates.length}</strong><em>Candidate-submitted data only</em></div><div class="stat"><small>OPEN REQUESTS</small><strong>${requestData.requests.filter((r) => r.status === 'OPEN').length}</strong><em>Links expire after 14 days</em></div><div class="stat"><small>SUBSCRIPTION</small><strong style="font-size:18px">${esc(me.plan.name)}</strong><em>${me.subscription ? esc(me.subscription.status.toLowerCase()) : 'Free tier'}</em></div></section>
      <div class="dashboard-grid"><div>
        <section class="panel" id="analysisPanel"><div class="panel-head"><div><h2>New profile analysis</h2><p>One platform. Clear evidence. Saved to your workspace.</p></div><span class="pill" id="detectedPlatform">SELECT A PROFILE</span></div>
          <form id="urlCheckForm"><div class="field"><label for="profileUrl">GitHub profile, repository or LinkedIn profile URL</label><input id="profileUrl" name="profileUrl" type="url" placeholder="https://github.com/username" required></div>
          <div id="authorizedFields" class="hidden"><div class="notice">LinkedIn content is unavailable automatically. Enter information provided by the candidate or an authorized source, or use Invite candidate.</div><div class="field"><label for="dataSource">Information source</label><select id="dataSource" name="dataSource"><option value="candidate-provided">Candidate-provided information</option><option value="formally-authorized">Formally authorized integration</option></select></div>${['name','headline','about','experienceText','education','certifications','posts','skills'].map(k => `<div class="field"><label for="li-${k}">${esc(({name:'Candidate name',headline:'Professional headline',about:'About',experienceText:'Experience',education:'Education',certifications:'Certifications',posts:'Authorized professional posts',skills:'Skills (comma-separated)'})[k])}</label><textarea id="li-${k}" name="${k}" maxlength="12000"></textarea></div>`).join('')}</div>
          <details><summary>Match a job requirement (optional)</summary><div class="field"><label for="jobTitle">Job title</label><input id="jobTitle" name="jobTitle" maxlength="160"></div><div class="field"><label for="jobDescription">Job description</label><textarea id="jobDescription" name="jobDescription" maxlength="12000"></textarea></div><div class="field"><label for="requiredSkills">Required skills, comma-separated</label><input id="requiredSkills" name="requiredSkills" maxlength="2000"></div><div class="field"><label for="preferredSkills">Preferred skills, comma-separated</label><input id="preferredSkills" name="preferredSkills" maxlength="2000"></div></details>
          <label class="checkline"><input type="checkbox" name="processingBasisConfirmed" required><span>I have authority to process and save this information and have provided required privacy notices.</span></label><label class="checkline"><input type="checkbox" name="aiConsent"><span>Use Gemini for additional repository explanations. Public repository evidence will be sent to Google if enabled by the server.</span></label><button class="btn btn-primary" type="submit">Analyze and save report</button><div id="urlCheckError" class="notice error hidden"></div></form>
        </section>
        <section class="panel" id="reportHistory">Loading report history…</section>
        <section class="panel"><div class="panel-head"><div><h2>Candidate workspace</h2><p>Saved candidate reports use candidate-submitted information and recorded consent.</p></div><button class="btn btn-primary btn-small" id="newRequest">+ New request</button></div>
          <div class="candidate-list" id="candidateList">${candidateData.candidates.length ? candidateData.candidates.map(candidateRow).join('') : `<div class="empty-state"><strong>No candidate submissions yet</strong>Create a consent request and share the unique link with a candidate. They will provide their own profile information directly.</div>`}</div>
        </section>
        <section class="panel"><div class="panel-head"><div><h2>Consent requests</h2><p>Open, submitted and expired invitations.</p></div><span class="pill">${requestData.requests.length} TOTAL</span></div>
          <div class="candidate-list">${requestData.requests.length ? requestData.requests.map((r) => `<div class="candidate-item"><div><div class="candidate-name">${esc(r.candidateName || r.candidateEmail || 'Candidate request')}</div><div class="candidate-meta">${esc(r.candidateEmail || 'No email specified')} · ${esc(r.status)} · Expires ${dateLabel(r.expiresAt)}</div></div><div class="candidate-actions">${r.status === 'OPEN' ? `<button class="btn btn-small copy-request" data-id="${esc(r.id)}">Create fresh link</button>` : ''}${r.candidate ? `<span class="pill">SUBMITTED</span>` : ''}</div></div>`).join('') : `<div class="empty-state">No invitations have been created.</div>`}</div>
        </section>
      </div><aside>
        <section class="panel"><div class="panel-head"><div><h2>Usage & plan</h2><p>${esc(me.plan.name)} monthly allowance</p></div><span class="pill">INR</span></div><div style="display:flex;justify-content:space-between;font-size:11px"><span class="muted">Reports used</span><strong>${me.usage.used} / ${me.usage.quota}</strong></div><div class="quota-track"><div class="quota-fill" style="width:${Math.min(100, me.usage.used / me.usage.quota * 100)}%"></div></div><p class="small-hint">Usage resets on the first day of each calendar month (UTC).</p><button class="btn btn-primary" style="width:100%;margin-top:10px" id="managePlan">View subscription plans</button>${me.subscription && me.user.role === 'OWNER' ? `<button class="btn btn-ghost btn-small" style="width:100%;margin-top:7px" id="cancelPlan">Cancel at cycle end</button>` : ''}</section>
        <section class="panel"><div class="panel-head"><div><h2>Chrome extension</h2><p>Analyze a candidate's public GitHub profile when they have consented.</p></div></div><div class="notice">ProfileHR never reads LinkedIn pages. Candidate-submitted LinkedIn details appear in the workspace report.</div><div id="apiKeyArea" style="margin-top:13px">${keyData.keys.length ? keyData.keys.map((k) => `<div class="candidate-item" style="margin-top:7px"><div><div class="candidate-name">${esc(k.label)}</div><div class="candidate-meta">${k.revokedAt ? 'Revoked' : 'Active'} · Created ${dateLabel(k.createdAt)}${k.lastUsedAt ? ` · Last used ${dateLabel(k.lastUsedAt)}` : ''}</div></div>${k.revokedAt ? '' : `<button class="btn btn-small" data-revoke-key="${esc(k.id)}">Revoke</button>`}</div>`).join('') : `<div class="small-hint">No extension keys. Generate one to connect the Chrome extension.</div>`}</div><button class="btn btn-small" style="width:100%;margin-top:10px" id="createKey">Generate extension key</button><div id="newKey" class="hidden" style="margin-top:10px"></div><a class="text-link" href="https://developer.chrome.com/docs/extensions/" target="_blank" rel="noreferrer" style="display:inline-block;margin-top:13px">Extension install guide ↗</a></section>
        <section class="panel"><div class="panel-head"><div><h2>Team</h2><p>Agency plan includes five seats.</p></div></div><div class="small-hint">Current members: ${me.memberCount} / ${me.plan.seats}</div><div class="field"><label for="teamEmail">Invite teammate by email</label><input id="teamEmail" type="email" placeholder="teammate@company.in"></div><button class="btn btn-small" id="inviteTeam" ${me.plan.seats <= 1 ? 'disabled' : ''}>Create team invite</button><div id="teamInviteOut" class="hidden" style="margin-top:10px"></div></section>
      </aside></div>
      <section class="panel" id="billingHistory"><div class="panel-head"><div><h2>Billing history</h2><p>Provider-confirmed subscription and payment status.</p></div><button class="btn btn-small" id="syncBilling">Synchronize billing</button></div><div class="inline-row"><label for="changePlan">Change at next cycle</label><select id="changePlan"><option value="starter">Starter · ₹499</option><option value="pro">Recruiter Pro · ₹1,499</option><option value="agency">Agency · ₹4,999</option></select><button class="btn btn-small" id="schedulePlan">Request change</button></div><div id="billingRows"></div></section>
      <section id="planSection" class="hidden"><div class="section-title"><div><div class="eyebrow">UPGRADE YOUR WORKSPACE</div><h2>Choose a monthly plan</h2></div><button class="btn btn-small" id="closePlans">Close</button></div><div class="plan-grid">${planCard('Starter',499,'100 reports/month',['1 recruiter seat','Candidate consent links','GitHub evidence'])}${planCard('Recruiter Pro',1499,'500 reports/month',['1 recruiter seat','Priority workflow','Chrome extension'])}${planCard('Agency',4999,'2,000 reports/month',['5 recruiter seats','Team invitations','Shared workspace'])}</div><div class="notice" style="margin-top:14px">Payments are processed by Razorpay. ProfileHR does not store card or UPI credentials. Subscription activation is confirmed server-side via webhook.</div></section>`;

    $('#syncBilling').onclick = async () => {try{await api('/api/billing/sync',{method:'POST',body:{}});await dashboard();toast('Billing synchronized');}catch(e){toast(e.message);}};
    $('#schedulePlan').onclick = async () => {try{const result=await api('/api/billing/change-plan',{method:'POST',body:{planKey:$('#changePlan').value}});toast(result.message);await loadBilling();}catch(e){toast(e.message);}};
    await loadBilling();
    $('#signout').onclick = async () => { try { await api('/api/auth/logout',{method:'POST',body:{}});setToken('');landing(); } catch(error){toast(error.message);} };
    $('#refreshDashboard').onclick = dashboard;
    $('#profileUrl').oninput = () => {
      const target = ProfileHRPlatform.detectPlatform($('#profileUrl').value);
      $('#authorizedFields').classList.toggle('hidden', target?.platform !== 'linkedin');
      $('#detectedPlatform').textContent = target?.label || 'UNSUPPORTED URL';
    };
    let lastRequest = null;
    $('#urlCheckForm').onsubmit = async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget), submit = $('button[type="submit"]', event.currentTarget), errorBox = $('#urlCheckError');
      if (submit.disabled) return;
      submit.disabled = true; submit.textContent = 'Analyzing and saving…'; errorBox.classList.add('hidden');
      try {
        const target = ProfileHRPlatform.detectPlatform(form.get('profileUrl'));
        if (!target) throw new Error('Enter a supported profile or repository URL.');
        const payload = { profileUrl: target.url, processingBasisConfirmed: form.get('processingBasisConfirmed') === 'on', aiConsent: form.get('aiConsent') === 'on' };
        if (target.platform === 'linkedin') {
          payload.dataSource = form.get('dataSource');
          payload.linkedinData = Object.fromEntries(['name','headline','about','experienceText','education','certifications','posts'].map(k => [k, form.get(k)]));
          payload.linkedinData.skills = String(form.get('skills') || '').split(',').map(x => x.trim()).filter(Boolean);
        }
        if (String(form.get('jobTitle') || '').trim()) payload.job = { title:form.get('jobTitle'), description:form.get('jobDescription') || '', requiredSkills:String(form.get('requiredSkills') || '').split(',').map(s=>s.trim()).filter(Boolean), preferredSkills:String(form.get('preferredSkills') || '').split(',').map(s=>s.trim()).filter(Boolean) };
        const serialized = JSON.stringify(payload);
        if (lastRequest?.serialized !== serialized) lastRequest = { serialized, id: crypto.randomUUID() };
        payload.requestId = lastRequest.id;
        const result = await api('/api/analyses', { method: 'POST', body: payload });
        await loadReportHistory(); showReport(result.report); toast(`Report saved · ${result.usage.remaining} reports remaining`);
      } catch (error) { errorBox.textContent = error.message; errorBox.classList.remove('hidden'); }
      finally { submit.disabled = false; submit.textContent = 'Analyze and save report'; }
    };
    $('#newRequest').onclick = $('#newRequestTop').onclick = showNewRequest;
    $('#managePlan').onclick = () => { $('#planSection').classList.remove('hidden'); $('#planSection').scrollIntoView({ behavior: 'smooth' }); bindPlanButtons(); };
    $('#billingNav').onclick = () => $('#managePlan').click();
    $('#closePlans').onclick = () => $('#planSection').classList.add('hidden');
    $('#cancelPlan')?.addEventListener('click', async () => { if (!confirm('Request cancellation at the end of the current billing cycle?')) return; try { const r = await api('/api/billing/cancel', { method: 'POST', body: {} }); toast(r.message); } catch (e) { toast(e.message); } });
    document.querySelectorAll('.copy-request').forEach((btn) => btn.onclick = async () => {
      btn.disabled = true;
      try {
        const result = await api(`/api/candidate-requests/${encodeURIComponent(btn.dataset.id)}/renew`, { method: 'POST', body: {} });
        await navigator.clipboard.writeText(result.link);
        toast('Fresh consent link copied. The previous link was invalidated.');
      } catch (error) { toast(error.message); }
      finally { btn.disabled = false; }
    });
    document.querySelectorAll('[data-report]').forEach((btn) => btn.onclick = () => generateReport(btn.dataset.report, btn));
    document.querySelectorAll('[data-view-report]').forEach((btn) => btn.onclick = async () => {
      btn.disabled = true;
      try {
        const result = await api(`/api/candidates/${encodeURIComponent(btn.dataset.viewReport)}`);
        const latest = result.candidate.reports?.[0];
        if (!latest) throw new Error('No saved report was found for this candidate.');
        showReport(latest.reportData);
      } catch (error) { toast(error.message); }
      finally { btn.disabled = false; }
    });
    document.querySelectorAll('[data-delete]').forEach((btn) => btn.onclick = () => deleteCandidate(btn.dataset.delete));
    document.querySelectorAll('[data-revoke-key]').forEach((btn) => btn.onclick = async () => {
      if (!confirm('Revoke this extension key? Any browser using it will lose access immediately.')) return;
      try { await api(`/api/extension-keys/${encodeURIComponent(btn.dataset.revokeKey)}`, { method: 'DELETE' }); await dashboard(); toast('Extension key revoked'); }
      catch (error) { toast(error.message); }
    });
    $('#createKey').onclick = async () => {
      $('#createKey').disabled = true;
      try {
        const result = await api('/api/extension-keys', { method: 'POST', body: { label: 'ProfileHR browser' } });
        $('#newKey').innerHTML = `<div class="notice">Copy this key now. It will not be shown again.</div><div class="key-box" style="margin-top:8px">${esc(result.key)}</div><button class="btn btn-small" id="copyNewKey" style="margin-top:8px">Copy key</button>`;
        $('#newKey').classList.remove('hidden');
        $('#copyNewKey').onclick = async () => { await navigator.clipboard.writeText(result.key); toast('Extension key copied'); };
      } catch (e) { toast(e.message); }
      finally { $('#createKey').disabled = false; }
    };
    $('#inviteTeam').onclick = async () => {
      const email = $('#teamEmail').value.trim();
      try {
        const result = await api('/api/team/invites', { method: 'POST', body: { email } });
        $('#teamInviteOut').innerHTML = `<div class="key-box">${esc(result.link)}</div><button class="btn btn-small" id="copyTeamLink" style="margin-top:8px">Copy invitation</button>`;
        $('#teamInviteOut').classList.remove('hidden');
        $('#copyTeamLink').onclick = async () => { await navigator.clipboard.writeText(result.link); toast('Team invitation copied'); };
      } catch (e) { toast(e.message); }
    };
    bindPlanButtons();
    await loadReportHistory();
    const reportId=new URLSearchParams(location.search).get('report');
    if(reportId){history.replaceState(null,'',location.pathname);try{const saved=await api(`/api/reports/${encodeURIComponent(reportId)}`);showReport(saved.report);}catch(error){toast(error.message);}}
  }

  function candidateRow(c) {
    return `<div class="candidate-item"><div><div class="candidate-name">${esc(c.name)}</div><div class="candidate-meta">${esc(c.headline || 'Profile submitted')} · ${esc(c.githubUsername ? `GitHub @${c.githubUsername}` : 'No GitHub username')} · Consent ${dateLabel(c.consentAt)}</div></div><div class="candidate-actions">${c.lastReport ? `<button class="btn btn-small" data-view-report="${esc(c.id)}">View latest</button>` : ''}${c.linkedinUrl ? `<button class="btn btn-small btn-primary" data-report="${esc(c.id)}" data-platform="linkedin">LinkedIn report</button>` : ''}${c.githubUsername ? `<button class="btn btn-small" data-report="${esc(c.id)}" data-platform="github">GitHub report</button>` : ''}<button class="btn btn-small" data-delete="${esc(c.id)}" aria-label="Delete candidate">Delete</button></div></div>`;
  }

  function showNewRequest() {
    const modal = document.createElement('div');
    modal.className = 'report-modal';
    modal.innerHTML = `<div class="report-window" style="max-width:520px"><div class="report-head"><div><div class="eyebrow">CANDIDATE INTAKE</div><h2>Create a consent request</h2><p class="small-hint">The candidate will enter their own information on a ProfileHR page.</p></div><button class="btn btn-small" id="closeModal">✕</button></div><form id="requestForm"><div class="field"><label for="inviteName">Candidate name (optional)</label><input id="inviteName" name="candidateName" maxlength="100"></div><div class="field"><label for="inviteEmail">Candidate email (optional)</label><input id="inviteEmail" name="candidateEmail" type="email"></div><div class="notice">This invitation expires in 14 days. Share the generated link with the candidate. ProfileHR will not open or scrape their LinkedIn profile.</div><button class="btn btn-primary" style="width:100%;margin-top:15px">Create consent link</button><div id="requestResult" class="hidden" style="margin-top:14px"></div><div id="requestError" class="notice error hidden" style="margin-top:14px"></div></form></div>`;
    document.body.append(modal);
    $('#closeModal', modal).onclick = () => modal.remove();
    $('#requestForm', modal).onsubmit = async (e) => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      try {
        const result = await api('/api/candidate-requests', { method: 'POST', body: Object.fromEntries(form.entries()) });
        $('#requestResult', modal).innerHTML = `<div class="notice"><strong>Consent link created.</strong><br>Send this link directly to the candidate.</div><div class="key-box" style="margin-top:8px">${esc(result.link)}</div><button class="btn btn-primary" type="button" id="copyConsent" style="margin-top:9px">Copy consent link</button>`;
        $('#requestResult', modal).classList.remove('hidden');
        $('#copyConsent', modal).onclick = async () => { await navigator.clipboard.writeText(result.link); toast('Consent link copied'); };
      } catch (error) { $('#requestError', modal).textContent = error.message; $('#requestError', modal).classList.remove('hidden'); }
    };
  }

  async function generateReport(id, button) {
    const originalLabel=button?.textContent;
    if (button) { button.disabled = true; button.textContent = 'Generating…'; }
    try {
      if (button && !button.dataset.requestId) button.dataset.requestId=crypto.randomUUID();
      const result = await api(`/api/candidates/${encodeURIComponent(id)}/report`, { method: 'POST', body: { platform:button?.dataset.platform,requestId:button?.dataset.requestId } });
      await loadReportHistory();
      showReport(result.report);
      toast(`Report generated · ${result.usage.remaining} remaining this month`);
    } catch (error) { toast(error.message); }
    finally { if (button) { button.disabled = false; button.textContent = originalLabel; } }
  }

  function renderIndex(title, item) {
    if (!item) return `<div class="index-card"><strong>${esc(title)}</strong><div class="muted" style="font-size:11px;margin-top:8px">Not available</div></div>`;
    return `<div class="index-card"><div class="eyebrow">${esc(title)}</div><div class="index-score">${item.score == null ? 'N/A' : `${item.score}<span style="font-size:13px;color:#8d9b90"> / 100</span>`}</div><small>${item.observed} observable components · ${item.coverage}% weight available</small><div class="component-list">${(item.components || []).map((x) => `<div class="component"><span>${esc(x.label)}</span><b>${x.score == null ? 'Not supplied' : `${x.score}/100`}</b></div>`).join('')}</div></div>`;
  }
  function showReport(report) {
    const previous = document.activeElement;
    const modal = document.createElement('div'); modal.className = 'report-modal';
    modal.setAttribute('role','dialog'); modal.setAttribute('aria-modal','true'); modal.setAttribute('aria-labelledby','reportTitle');
    modal.innerHTML = `<div class="report-window">${ProfileHRReportView.render(report)}</div>`;
    const close = () => { modal.remove(); previous?.focus(); };
    document.body.append(modal); $('#closeReport',modal).onclick = close; $('#closeReport',modal).focus();
    $('#printReport',modal).onclick = () => window.print();
    $('#copyReport',modal).onclick = async () => { try { await navigator.clipboard.writeText($('.report-window',modal).innerText); toast('Report copied'); } catch { toast('Clipboard unavailable. Select the report text to copy.'); } };
    modal.onkeydown = event => {
      if (event.key === 'Escape') close();
      if (event.key === 'Tab') { const items=modal.querySelectorAll('button,a[href]'),first=items[0],last=items[items.length-1]; if(event.shiftKey && document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first.focus();} }
    };
  }

  async function loadReportHistory(page = 0) {
    const panel=$('#reportHistory'); if(!panel)return;
    try { const result=await api(`/api/reports?page=${page}`);
      panel.innerHTML=`<div class="panel-head"><h2>Report history</h2><span class="pill">SAVED REPORTS</span></div><div class="candidate-list">${result.reports.length ? result.reports.map(r=>`<div class="candidate-item"><div><strong>${esc(r.source)}</strong><div class="candidate-meta">${esc(r.sourceUrl || 'Candidate report')} · ${dateLabel(r.createdAt)}</div></div><button class="btn btn-small" data-open-saved="${esc(r.id)}">Open report</button></div>`).join('') : '<div class="empty-state">Your completed analyses will appear here.</div>'}</div><div class="inline-row"><button class="btn btn-small" id="previousReports" ${page ? '' : 'disabled'}>Previous</button><button class="btn btn-small" id="nextReports" ${result.hasMore ? '' : 'disabled'}>Next</button></div>`;
      panel.querySelectorAll('[data-open-saved]').forEach(button=>button.onclick=async()=>{try{const saved=await api(`/api/reports/${encodeURIComponent(button.dataset.openSaved)}`);showReport(saved.report);}catch(error){toast(error.message);}});
      $('#previousReports').onclick=()=>loadReportHistory(page-1);$('#nextReports').onclick=()=>loadReportHistory(page+1);
    } catch(error) { panel.textContent=`Report history unavailable: ${error.message}`; }
  }

  async function deleteCandidate(id) {
    if (!confirm('Delete this candidate submission and all associated reports from your workspace?')) return;
    try { await api(`/api/candidates/${encodeURIComponent(id)}`, { method: 'DELETE' }); await dashboard(); toast('Candidate and reports deleted'); }
    catch (error) { toast(error.message); }
  }

  async function loadBilling() {
    try{const history=await api('/api/billing/history');$('#billingRows').innerHTML=history.subscriptions.map(s=>`<p><strong>${esc(s.planKey)}</strong> · ${esc(s.status)}${s.pendingPlanKey ? ` · Next cycle: ${esc(s.pendingPlanKey)}`:''} · ${dateLabel(s.currentEnd)}</p>`).join('')+history.payments.map(p=>`<div class="candidate-item"><span>${money(p.amountPaise)} ${esc(p.currency)} · ${esc(p.status)}</span><small>${dateLabel(p.recordedAt)}</small></div>`).join('') || '<p class="small-hint">Free plan · No payment records.</p>';}catch(e){$('#billingRows').textContent=e.message;}
  }

  async function bindPlanButtons() {
    document.querySelectorAll('[data-plan]').forEach((button) => {
      button.onclick = async () => {
        const planKey = ({ Starter: 'starter', 'Recruiter Pro': 'pro', Agency: 'agency' })[button.dataset.plan];
        if (!planKey) return;
        button.disabled = true;
        try {
          const result = await api('/api/billing/checkout', { method: 'POST', body: { planKey } });
          if (!window.Razorpay) await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.onload=resolve;script.onerror=()=>reject(new Error('Razorpay Checkout could not load.'));document.head.append(script);});
          const checkout=new window.Razorpay({key:result.keyId,subscription_id:result.subscriptionId,name:'ProfileHR',description:'Monthly recruiter workspace subscription',theme:{color:'#2563EB'},handler:async payment=>{try{const verified=await api('/api/billing/verify',{method:'POST',body:payment});toast(verified.message);await dashboard();}catch(error){toast(error.message+' Use Synchronize billing to check provider status.');}},modal:{ondismiss:()=>{button.disabled=false;toast('Checkout closed. No paid access is granted without provider confirmation.');}}});
          checkout.on('payment.failed',()=>{button.disabled=false;toast('Payment was not completed. Check billing status before retrying.');});checkout.open();
        } catch (error) { toast(error.message); button.disabled = false; }
      };
    });
  }

  function forgotPasswordPage() {
    header.innerHTML = `<button class="btn btn-ghost" id="backSignIn">← Sign in</button>`;
    app.innerHTML = `<section class="auth-wrap"><div class="auth-card"><div class="eyebrow">ACCOUNT RECOVERY</div><h1>Forgot your password?</h1><p>Enter the email address linked to your ProfileHR account. We’ll provide a one-time reset link if the account exists.</p><form id="forgotForm"><div class="field"><label for="forgotEmail">Work email</label><input id="forgotEmail" name="email" type="email" required autocomplete="email"></div><button class="btn btn-primary" style="width:100%" type="submit">Send reset link ↗</button><div id="forgotMessage" class="notice hidden" style="margin-top:13px"></div><div id="forgotError" class="notice error hidden" style="margin-top:13px"></div></form></div></section>`;
    $('#backSignIn').onclick = () => authPage('login');
    $('#forgotForm').onsubmit = async (event) => {
      event.preventDefault();
      const button = $('button[type="submit"]', event.currentTarget);
      const messageBox = $('#forgotMessage');
      const errorBox = $('#forgotError');
      messageBox.classList.add('hidden'); errorBox.classList.add('hidden');
      button.disabled = true; button.textContent = 'Requesting link…';
      try {
        const result = await api('/api/auth/forgot-password', { method: 'POST', auth: false, body: { email: $('#forgotEmail').value.trim() } });
        messageBox.textContent = result.message;
        if (result.developmentResetUrl) {
          const link = document.createElement('a');
          link.href = result.developmentResetUrl; link.textContent = 'Open one-time password reset link';
          link.className = 'text-link'; link.style.display = 'inline-block'; link.style.marginTop = '10px';
          messageBox.append(document.createElement('br'), link);
        }
        messageBox.classList.remove('hidden');
      } catch (error) { errorBox.textContent = error.message; errorBox.classList.remove('hidden'); }
      finally { button.disabled = false; button.textContent = 'Send reset link ↗'; }
    };
  }

  function resetPasswordPage(token) {
    header.innerHTML = `<a class="text-link" href="/">ProfileHR home ↗</a>`;
    app.innerHTML = `<section class="auth-wrap"><div class="auth-card"><div class="eyebrow">ACCOUNT RECOVERY</div><h1>Set a new password</h1><p>Choose a password between 10 characters and no more than 72 UTF-8 bytes. This reset link can only be used once and expires after 30 minutes.</p><form id="resetForm"><div class="field"><label for="newPassword">New password</label><input id="newPassword" name="password" type="password" minlength="10" maxlength="72" required autocomplete="new-password"></div><div class="field"><label for="confirmPassword">Confirm new password</label><input id="confirmPassword" type="password" minlength="10" maxlength="72" required autocomplete="new-password"></div><button class="btn btn-primary" style="width:100%" type="submit">Reset password ↗</button><div id="resetMessage" class="notice hidden" style="margin-top:13px"></div><div id="resetError" class="notice error hidden" style="margin-top:13px"></div></form></div></section>`;
    $('#resetForm').onsubmit = async (event) => {
      event.preventDefault();
      const password = $('#newPassword').value;
      const errorBox = $('#resetError'); const messageBox = $('#resetMessage');
      errorBox.classList.add('hidden'); messageBox.classList.add('hidden');
      if (password !== $('#confirmPassword').value) { errorBox.textContent = 'The passwords do not match.'; errorBox.classList.remove('hidden'); return; }
      const button = $('button[type="submit"]', event.currentTarget);
      button.disabled = true; button.textContent = 'Resetting password…';
      try {
        const result = await api('/api/auth/reset-password', { method: 'POST', auth: false, body: { token, password } });
        messageBox.textContent = result.message;
        const signIn = document.createElement('a'); signIn.href = '/'; signIn.textContent = 'Return to sign in'; signIn.className = 'text-link'; signIn.style.display = 'inline-block'; signIn.style.marginTop = '10px';
        messageBox.append(document.createElement('br'), signIn); messageBox.classList.remove('hidden');
        event.currentTarget.reset();
      } catch (error) { errorBox.textContent = error.message; errorBox.classList.remove('hidden'); }
      finally { button.disabled = false; button.textContent = 'Reset password ↗'; }
    };
  }

  async function candidateIntake(token) {
    header.innerHTML = `<a class="text-link" href="/">ProfileHR home ↗</a>`;
    let invite;
    try { invite = await api(`/api/intake/${encodeURIComponent(token)}`, { auth: false }); }
    catch (e) { app.innerHTML = `<section class="auth-wrap"><div class="auth-card"><h1>Request unavailable</h1><p>${esc(e.message)}</p></div></section>`; return; }
    app.innerHTML = `<section class="candidate-form-wrap"><div class="eyebrow">CANDIDATE PROFILE SUBMISSION</div><h1>Share your professional profile.</h1><p><strong>${esc(invite.organizationName)}</strong> invited you to submit professional information for its recruitment review. You control what you submit. ProfileHR does not access your LinkedIn page or ask for LinkedIn credentials.</p><div class="notice">Only submit information you are comfortable sharing with this organisation. Your submission is retained for up to ${invite.retentionDays} days by default, unless deleted sooner. The organisation can see submitted fields and the GitHub public metadata report generated from the username you provide.</div><form id="candidateForm" class="panel candidate-form">
      <h3>ABOUT YOU</h3><div class="form-grid"><div class="field"><label for="candidateName">Full name *</label><input id="candidateName" name="name" required maxlength="100" value="${esc(invite.candidateName || '')}"></div><div class="field"><label for="candidateEmail">Email</label><input id="candidateEmail" name="email" type="email" maxlength="180" value="${esc(invite.candidateEmail || '')}"></div><div class="field span-2"><label for="headline">Professional headline</label><input id="headline" name="headline" maxlength="240" placeholder="e.g. Backend Engineer · Node.js · PostgreSQL"></div><div class="field"><label for="location">Location (optional)</label><input id="location" name="location" maxlength="160"></div><div class="field"><label for="linkedinUrl">LinkedIn profile URL (optional)</label><input id="linkedinUrl" name="linkedinUrl" placeholder="https://www.linkedin.com/in/…"></div><div class="field span-2"><label for="about">About / summary</label><textarea id="about" name="about" maxlength="4000" placeholder="Paste or write a short summary you choose to share."></textarea><small>Do not paste private messages, contact lists, or information about other people.</small></div><div class="field span-2"><label for="experienceText">Experience and education highlights</label><textarea id="experienceText" name="experienceText" maxlength="4000" placeholder="Role, organisation, dates, key work, education or certifications."></textarea></div><div class="field span-2"><label for="linkedinSkills">Skills you want to disclose</label><input id="linkedinSkills" name="linkedinSkills" maxlength="1000" placeholder="JavaScript, React, SQL, Product Management"><small>Comma-separated. These are self-reported skill labels, not independently verified credentials.</small></div></div>
      <h3>OPTIONAL LINKEDIN CONTEXT</h3><div class="form-grid"><div class="field"><label for="followers">Follower count (optional)</label><input id="followers" name="linkedinFollowers" type="number" min="0" max="100000000" placeholder="e.g. 850"></div><div class="field"><label for="connections">Connection count (optional)</label><input id="connections" name="linkedinConnections" type="number" min="0" max="100000000" placeholder="e.g. 500"></div><div class="field"><label for="postRecency">Most recent public post</label><select id="postRecency" name="linkedinPostRecency"><option value="NOT_SHARED">Prefer not to share</option><option value="WITHIN_30_DAYS">Within the last 30 days</option><option value="WITHIN_90_DAYS">Within the last 90 days</option><option value="OLDER_THAN_90_DAYS">More than 90 days ago</option><option value="NONE">I do not post publicly</option></select></div><div class="field"><label for="lastPostAt">Date of most recent post (optional)</label><input id="lastPostAt" name="linkedinLastPostAt" type="date"></div></div>
      <h3>OPTIONAL GITHUB PROFILE</h3><div class="field"><label for="github">GitHub username</label><input id="github" name="githubUsername" maxlength="40" placeholder="e.g. octocat"><small>ProfileHR will request public profile and public repository metadata from GitHub's API. It will not access private repositories.</small></div>
      <h3>CONSENT & SUBMISSION</h3><label class="checkline"><input type="checkbox" name="consent" id="consent" required><span>I confirm that I am the person described, that I am voluntarily submitting these details to <strong>${esc(invite.organizationName)}</strong> for recruitment review, and that I have read the <a href="/privacy.html" class="text-link" target="_blank">Privacy Notice</a>. I understand that LinkedIn details are self-supplied, GitHub public metadata may be retrieved for the username I provide, and I can ask the inviting organisation to correct or delete my submission.</span></label><button class="btn btn-primary" style="width:100%" type="submit">Submit profile and consent ↗</button><div id="candidateError" class="notice error hidden" style="margin-top:12px"></div></form></section>`;
    $('#candidateForm').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const payload = Object.fromEntries(fd.entries());
      payload.consent = $('#consent').checked;
      payload.linkedinFollowers = payload.linkedinFollowers || null;
      payload.linkedinConnections = payload.linkedinConnections || null;
      const button = $('button[type="submit"]', e.currentTarget);
      button.disabled = true; button.textContent = 'Submitting securely…';
      try {
        const result = await api(`/api/intake/${encodeURIComponent(token)}`, { method: 'POST', auth: false, body: payload });
        app.innerHTML = `<section class="auth-wrap"><div class="auth-card"><div class="eyebrow">SUBMISSION COMPLETE</div><h1>Thank you.</h1><p>${esc(result.message)}</p><div class="notice">You can contact the organisation that invited you to request correction or deletion of your submission.</div></div></section>`;
      } catch (error) { $('#candidateError').textContent = error.message; $('#candidateError').classList.remove('hidden'); button.disabled = false; button.textContent = 'Submit profile and consent ↗'; }
    };
  }

  async function teamRegistration(token) {
    header.innerHTML = `<a class="text-link" href="/">ProfileHR home ↗</a>`;
    app.innerHTML = `<section class="auth-wrap"><div class="auth-card"><div class="eyebrow">TEAM INVITATION</div><h1>Join a ProfileHR workspace</h1><p>Complete your account using the email address to which this invite was sent.</p><form id="teamForm"><div class="field"><label>Your name</label><input name="name" required maxlength="80"></div><div class="field"><label>Invited email</label><input name="email" type="email" required></div><div class="field"><label>Password</label><input name="password" type="password" minlength="10" required></div><button class="btn btn-primary" style="width:100%">Accept invitation</button><div id="teamError" class="notice error hidden" style="margin-top:12px"></div></form></div></section>`;
    $('#teamForm').onsubmit = async (e) => {
      e.preventDefault();
      try { const result = await api(`/api/team/register/${encodeURIComponent(token)}`, { method: 'POST', auth: false, body: Object.fromEntries(new FormData(e.currentTarget).entries()) }); setToken(result.token); dashboard(); }
      catch (error) { $('#teamError').textContent = error.message; $('#teamError').classList.remove('hidden'); }
    };
  }

  function legalPage(page) {
    header.innerHTML = `<a class="text-link" href="/">← ProfileHR</a>`;
    const content = {
      'privacy.html': `<div class="eyebrow">LEGAL · PRIVACY NOTICE</div><h1>ProfileHR Privacy Notice</h1><p class="muted">Last updated: 14 November 2026 · This template must be reviewed by Indian privacy counsel before public launch.</p><h3>What we process</h3><p>Account name, work email, password hash, workspace membership, billing subscription identifiers and usage counts. When a recruiter creates a consent request, the candidate may voluntarily submit name, email, headline, location, summary, experience, skills, LinkedIn URL and optional activity counts, plus a public GitHub username. ProfileHR stores the consent timestamp and notice version.</p><h3>Sources and use</h3><p>Recruiters may submit candidate-provided or formally authorized information for LinkedIn analysis. ProfileHR detects the URL and does not retrieve LinkedIn page content. GitHub analysis retrieves public repository information, documentation and dependency manifests. Reports are saved in the authenticated workspace and consume a report quota unit. Recruiters must provide required notices and document their processing authority.</p><h3>Purpose and retention</h3><p>Data is used to create candidate-authorized profile summaries for recruitment review, operate the workspace, enforce subscription quotas and secure the service. Candidate submissions are scheduled for deletion after 180 days by default (configurable from 30 to 365 days); a workspace owner can delete a submission earlier. Backups and provider logs may persist for a limited period described in the production privacy policy.</p><h3>Sharing and processors</h3><p>Candidate reports are visible to the recruiting organisation and its authorized workspace users. Hosting, database and payment providers may process account or billing metadata to provide the service. Card/UPI credentials are handled by Razorpay, not stored by ProfileHR. When the server enables Gemini and the recruiter selects it, public repository evidence is sent to Google for inferred explanations. LinkedIn submissions are processed locally on the ProfileHR server.</p><h3>Rights and requests</h3><p>Candidates should contact the recruiting organisation that invited them to request access, correction, deletion or withdrawal. The organisation controls its recruitment purpose and must respond appropriately. Contact support@profilehr.in for platform issues. The production operator must publish a verified grievance contact and statutory disclosures before launch.</p><h3>Security</h3><p>Production deployment must use HTTPS, encrypted backups, restricted database access, secret management, least-privilege hosting, rate limits and security monitoring. Passwords are hashed. Extension API keys are stored as SHA-256 hashes and shown only once.</p><h3>Chrome extension disclosure</h3><p>The extension detects a supported active tab URL after user invocation. When analysis is requested, it sends that URL and authorized inputs to the configured workspace using the revocable extension key. It does not inject scripts into LinkedIn or read general browsing history. See the Chrome Web Store Limited Use policy.</p>`,
      'terms.html': `<div class="eyebrow">LEGAL · TERMS OF SERVICE</div><h1>ProfileHR Terms of Service</h1><p class="muted">Last updated: 14 November 2026 · Draft template; obtain legal review before launch.</p><h3>Service</h3><p>ProfileHR is a workflow tool that generates structured summaries of candidate-submitted profile information and selected public GitHub metadata. It is not an applicant tracking system, background-check service, credential verifier, psychometric test or employment decision system.</p><h3>Customer responsibilities</h3><p>Customers must have a lawful basis and appropriate candidate authorization for each submission, provide the required notices, use reports only for the stated recruitment purpose, maintain appropriate access controls and delete or correct information when required. Customers must not submit confidential or special-category information unless legally permitted and necessary.</p><h3>Accuracy and limitations</h3><p>Candidate-submitted LinkedIn fields may be incomplete or inaccurate. GitHub data is public, sampled and subject to API limits. Skill labels, repository counts, follower counts and activity do not establish expertise or job suitability. Customers must verify relevant claims directly and make human-led decisions.</p><h3>Subscriptions</h3><p>Paid plans are billed monthly through Razorpay. Access is activated only after payment provider confirmation. Report quotas reset monthly. Customers can request cancellation through the workspace; cancellation timing is subject to the provider's subscription state and applicable law. Fees, GST and taxes will be shown at checkout/invoices.</p><h3>Acceptable use</h3><p>No scraping of LinkedIn or other sites in violation of their terms; no access-control bypass, unlawful profiling, discrimination, automated rejection or resale of candidate data. Customers are responsible for notices and responses to candidate rights requests.</p><h3>Availability and liability</h3><p>The service is provided on an evolving basis. To the maximum extent permitted by law, ProfileHR disclaims warranties about third-party data accuracy and availability. These terms do not limit rights that cannot lawfully be excluded under Indian law.</p><h3>Contact</h3><p>Operator identity, registered business address, grievance officer and support details must be completed by the actual business before launch. Contact support@profilehr.in.</p>`,
      'refunds.html': `<div class="eyebrow">LEGAL · BILLING</div><h1>Subscription & Refund Policy</h1><p class="muted">Last updated: 14 November 2026 · Draft template; confirm against Razorpay merchant terms and Indian consumer law before launch.</p><h3>Billing</h3><p>ProfileHR subscriptions are monthly and billed in INR via Razorpay. The checkout page will show the price, applicable taxes, billing frequency and recurring-payment authorization before payment.</p><h3>Cancellation</h3><p>Workspace owners can request cancellation from the billing panel. Where supported, cancellation is scheduled at the end of the current billing cycle. Paid access remains governed by the confirmed provider subscription state.</p><h3>Refund requests</h3><p>For duplicate charges, unauthorized transactions, material service outages or billing errors, email support@profilehr.in with the workspace email and Razorpay payment/subscription reference. Never email card, UPI PIN or banking credentials. Refund eligibility and timelines will be assessed under the final published merchant policy and applicable law.</p><h3>Free plan</h3><p>The free tier has no subscription charge and includes a limited monthly report allowance. No payment method is required to use the free tier.</p><h3>Operator details</h3><p>Insert the legal business name, registered address, support email and grievance contact before accepting payments.</p>`
    };
    app.innerHTML = `<article class="panel" style="max-width:820px;margin:20px auto;line-height:1.7;font-size:13px">${content[page] || '<h1>Legal page not found</h1>'}</article>`;
  }

  async function init() {
    const path = location.pathname;
    const intake = path.match(/^\/c\/([^/]+)/);
    const team = path.match(/^\/team\/([^/]+)/);
    if (path === '/forgot-password') return forgotPasswordPage();
    if (path === '/reset-password') {
      const resetToken = location.hash.startsWith('#') ? location.hash.slice(1) : '';
      history.replaceState(null, '', '/reset-password');
      return resetPasswordPage(resetToken);
    }
    if (intake) return candidateIntake(decodeURIComponent(intake[1]));
    if (team) return teamRegistration(decodeURIComponent(team[1]));
    if (['privacy.html', 'terms.html', 'refunds.html'].includes(path.split('/').pop())) return legalPage(path.split('/').pop());
    if (getToken()) return dashboard();
    return landing();
  }
  init().catch((error) => { app.innerHTML = `<div class="notice error">${esc(error.message)}</div>`; });
})();
