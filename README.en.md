# AMC WebUI

<p align="center">
  <a href="./README.md">中文</a> | <a href="./README.en.md">English</a>
</p>

<div align="center">

  <p>
    <strong>An all-in-one Model Console WebUI centered on Gemini native capabilities, with OpenAI-compatible standard chat support.</strong>
  </p>

  <p>
    <a href="https://all-model-chat.pages.dev/" target="_blank">
      <img src="https://img.shields.io/badge/Live_Demo-Cloudflare_Pages-6366f1?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Live Demo">
    </a>
    <a href="https://all-model-chat-docs.pages.dev/" target="_blank">
      <img src="https://img.shields.io/badge/Documentation-Official-8b5cf6?style=for-the-badge&logo=astro&logoColor=white" alt="Documentation">
    </a>
    <a href="https://github.com/yeahhe365/AMC-WebUI/actions/workflows/ci.yml" target="_blank">
      <img src="https://img.shields.io/github/actions/workflow/status/yeahhe365/AMC-WebUI/ci.yml?branch=main&style=for-the-badge&label=CI" alt="CI">
    </a>
    <a href="https://github.com/yeahhe365/AMC-WebUI/releases" target="_blank">
      <img src="https://img.shields.io/github/v/release/yeahhe365/AMC-WebUI?style=for-the-badge&color=3b82f6" alt="Release">
    </a>
    <img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" alt="License">
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React">
    <img src="https://img.shields.io/badge/TypeScript-5.5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
    <img src="https://img.shields.io/badge/Tailwind-4.2-38BDF8?style=flat-square&logo=tailwind-css&logoColor=white" alt="Tailwind">
    <img src="https://img.shields.io/badge/Gemini_SDK-3.9%2B-8E75B2?style=flat-square&logo=google&logoColor=white" alt="Gemini SDK">
    <img src="https://img.shields.io/badge/PWA-Supported-5A0FC8?style=flat-square&logo=pwa&logoColor=white" alt="PWA">
  </p>

</div>

---

## Preview

<p align="center">
  <img src="./docs/screenshots/app-desktop-20260909.png" alt="AMC WebUI desktop preview" width="100%">
</p>

## Overview

**AMC WebUI** is a React 19-based all-in-one Model Console WebUI built around Google Gemini native capabilities, with an additional **OpenAI-compatible standard chat mode**. It is designed as a **Local-First** AI workspace: conversations are stored in the browser's IndexedDB by default, while an optional standalone backend lets you host Gemini credentials server-side and proxy API requests safely in trusted deployments.

The project currently focuses on one main application shape: a **Vite + React SPA**.

- **Standard mode**: local Vite development and static builds for day-to-day development or static hosting.
- **Docker mode**: a `web + api` deployment where regular Gemini requests call `/api/gemini/*`, third-party compatible requests go through `/api/openai/*`, and Live API uses the `/api/live` WebSocket full proxy.
- **Static frontend + standalone API mode**: deploy the frontend to Pages/CDN and run the Node API service separately.

> 📢 **Gemini Robotics-ER model migration notice (2026-08-01)**
> Support for `gemini-robotics-er-1.6-preview` has been dropped (the model was shut down on **2026-08-31**). The built-in Robotics model is now **`gemini-robotics-er-2-preview`**, defined once as the `ROBOTICS_MODEL` constant (`src/constants/modelConfiguration.ts`).
> If a Robotics request returns `403`, check the upstream error details, API key, project permissions, model availability, and API restrictions. Google's [API-key guide](https://ai.google.dev/gemini-api/docs/api-key) describes current and legacy key requirements. A status code alone does not identify the cause.

## API Modes

### Gemini Native

- The main feature path for Thinking, Live API, Gemini Files API, Deep Search, Google Search, code execution, image generation, and other Gemini-specific capabilities.
- Can be combined with AMC's Gemini proxy and server-managed credential flow.

### OpenAI Compatible

- A **standard chat** path with its own API keys, Base URL, and model list.
- Requests are sent to `POST {Base URL}/chat/completions`, which fits the OpenAI API, Gemini's OpenAI-compatible endpoint, and other providers that support `chat/completions`.
- Supports both non-streaming and streaming chat, plus common settings such as system prompt, `temperature`, and `top_p`.

Third-party connections also support OpenAI Responses and Anthropic protocols. Select the protocol matching the interface supplied by your provider.

### Important Notes

- OpenAI Compatible mode does **not overwrite** Gemini Native settings. Keys and model lists are managed separately.
- OpenAI Compatible mode currently does **not use the Gemini-native tool/generation pipeline**. Gemini-specific features mentioned in this README still depend on Gemini Native mode.
- The OpenAI-compatible Base URL should point to the API root, for example `https://api.openai.com/v1`. AMC appends `/chat/completions` automatically.

