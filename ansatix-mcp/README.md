# ANSATIX AI Connect (v1)
Run: `npm install && npm test && npm start` (Node 18+). Endpoint: `/mcp` (Streamable HTTP, public, read-only).

## Deploy
Upload this folder to GitHub, create a Web Service on Render/Railway (build `npm install`, start `npm start`). Your URL: `https://YOUR-DOMAIN/mcp`.

## Connect
- Claude: Settings > Connectors > Add custom connector > paste URL. Upload `skills/ansatix-teacher` (zipped) as a Skill where your plan allows.
- ChatGPT (web): turn on Developer mode, add a custom MCP server with the URL. Depends on plan.
- Gemini: support depends on product and plan (e.g. Gemini CLI).

## Not included yet
Student login/OAuth, progress and history tools, REST/OpenAPI, AI Connect dashboard.
The vocabulary lists come from a published book series: get permission before making them public.
