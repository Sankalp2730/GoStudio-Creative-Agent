# Windows Setup Guide (VS Code + PowerShell)

## 1. Prerequisites

Install:
- Node.js **22.22.0 or later**.
- Git for Windows.
- Visual Studio Code.

Open the VS Code terminal using **Terminal → New Terminal**. The examples below use PowerShell.

Check the installations:

```powershell
node -v
npm -v
git --version
```

## 2. Download the repository

From the folder where you want the project to live:

```powershell
git clone https://github.com/Sankalp2730/GoStudio-Creative-Agent.git
cd GoStudio-Creative-Agent
```

If the folder already exists, open that folder in VS Code and update it:

```powershell
git pull origin main
```

## 3. Install dependencies

```powershell
npm install
```

## 4. Create the environment file

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Open the new `.env` file in VS Code and set:

```env
FAL_KEY=your_actual_fal_agent_key
PORT=8787
```

Create the key in the fal dashboard: https://fal.ai/dashboard/keys. Select the AGENT permission preset. Never commit `.env`; it is ignored by Git.

## 5. Run the app

```powershell
npm run dev
```

Open http://localhost:5173 in Chrome. Keep the terminal running. The frontend runs on port 5173 and proxies API calls to the Express server on port 8787.

## 6. Update after a code fix

Stop the running development processes with Ctrl+C, then:

```powershell
git pull origin main
npm install
npm run dev
```

Refresh the browser. Use Ctrl+Shift+R for a hard refresh if the old page remains cached.

## 7. Production build checks

```powershell
npm run build
node --check server/index.js
```

The production server can serve the built frontend after running:

```powershell
npm start
```

## Common notes

- Run commands in the VS Code terminal, not in the browser address bar.
- Run commands from the repository folder (the terminal path should end in `GoStudio-Creative-Agent`).
- Do not close the terminal while using the local app.
- Do not paste the fal key into a screenshot, GitHub, or chat.
- The “API key configured” label only means a non-empty key exists in the server environment; successful generation still needs a real request test.