---

## Features

### Deep Thinking

- Gemini 3 / 4 use model-specific thinking levels. Some earlier models use token budgets.
- The thinking menu shows levels available for the current model.
- View thought summaries returned by the upstream and translate them on demand.

### Realtime Audio and Video

- Two-way realtime streaming with voice conversations.
- Screen sharing and visual understanding workflows.
- Audio visualization based on AudioWorklet.

### OpenUI visual replies

- Use the header wand to enable OpenUI for the current chat. Visual Layout above the composer organizes supplied text with OpenUI.
- Replies can stream metrics, tables, flows, checklists, and forms. Follow-up buttons and form submissions start a new turn.
- Markdown is the default. Separate renderers handle HTML and SVG code previews and Mermaid and Graphviz diagrams.

### Advanced File Handling

- Browser-side audio preprocessing and compression to reduce upload size. Audio token usage depends on the model's metering and audio duration.
- ZIP and folder import for codebase context.
- Supports images, PDFs, videos, audio files, text files, and more.
- Per-file-type control over Gemini Files API upload vs direct Base64 upload.
- Adjustable input detail levels: Unspecified, Low, Medium, and High. Ultra High is available for per-file image configuration.

### Productivity Workflow

- **Deep Search** enables Google Search and provides the model with a prompt for decomposing a question, searching in multiple turns, and cross-checking evidence. Actual steps depend on the model and upstream.
- **URL Context** enables Gemini URL Context. Page access depends on the upstream.
- Local Python sandbox based on Pyodide (WASM):
  - Ships micropip; numpy, pandas, and matplotlib are installed on demand when imported.
  - Detects imports automatically, and installs scipy and scikit-learn on demand when needed.
  - File mounting and generated file download support.
  - Matplotlib figures are captured as images using the Agg backend.
- TTS with 30 voices.
- File transcription with Gemini Transcribe 1 and live dictation with Gemini Transcribe Live 1.
- Gemini native image generation (Nano Banana) with aspect ratio, size, and quad-image options.

### Model Context Protocol (MCP)

- Full standard Model Context Protocol (MCP) support bridged through Node API endpoints (`/api/mcp/*`).
- Supports **stdio**, **SSE**, and **Streamable HTTP** transports (HTTP/SSE connections adhere to the `ENABLE_MCP_PRIVATE_HTTP` private-network security policy).
- External MCP tools request approval by default. Allow a call once or for the current session, or explicitly add it to the auto-approval list.
- Built-in tools use their own auto-approval lists. An auto-approved tool is not necessarily read-only.
- Complete browsing and management of MCP tools, Prompts, and Resources.
- Real-time connection status monitoring and developer logging.

### API Management

- Dual API modes: switch between Gemini Native and OpenAI Compatible request paths.
- Multiple API keys can be configured and rotated for requests that are not already locked to a key. Keys in the same project may share quota, so rotation does not guarantee avoiding rate limits.
- Isolated configuration: OpenAI Compatible mode uses its own keys, Base URL, and model list without mutating Gemini settings.
- Custom Gemini API proxy support through the native `baseUrl` configuration in the SDK.

### Internationalized UI

- Seven UI languages: English, Chinese, Japanese, Korean, Spanish, French, and German, plus a follow-system mode.
- Translated UI across chat, settings, sidebars, shortcuts, and related workflows.

### PWA

- Web App Manifest, Service Worker, and install/update prompts.
- Installable on desktop and mobile.
- Offline application shell support. Model responses and remote API features still require network access.
- Picture-in-Picture mode support.

### Usage and Pricing Logs

- Strict pricing mode uses stored billing metadata and the built-in price table to calculate supported costs. Provider invoices determine proxy pricing, discounts, taxes, and final charges.
- New chat, TTS, transcription, and some image generation requests record richer billing metadata.
- Text-only chats supplement `TEXT -> TEXT` modal evidence locally, so pricing can be shown for supported Gemini text models.
- Historical records with incomplete pricing evidence continue to show `—`.
- TTS, `image_generate`, and requests without a supported rate currently have unavailable costs, even when usage metadata is recorded.

### Cross-tab Synchronization

- BroadcastChannel notifies tabs in the same browser and origin about session and settings updates.
- Writes acquire Web Locks when supported, or run directly as IndexedDB transactions otherwise.

### Custom Keyboard Shortcuts

- Built-in keyboard shortcuts for new chat, opening logs, switching models, Picture-in-Picture, and more.
- All shortcuts are fully customizable.

### Safety Settings

- Five safety filter categories: harassment, hate speech, sexual content, dangerous content, and jailbreak protection.
- Each category can be independently configured with levels: Off / Block None / Block Few / Block Some / Block Most.
- All five default to Off, matching the Gemini API default for 2.5 and 3 models.

