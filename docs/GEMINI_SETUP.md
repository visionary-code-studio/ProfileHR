# Server-side Gemini setup

ProfileHR calls Gemini only for optional explanations of public GitHub repository evidence. The recruiter must select the Gemini checkbox for that analysis. LinkedIn data is never sent to Gemini. The deterministic report works without AI.

1. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/app/apikey). Check that your project has access to `gemini-3.5-flash-lite`.
2. In the **web server's** environment (Render service Environment page, or local `server/.env`), set:

   ```dotenv
   AI_ENABLED=true
   GEMINI_MODEL=gemini-3.5-flash-lite
   GEMINI_API_KEY=your_key_from_ai_studio
   ```

3. Restart or redeploy the server. Do not put the key in `extension/`, `server/public/`, a browser setting, Git, or the Render blueprint file. The Render blueprint already declares `GEMINI_API_KEY` as a secret field but defaults `AI_ENABLED` to `false`; set it to `true` in the deployed service.
4. In ProfileHR, analyse a public GitHub repository with the Gemini checkbox selected. Open the saved report and check **AI status**. `generated` means Gemini returned evidence-cited insights. `unavailable` means the provider call failed or returned invalid citations. `disabled` means a setting, key, consent, or GitHub evidence was absent. Test with a repository that has a README or root manifest.

No API call is made for LinkedIn reports. The service sends bounded public repository facts to Google only after explicit recruiter selection. Apply your production privacy notice and provider terms before enabling this for customers.
