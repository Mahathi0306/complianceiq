# ComplianceIQ

KYC and AML platform: customer onboarding, transaction monitoring, risk assessment, alerts and case investigation.

Stack: React, Node.js + Express, MongoDB, FastAPI (LLM).

## Run (MongoDB must be running)

```
cd server && cp .env.example .env && npm install && npm run seed && npm run dev
cd ai-service && pip install -r requirements.txt && uvicorn app.main:app --port 8000
cd client && npm install && npm run dev
```

Open http://localhost:5173. `npm run seed` RESETS the database.

Set `ANTHROPIC_API_KEY` before starting the AI service to use the LLM. Without it, fixed templates are used.

Logins (password `Passw0rd!2024`): admin@, analyst@, reviewer@complianceiq.dev