### Theme System

- Built-in Onyx (dark), Graphite (gray), Pearl (light, default), and Sepia (warm beige) themes.
- Supports automatic switching to follow the system theme.

### Data Management

- Full import/export for chat history, settings, and scenarios.
- Session grouping management.
- Session search (title + full-text content search).
- Logs and usage panels (local system logs, token use, and cost records when available).

---

## Quick Start

### Option 1: Standard Development

Node.js 26 is recommended for local development. The repository includes `.nvmrc`, and the main CI flow uses the same major version. Node.js 24 is the minimum supported version, and the Docker images are built on `node:24-slim`. The repository uses pnpm for dependency management (specified in `packageManager` and locked with `pnpm-lock.yaml`), and enables `engine-strict`, so installation fails on Node 27+ or Node 23 and older; run `nvm use` first when you want the recommended version.

```bash
git clone https://github.com/yeahhe365/AMC-WebUI.git
cd AMC-WebUI

# Install the package manager declared by the repository
npm install -g pnpm@11.22.0

# Install dependencies (pnpm only — the repo ships pnpm-lock.yaml exclusively)
pnpm install
pnpm dev
```

To inspect production bundle size, run:

```bash
pnpm run build:analyze
```

The command writes `dist/bundle-stats.html` for reviewing the main bundle, lazy chunks, and PWA precache boundaries.

Open `http://localhost:5175`, then open **Settings → Models & connections → Credential source**, enable **Use Custom API Settings** and enter your Gemini API key.

For local development, you can preconfigure frontend keys in a repository-root `.env.local`. The Gemini variable is used when custom API configuration is disabled. `VITE_OPENAI_API_KEY` supplies a fallback for OpenAI-compatible connections without their own key.

```bash
VITE_GEMINI_API_KEY=your_api_key_here
VITE_OPENAI_API_KEY=your_openai_compatible_key_here
```

Vite reads these variables during development and production builds. Values supplied through `VITE_*` at build time enter publicly readable frontend assets. Remove local keys before publishing and use the server-side `GEMINI_API_KEY` for deployment-managed credentials.

To configure third-party providers (OpenAI compatible and more):

1. Open **Settings → Models & connections**. Choose **Add Provider** for your first connection or **Third-Party Providers** to manage existing connections and add more.
2. Enter the provider API key, or preload `VITE_OPENAI_API_KEY` in `.env.local`.
3. Set the provider Base URL (for example `https://api.openai.com/v1`), and test connectivity and latency.
4. Sync or edit the model list in the provider details, then choose your default under **Settings → General → New chat model**.

Example Base URLs:

- OpenAI: `https://api.openai.com/v1`
- Gemini OpenAI-compatible endpoint: `https://generativelanguage.googleapis.com/v1beta/openai`
- Any other compatible provider: use the `/v1` root or equivalent root that serves `chat/completions`

### Option 2: Docker Compose (Recommended for Personal Use)

The Docker deployment contains two services:

- `web`: lightweight Node server serves the frontend and proxies `/api/*` to the API service.
- `api`: Node service providing Gemini proxy (`/api/gemini/*`), third-party compatible forwarding (`/api/openai/*`), Live API WebSocket proxy (`/api/live`), clipboard image reading, and MCP bridge.

Recommended: use the prebuilt GHCR images, no local build required (supports `linux/amd64` and `linux/arm64`):

```bash
docker compose pull
docker compose up -d
```

Build from local source instead:

```bash
pnpm install --frozen-lockfile
pnpm run build:docker
docker compose up -d --build
```

The default URL is `http://localhost:8080`. Stop it with:

```bash
docker compose down
```

Notes:

- Docker defaults to BYOK for personal deployments. After startup, enter your Gemini API key in **Settings → Models & connections → Credential source** for native chat and Live API. Configure compatible models on the same page via **Add Provider** or **Third-Party Providers**. You do not need to set `GEMINI_API_KEY` or `THIRD_PARTY_ROUTES` in `.env` or `docker-compose.yml`.
- The `web` image packages the already built local `dist/` directory.
- The `api` image uses pinned pnpm with the workspace lockfile and security overrides, then a frozen production deployment containing only API dependencies.
- After frontend or backend API changes, run `pnpm run build:docker` before rebuilding the Docker services.

> Security note
>
> The `web + api` proxy setup is intended for trusted self-hosted deployments. The default BYOK mode uses the API key stored in the browser settings for requests, and it is not a complete public multi-user API gateway. Add authentication, quotas, rate limiting, abuse protection, audit logging, and tenant isolation before exposing it publicly.
>
> For remote NAS access, place AMC behind a VPN such as Tailscale/WireGuard or a trusted reverse proxy with HTTPS and access control. Keep API port 3001 reachable only inside the Docker network. Five failed application-password checks trigger a 15-minute per-client in-memory throttle, which does not replace network-level protection.

