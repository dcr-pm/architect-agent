# 🏗️ The Architect's Intern

AI-powered campaign data architecture agent for 10 marketing automation platforms (SFMC, Braze, Adobe, HubSpot, Klaviyo, Iterable, SendGrid, Mailchimp, Customer.io, Marketo).

## Deploy to Netlify (step by step)

### 1. Create GitHub repo

Go to [github.com/new](https://github.com/new) and create a new repo called `architect-agent` (public or private).

Then in your terminal:

```bash
cd architect-agent
git init
git add .
git commit -m "🏗️ Initial commit - The Architect's Intern"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/architect-agent.git
git push -u origin main
```

### 2. Deploy to Netlify

1. Go to [app.netlify.com](https://app.netlify.com)
2. Click **"Add new site"** → **"Import an existing project"**
3. Connect your GitHub account and select the `architect-agent` repo
4. Build settings should auto-detect from `netlify.toml`:
   - Build command: `npm run build`
   - Publish directory: `dist`
5. Click **"Deploy site"**

### 3. Add your API key

1. In Netlify dashboard → your site → **Site configuration** → **Environment variables**
2. Click **"Add a variable"**
3. Key: `ANTHROPIC_API_KEY`
4. Value: your Anthropic API key (get one at [console.anthropic.com/settings/keys](https://console.anthropic.com/settings/keys))
5. Click **Save**
6. Go to **Deploys** → **Trigger deploy** → **Deploy site** (to pick up the new env var)

Your site is now live! 🎉

## Local development

```bash
npm install
npx netlify dev
```

This starts both the Vite dev server and the Netlify Functions locally.
For local dev, create a `.env` file:

```bash
cp .env.example .env
# edit .env and add your API key
```

## How it works

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────┐
│   Browser    │────▶│ Netlify Function  │────▶│ Claude API  │
│  (React UI)  │◀────│ /api/claude       │◀────│  (Sonnet)   │
└─────────────┘     └──────────────────┘     └─────────────┘
                     API key stays here
                     (never in browser)
```

The React frontend sends requests to `/api/claude`, which Netlify redirects to a serverless function. The function adds your API key and proxies to Anthropic. Your key never touches the browser.

## Project structure

```
architect-agent/
├── src/
│   ├── main.jsx              # React entry
│   └── App.jsx               # Full agent UI
├── netlify/
│   └── functions/
│       └── claude.mjs        # Serverless API proxy
├── netlify.toml              # Netlify build + redirect config
├── vite.config.js            # Dev server + proxy config
├── package.json
├── index.html
└── .env.example
```
