# Chrome Web Store listing draft

**Name:** ProfileHR — Recruiter Workspace

**Short description:** Review public GitHub projects and authorised professional information in separate, evidence-based recruiter reports.

**Detailed description:** ProfileHR helps recruiters review public GitHub profiles and repositories, and candidate-provided or formally authorised LinkedIn information. Open a supported profile page, choose the corresponding analysis, and save a report to your ProfileHR workspace. Reports explain observed evidence, unknowns, follow-up questions and optional job requirement matches. You can revisit reports and print or save them as PDF. ProfileHR does not make hiring decisions.

LinkedIn pages are detected by URL only. The extension does not scrape LinkedIn or read page content. GitHub analysis uses public API data. Optional Gemini explanations of public repository evidence require a separate selection and server configuration.

**Permission explanation:** `activeTab` reads the current tab URL when the user opens ProfileHR; `storage` stores the workspace origin, revocable extension key and retry state. Optional host access connects to the workspace origin selected by the user. There are no content scripts or browsing-history permission.

**Manual fields before submission:** Verified operator/support contact, published privacy-policy URL, actual screenshot and promotional assets, final HTTPS workspace origin, extension ID and corresponding server CORS setting. Confirm these against the packaged build and the live service. Do not upload until the tests in `MANUAL_REVIEW.md` pass.