### Runtime Configuration and Environment Variables

| Variable                          | Purpose                                                                                                                                                                                                                                                         | Public                | Docker default                              |
| :-------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------- | :------------------------------------------ |
| `GEMINI_API_KEY`                  | Optional server-managed Gemini API key; the browser BYOK key wins, and this key is used as a fallback                                                                                                                                                           | Server only           | Empty                                       |
| `LIVE_GEMINI_API_KEY`             | Optional dedicated server-managed Gemini API key for Live API; takes priority over `GEMINI_API_KEY`                                                                                                                                                             | Server only           | Empty                                       |
| `PORT`                            | Standalone API port; Compose fixes the internal API port at `3001`                                                                                                                                                                                              | Server only           | `3001`                                      |
| `WEB_PORT`                        | Host port mapped to the `web` frontend service                                                                                                                                                                                                                  | Host only             | `8080`                                      |
| `API_IMAGE`                       | API service image; override to pin a version tag or point at a private registry                                                                                                                                                                                 | Host only             | `ghcr.io/yeahhe365/amc-webui-api:latest`    |
| `WEB_IMAGE`                       | Web service image; override to pin a version tag or point at a private registry                                                                                                                                                                                 | Host only             | `ghcr.io/yeahhe365/amc-webui-web:latest`    |
| `NPM_REGISTRY`                    | npm registry used while installing API runtime dependencies during the image build (mainland China users may use a mirror)                                                                                                                                      | Build arg             | `https://registry.npmjs.org`                |
| `GEMINI_API_BASE`                 | Upstream Gemini API base URL                                                                                                                                                                                                                                    | Server only           | `https://generativelanguage.googleapis.com` |
| `ALLOWED_ORIGINS`                 | Comma-separated CORS allowlist for cross-origin deployments                                                                                                                                                                                                     | Server only           | Empty                                       |
| `TRUST_PROXY_HEADERS`             | Whether the API trusts the client-address header injected by the Docker web proxy                                                                                                                                                                               | Server only           | `true`                                      |
| `WEB_TRUST_PROXY_HOPS`            | Number of trusted reverse proxies in front of the web container; keep `0` for direct NAS access                                                                                                                                                                 | Web container         | `0`                                         |
| `ENABLE_MCP_STDIO`                | Enables `stdio` MCP server calls                                                                                                                                                                                                                                | Server only           | `false`                                     |
| `ENABLE_MCP_PRIVATE_HTTP`         | Allows the API service to call private or local HTTP MCP URLs                                                                                                                                                                                                   | Server only           | `false`                                     |
| `ENABLE_THIRD_PARTY_PRIVATE_HTTP` | Allows third-party routes to reach private or local HTTP endpoints such as Ollama                                                                                                                                                                               | Server only           | `false`                                     |
| `ENABLE_LIVE_WS_PROXY`            | Enables the `/api/live` WebSocket full proxy (on by default in Docker)                                                                                                                                                                                          | Server only           | `true`                                      |
| `LIVE_WS_IDLE_TIMEOUT_MS`         | Live WS idle reclamation timeout (milliseconds)                                                                                                                                                                                                                 | Server only           | `300000`                                    |
| `SERVER_KEY_PRIORITY`             | Key priority: `false` = browser BYOK key wins with server fallback; `true` = server key wins                                                                                                                                                                    | Server only           | `false`                                     |
| `THIRD_PARTY_ROUTES`              | JSON map of provider → { baseUrl, apiKey } for third-party routing (public HTTPS by default)                                                                                                                                                                    | Server only           | Empty                                       |
| `RUNTIME_SERVER_MANAGED_API`      | Enables the frontend server-managed credential flow by default; the key remains in the API container                                                                                                                                                            | Public runtime config | `true`                                      |
| `RUNTIME_USE_CUSTOM_API_CONFIG`   | Enables custom API configuration by default                                                                                                                                                                                                                     | Public runtime config | `true`                                      |
| `RUNTIME_USE_API_PROXY`           | Enables API proxy mode by default                                                                                                                                                                                                                               | Public runtime config | `true`                                      |
| `RUNTIME_API_PROXY_URL`           | Default Gemini proxy URL for the frontend                                                                                                                                                                                                                       | Public runtime config | `/api/gemini`                               |
| `RUNTIME_LIVE_API_BASE_URL`       | Frontend Live API proxy base URL (blank = browser connects directly to the official WS)                                                                                                                                                                         | Public runtime config | `/api/live`                                 |
| `RUNTIME_THIRD_PARTY_PROXY_URL`   | Frontend third-party compatible proxy base URL (blank = browser connects directly to the provider)                                                                                                                                                              | Public runtime config | `/api/openai`                               |
| `RUNTIME_PYODIDE_BASE_URL`        | Optional Pyodide runtime asset URL; when blank, same-origin `/pyodide/` is used                                                                                                                                                                                 | Public runtime config | Empty                                       |
| `ACCESS_PASSWORD`                 | Deployment password protecting API requests                                                                                                                                                                                                                     | **Server only**       | Empty                                       |
| `SERVER_ACCESS_TOKEN`             | Compatibility alias for `ACCESS_PASSWORD`                                                                                                                                                                                                                       | **Server only**       | Empty                                       |
| `RUNTIME_SERVER_ACCESS_PASSWORD`  | **Never shipped to the frontend**: used by the web container for WebSocket bridge authentication; the browser receives only a "password required" boolean                                                                                                       | Web container only    | Empty                                       |
| `VITE_STREAM_IDLE_TIMEOUT_MS`     | Frontend stream idle watchdog timeout (ms); injected at build time, so changes require a rebuild                                                                                                                                                                | Build time (public)   | `180000`                                    |
| `AMC_STREAM_JOB_*`                | Stream-job capacity, timeouts and in-memory history limits (see the docs-site Environment Variables page for each suffix); capacity, timeouts and replay `409` behavior are covered in the [optimization and operations notes](docs/optimization-2026-10-23.md) | Server only           | See the Environment Variables page          |
| `MCP_API_BASE_URL`                | Target API base URL that the Vite dev plugin forwards `/api/mcp` requests to during local development                                                                                                                                                           | Dev only (server)     | `http://127.0.0.1:3001`                     |

Public `RUNTIME_*` defaults are written into `runtime-config.js` at container startup and are readable by the browser. `RUNTIME_SERVER_ACCESS_PASSWORD` is used only by the web container.

The web container uses `RUNTIME_SERVER_ACCESS_PASSWORD` to add `x-access-token` to bridged WebSocket handshakes. The browser receives a `serverAccessPasswordRequired` boolean. A user-entered `ACCESS_PASSWORD` is saved in that browser's application settings. The shared password grants access to protected APIs and can be combined with network-level access controls. The public/runtime-config.js template keeps custom API configuration and proxy mode disabled for static builds. Docker overwrites it through `docker/web-server.js` using the defaults above.

A standalone Node API defaults `TRUST_PROXY_HEADERS` and `ENABLE_LIVE_WS_PROXY` to `false`, and its startup command does not automatically read `.env`. Compose injects declared variables from the root `.env` and defaults these two flags to `true`.

Live WebSocket deployment authentication accepts a request header or the HttpOnly cookie issued after verification. It no longer reads deployment passwords from URL query parameters, which can be recorded in proxy access logs. If a reverse proxy sits in front of the web container, ensure it sanitizes and generates `X-Forwarded-For` before configuring `WEB_TRUST_PROXY_HOPS`.

MCP `stdio` and private/local HTTP access are disabled by default. Enable `ENABLE_MCP_STDIO=true` or `ENABLE_MCP_PRIVATE_HTTP=true` only for trusted self-hosted deployments.

Default production builds copy Pyodide and scientific packages to `dist/pyodide/`. Downloads are pinned to the installed runtime's SHA-256 manifest and cached locally; browsers load packages on demand from the same origin. To use an external versioned asset host, run `PYODIDE_ASSETS_EXTERNAL=true pnpm run build` and set `RUNTIME_PYODIDE_BASE_URL` to a matching full directory URL such as `https://cdn.jsdelivr.net/pyodide/v0.29.5/full/`. Static deployments must set `pyodideBaseUrl` in `runtime-config.js`. Large Python assets remain excluded from the PWA precache.

Docker defaults to BYOK: after you enter an API key in Settings, regular Gemini proxy requests use the browser-provided key, and Live API goes through the `/api/live` WebSocket full proxy, which the `api` container bridges to the official `wss://generativelanguage…/BidiGenerateContent` endpoint. A browser key is forwarded when present (BYOK fallback); otherwise the server-managed `LIVE_GEMINI_API_KEY` or `GEMINI_API_KEY` is used.

If you want server-managed credentials for regular Gemini requests, set `GEMINI_API_KEY` and `RUNTIME_SERVER_MANAGED_API=true`. Live API and third-party requests follow the same rule: the browser key wins, falling back to the server key (unless `SERVER_KEY_PRIORITY=true`). A browser-local key is suitable for personal or trusted deployments, but it is not a server secret: scripts running in the same browser context, extensions, XSS, or device compromise may still read it.

Server-selected regular Gemini keys always use the administrator's trusted `GEMINI_API_BASE`, which may point to a local proxy. Browser upstream overrides apply only to browser BYOK keys. Stream limits, replay failures and build measurements are recorded in the [optimization and operations notes](docs/optimization-2026-10-23.md).

Third-party requests through `/api/openai/*` use a provider-template `x-third-party-provider` header to select a `THIRD_PARTY_ROUTES` entry, with `openai` as a fallback route. Without a route entry, the browser can supply its own key and Base URL. Public HTTPS is required by default. `ENABLE_THIRD_PARTY_PRIVATE_HTTP=true` permits HTTP or private targets. `SERVER_KEY_PRIORITY` controls key precedence. Static hosting defaults to direct provider connections and can use a proxy by configuring `thirdPartyProxyUrl` in `runtime-config.js`.

### Option 3: Cloudflare Pages + Standalone API

You can deploy the frontend to Cloudflare Pages and run `server/` as a separate service on a long-running Node host (a VM, a container process, or another long-lived Node process with persistent connections). Stream jobs keep in-memory state and Live relies on persistent WebSockets, so short-lived or serverless execution environments are not suitable:

1. Build and publish the frontend `dist` directory:

```bash
pnpm run build
```

2. Build and start the standalone API service:

```bash
pnpm run build:api
pnpm run start:api
```

3. Configure the backend URL and proxy mode in `runtime-config.js` in the published directory. Example:

```js
window.__AMC_RUNTIME_CONFIG__ = {
  serverManagedApi: true,
  useCustomApiConfig: true,
  useApiProxy: true,
  apiProxyUrl: 'https://your-api.example.com/api/gemini',
};
```

4. Set `GEMINI_API_KEY` in the backend environment if you want server-managed credentials for regular Gemini requests. For BYOK, you can omit it. For cross-origin deployments, optionally set `ALLOWED_ORIGINS=https://your-pages-domain.pages.dev`. In static deployments, Live API connects directly from the browser to the official service.

Additional notes:

- `server/` provides both the Gemini-native proxy and `/api/openai/*` third-party proxy. A static deployment connects directly to third-party providers when `thirdPartyProxyUrl` is unset.
- To use the standalone Node API for third-party requests, point `thirdPartyProxyUrl` at its `/api/openai` URL and configure the allowed frontend origin.

#### Optional: Use AIStudio2API as a Gemini-Compatible Backend

If you want to use Google AI Studio web accounts as the API source, we recommend deploying [AIStudio2API](https://github.com/Mag1cFall/AIStudio2API) as a third-party Gemini-compatible backend. It is a single Go service that fronts multiple Google accounts with Gemini Native API style `/v1beta/*` endpoints (it also speaks OpenAI Chat Completions, Responses and Anthropic Messages), streams natively, and supports image/video generation, TTS, Live and file uploads.

Example:

```text
RUNTIME_API_PROXY_URL=https://your-aistudio2api.example.com/v1beta
```

Open **Settings → Models & connections → Credential source** and enable **Use Custom API Settings**. Expand **Proxy and server access** on the same page, enable **Use Proxy Endpoint**, then enter the AIStudio2API Gemini-compatible Base URL, such as `http://localhost:2048/v1beta`. The API key entered in AMC WebUI should match the `PROXY_API_KEY` configured for the AIStudio2API deployment.

AIStudio2API provides Gemini-compatible Files endpoints for uploading and reusing attachments. Its current documentation also describes uploading inline attachments to the generating account's Drive, keeping them inline when Drive permission or storage quota is unavailable. Retention is determined by that proxy's implementation. See the [AIStudio2API API guide](https://github.com/Mag1cFall/AIStudio2API#api-使用).

AIStudio2API model access depends on its version, account subscription, and permissions. The custom Gemini URL controls regular requests. Live uses separate connection settings. Static hosting defaults to direct Google connections, and Docker's standard Live bridge connects to Google's official service.

The alternative project AIStudioToAPI uses browser automation with AI Studio Build App. Check its current documentation for endpoints, models, and deployment requirements. [AIStudioToAPI](https://github.com/iBUHub/AIStudioToAPI)

### Build and Preview

```bash
pnpm run build
pnpm run preview
```

The preview server is fixed to `http://localhost:4173` (`preview.port` with `strictPort` in `vite.config.ts`); if the port is busy it fails instead of picking another one.

### Quality Checks

```bash
pnpm run typecheck
pnpm run lint
pnpm run test
pnpm run knip
pnpm run build
pnpm run build:api

# Or run the full verification pipeline
pnpm run verify
```

To verify Gemini Code Execution related behavior:

```bash
pnpm run test:code-execution
```

This covers:

- MIME and upload strategy handling for text, CSV, and code files.
- Code Execution request construction and multi-turn history replay.
- Streaming `thoughtSignature` preservation.
- Live API display for `codeExecutionResult.output`.

For a manual API integration check with a real Gemini key:

```bash
GEMINI_API_KEY=your_key_here pnpm run verify:code-execution:api
```

Optional variable:

- `CODE_EXECUTION_MODEL`: override the default model, which is `gemini-3.8-flash`.

---

## Architecture

| Layer          | Stack                                                                                                    |
| :------------- | :------------------------------------------------------------------------------------------------------- |
| Core framework | React 19 + TypeScript 5.5 + Vite 7 + pnpm                                                                |
| Styling        | Tailwind CSS 4 + CSS variable based theme system                                                         |
| Persistence    | Native IndexedDB wrapper with Web Locks for cross-tab write safety                                       |
| Gemini SDK     | `@google/genai` 3.9+ for streaming, non-streaming, file upload, image generation, TTS, and transcription |
| Audio          | AudioWorklet API plus browser Worker based audio preprocessing and compression                           |
| Rendering      | React-Markdown + KaTeX + Highlight.js + Mermaid + Graphviz                                               |
| Python sandbox | Pyodide (WASM) in a Web Worker, installing scientific packages on demand at first import                 |
| API proxy      | Gemini proxy through `@google/genai` `httpOptions.baseUrl`                                               |
| PWA            | Web App Manifest + install/update event handling                                                         |
| Deployment     | Vite static build, Docker Compose (`web + api`), or Cloudflare Pages + standalone API                    |

When using server-managed mode for regular Gemini API requests in production, the frontend calls:

- `/api/gemini/*`

In static deployments Live API uses the browser-local API key to connect directly to the official Live service; in Docker deployments it defaults to the `/api/live` WebSocket full proxy.

---

## Project Structure

Core frontend areas include `src/components/`, `src/features/`, `src/hooks/`, `src/services/`, `src/i18n/`, `src/pwa/`, `src/schemas/`, and `src/test/`. At the repo root there are also shared web/API helpers in `shared/`, Vite plugin config in `vite/`, and helper scripts in `scripts/`.

Placement rules:

- `src/components/` contains renderable UI and UI-specific view models; reusable controls belong in `components/shared/`.
- `src/features/` contains domain capability boundaries such as message sending, local Python, audio processing, and the standard chat tool loop.
- `src/hooks/` contains React orchestration; hooks that are only a React entry point for one domain should keep naming close to that domain.
- `src/services/` contains external-system and persistence boundaries such as API clients, IndexedDB, logging, and object URL lifecycle management.
- `src/utils/` contains small cross-domain helpers without React state. Group related helpers under domain subdirectories (for example `utils/model/`, `utils/file/`, `utils/live-ui/`, `utils/export/`) instead of catch-all `*Helpers` buckets.
- `src/test/architecture/` contains structure and style guardrail tests that keep cleaned-up problems from returning.
- `shared/` contains pure logic used by both the web app and the Node API (image proxy, MCP config, private-network checks, and similar).
- Cross-directory imports inside `src` use the `@/` alias; same-directory imports keep `./`.

Chat and message directory boundaries:

- `components/chat/`: session chrome (composer, message-list orchestration, drag-and-drop overlays).
- `components/chat/message-list/`: message list entry plus list-level UI (scroll, selection toolbar, welcome screen).
- `components/message/`: single-message bubble, Markdown, attachments, and per-message export controls.
- `hooks/chat/message/`: React orchestration for per-message actions and TTS.
- `components/audio/` + `features/audio/`: recorder UI and audio processing (shared `audio` domain name).
- `components/pwa/`: PWA UI such as the update banner; `src/pwa/`: service worker and install runtime.

```text
AMC-WebUI/
├── src/                        # Frontend source code (Vite SPA)
│   ├── assets/                 # Model icons and static assets (model-icons etc.)
│   ├── components/             # UI for chat, message, layout, settings, modals, audio, and more
│   ├── features/               # Local Python (src/features/local-python/), message sending, scenarios, audio, and standard chat features
│   ├── hooks/                  # App, chat, input, data management, live API, and UI hooks
│   ├── services/               # API, IndexedDB, logging, object URL, and infrastructure services
│   ├── stores/                 # Zustand stores for chat, settings, and UI state
│   ├── utils/                  # Domain-subdirectory helpers (model / file / live-ui / export / chat)
│   ├── i18n/                   # Translation aggregation, coverage tests, and multilingual copy
│   ├── pwa/                    # Service worker, PWA registration, and install state
│   ├── runtime/                # Runtime config loading and public config mapping
│   ├── schemas/                # Zod configuration schemas
│   ├── contexts/               # I18n, WindowContext, and related providers
│   ├── constants/              # Models, prompts, shortcuts, themes, and app constants
│   ├── test/                   # Test utilities, fixtures, and architecture regression tests
│   ├── types/                  # TypeScript types
│   ├── styles/                 # Global styles, animations, and Markdown styles
│   ├── App.tsx                 # App root component
│   └── index.tsx               # React mount entry
├── server/                     # Standalone Node API (Gemini/OpenAI proxy, Live WS, MCP, etc.)
│   ├── src/
│   └── tsconfig.json
├── shared/                     # Shared web/API pure logic (image proxy, MCP, private network)
├── vite/                       # Vite plugins and chunk config
├── scripts/                    # Test and verification helper scripts
├── public/                     # Static assets and runtime-config.js template
├── e2e/                        # Playwright tests
├── docs/                       # Screenshots and model-logos (runtime icons live in src/assets/model-icons/)
├── docs-site/                  # Astro Starlight official documentation site source
├── docker/                     # Deployment helper scripts (for example web-server.js)
├── Dockerfile.api              # Node API container image build config
├── Dockerfile.web              # Web frontend container image build config
├── docker-compose.yml          # web + api deployment entry
├── .env.example                # Environment variables template
├── .nvmrc                      # Node.js recommended version declaration (v26)
├── pnpm-lock.yaml              # pnpm lockfile
├── vite.config.ts              # Vite config
├── playwright.config.ts        # E2E config
├── vitest.config.ts            # Unit and integration test config
├── eslint.config.js            # ESLint config
├── knip.json                   # Unused file/export analysis config
└── package.json                # Dependencies and scripts
```

---

## Gemini Native Model Lists

The lists below distinguish models included for new installations, connection-test options, and catalog entries that must be added manually. AMC model configuration does not guarantee access from an upstream account.

### Default model list (24 models)

| Type                               | Model IDs                                                                                                                                                                                |
| :--------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| General and multimodal             | `gemini-4-hydrogen`, `gemini-helium`, `gemini-4-carbon`, `gemini-4-neon`                                                                                                                 |
| Video generation and editing       | `gemini-omni-1.2-flash`                                                                                                                                                                  |
| Live and transcription             | `gemini-4-live`, `gemini-live-1`, `gemini-4-live-translate`, `gemini-transcribe-1`, `gemini-transcribe-live-1`                                                                           |
| Robotics and specialized workflows | `gemini-robotics-er-2-preview`, `gemini-robotics-er-2-streaming-preview`, `gemini-decision-1`, `gemini-decision-2`, `deep-research-preview-04-2026`, `deep-research-max-preview-04-2026` |
| Gemma 4                            | `gemma-4-31b-it`, `gemma-4-26b-a4b-it`                                                                                                                                                   |
| TTS                                | `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`                                                                                                                                      |
| Music generation                   | `lyria-4`                                                                                                                                                                                |
| Image generation                   | `gemini-nano-banana-3`, `gemini-nano-banana-2.1`, `gemini-3.1-flash-lite-image`                                                                                                          |

### Connection-test options (10 models)

`gemini-4-hydrogen`, `gemini-helium`, `gemini-4-carbon`, `gemini-4-neon`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-pro-preview`, `gemini-robotics-er-2-preview`, `gemma-4-31b-it`, `gemma-4-26b-a4b-it`

### Other registry entries to add manually (8 models)

`gemini-3.6-flash`, `gemini-3.8-live`, `gemini-3.8-live-extended-thinking`, `gemini-3.5-live-translate-preview`, `gemini-3-pro-image`, `lyria-3.5`, `lyria-3-clip-preview`, `lyria-3-pro-preview`

Connection-test models omitted from the default chat picker also need to be added manually to the chat-model list. Lyria, Decision, Deep Research, Live Translate, and Robotics Streaming have dedicated request flows that require corresponding upstream endpoints. Nano Banana size and aspect-ratio options depend on the AMC controls and parameters accepted upstream.

---

## Contributing

Contributions are welcome.

1. Report issues through [GitHub Issues](https://github.com/yeahhe365/AMC-WebUI/issues).
2. Fork the repository, create a feature branch, and open a Pull Request.
3. Support ongoing development by starring the project or visiting [Afdian](https://afdian.com/a/gemini-nexus).

---

## Related Community

- [Linux.do](https://linux.do/): an active Chinese tech community focused on AI, software development, resource sharing, and frontier technology discussions. Its vision is "a new ideal community", and its community culture emphasizes sincerity, friendliness, unity, and professionalism.

---

<div align="center">
  <p>Developed with :heart: by <strong>yeahhe365</strong></p>
</div>
