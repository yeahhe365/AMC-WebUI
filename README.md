# AMC WebUI

<p align="center">
  <a href="./README.md">中文</a> | <a href="./README.en.md">English</a>
</p>

<div align="center">

  <p>
    <strong>All-in-one Model Console WebUI，以 Gemini 原生能力为主，同时支持 OpenAI 兼容标准聊天 API</strong>
  </p>

  <p>
    <a href="https://all-model-chat.pages.dev/" target="_blank">
      <img src="https://img.shields.io/badge/在线演示-Live_Demo-6366f1?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Online Demo">
    </a>
    <a href="https://all-model-chat-docs.pages.dev/" target="_blank">
      <img src="https://img.shields.io/badge/官方文档-Documentation-8b5cf6?style=for-the-badge&logo=astro&logoColor=white" alt="Documentation">
    </a>
    <a href="https://github.com/yeahhe365/AMC-WebUI/actions/workflows/ci.yml" target="_blank">
      <img src="https://img.shields.io/github/actions/workflow/status/yeahhe365/AMC-WebUI/ci.yml?branch=main&style=for-the-badge&label=CI" alt="CI">
    </a>
    <a href="https://github.com/yeahhe365/AMC-WebUI/releases" target="_blank">
      <img src="https://img.shields.io/github/v/release/yeahhe365/AMC-WebUI?style=for-the-badge&color=3b82f6" alt="Release">
    </a>
    <img src="https://img.shields.io/badge/许可证-MIT-green?style=for-the-badge" alt="License">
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

## 界面预览

<p align="center">
  <img src="./docs/screenshots/app-desktop-20260909.png" alt="AMC WebUI 桌面端界面预览" width="100%">
</p>

## 项目简介

**AMC WebUI** 是一款基于 React 19 的 All-in-one Model Console WebUI，主打 Google Gemini 原生能力，并提供额外的 **OpenAI 兼容标准聊天模式**。项目坚持 **Local-First** 原则：聊天数据默认存储于浏览器 IndexedDB，在保障隐私的同时提供流畅体验；同时支持独立后端部署模式，用于服务端托管 Gemini 密钥与代理请求。

当前仓库围绕 **Vite + React SPA** 作为唯一主线构建形态：

- **标准模式**：本地通过 Vite 开发 / 构建，适合日常开发与静态部署
- **Docker 部署模式**：`web + api` 双服务部署，普通 Gemini 请求走 `/api/gemini/*`，第三方兼容接口走 `/api/openai/*`，Live API 走 `/api/live` 的 WebSocket 全代理
- **静态前端 + 独立 API 模式**：前端部署到 Pages/CDN，后端单独托管 Node API 服务

> 📢 **Gemini Robotics-ER 模型迁移公告（2026-08-01）**
> 项目已停止支持 `gemini-robotics-er-1.6-preview`（该模型已于 **2026-08-31** 停服），内置模型已迁移至 **`gemini-robotics-er-2-preview`**，全项目统一由常量 `ROBOTICS_MODEL`（`src/constants/modelConfiguration.ts`）定义。
>
> Robotics 请求若返回 `403`，请先查看上游错误详情，并核对 Key、项目权限、模型可用性和 API 限制。新旧 Key 类型与限制要求见 [Google 密钥指南](https://ai.google.dev/gemini-api/docs/api-key)。

## API 模式说明

### Gemini 原生模式

- 项目的主能力路径，适用于 Thinking、Live API、Gemini Files API、Deep Search、Google Search、代码执行、图片生成等 Gemini 专属能力
- 可结合 AMC 自带的 Gemini 代理与服务端托管密钥能力使用

### OpenAI 兼容模式

- 面向 **标准聊天** 的兼容路径，使用独立的 API Key、Base URL 和模型列表
- 请求会发送到 `POST {Base URL}/chat/completions`，适用于 OpenAI 官方接口、Gemini 的 OpenAI 兼容端点，或其他兼容 `chat/completions` 的服务
- 支持普通响应与流式响应，并保留系统提示词、`temperature`、`top_p` 等通用聊天参数

第三方连接还可选择 OpenAI Responses 或 Anthropic 协议，应用会按协议构造请求。请按上游实际提供的接口选择协议。

### 需要注意

- OpenAI 兼容模式 **不会覆盖** Gemini 原生配置；两套 Key 分开保存，模型列表也独立维护
- OpenAI 兼容模式当前 **不走 Gemini 原生工具链**；README 中提到的 Gemini 专属能力，仍以 Gemini 原生模式为准
- OpenAI 兼容 Base URL 应填写到接口根路径，例如 `https://api.openai.com/v1`；应用会自动补上 `/chat/completions`

---

## 核心功能

### 深度推理 (Thinking)

- Gemini 3 / 4 按模型使用思考等级，部分较早模型使用 Token 预算
- 思考强度菜单显示当前模型可用的等级
- 可查看上游返回的思考摘要，并按需翻译

### 实时音视频 (Live API)

- 双向实时流式交互，支持语音通话
- 屏幕共享与视觉识别
- 音频可视化 (AudioWorklet API)

### OpenUI 可视化回复

- 右上角魔法棒可为当前对话开启 OpenUI。输入框上方的「可视化排版」用 OpenUI 整理用户提供的原文。
- 回复可流式展示指标卡、对比表、流程、清单和表单，用户可以在回复中直接追问或提交表单。
- 聊天默认使用 Markdown。HTML / SVG 代码预览与 Mermaid、Graphviz 图表由各自的功能提供。

### 高级文件处理

- 浏览器端音频预处理与压缩流程，降低上传体积。音频 Token 用量取决于模型的计量方式与音频时长
- 支持 ZIP / 文件夹拖入，自动解析代码库结构
- 支持图片、PDF、视频、音频、文本等多种文件类型
- 可配置各文件类型使用 Gemini Files API 还是直接 Base64 上传
- 输入细节等级可调（未指定 / Low / Medium / High；图片单文件可选 Ultra High）

### 生产力工具链

- **Deep Search**：启用 Google Search 并向模型提供分解问题、多轮搜索和交叉核验的提示词，实际步骤由模型与上游决定
- **URL Context**：启用 Gemini URL Context 工具，具体页面访问能力取决于上游
- **本地 Python 沙箱**：基于 Pyodide (WASM) 的浏览器端 Python 运行环境
  - 内置 micropip；`import` 到 numpy、pandas、matplotlib 等库时按需自动加载
  - 自动检测代码依赖，并在需要时按需安装 scipy、scikit-learn 等包
  - 支持文件挂载与生成文件下载
  - matplotlib 图表由 Agg 后端捕获为图片
- **TTS 语音合成**：30 种语音可选
- **语音转写**使用 Gemini Transcribe 1 转写录音，使用 Gemini Transcribe Live 1 实时听写
- **Gemini 原生图片生成（Nano Banana）**：支持宽高比、尺寸与四图生成

### Model Context Protocol (MCP)

- 支持标准 Model Context Protocol (MCP)，通过 Node API（`/api/mcp/*`）提供服务端桥接
- 支持 **stdio**、**SSE** 及 **Streamable HTTP** 三种传输协议（HTTP/SSE 连接受 `ENABLE_MCP_PRIVATE_HTTP` 私网安全策略保护）
- 外部 MCP 工具默认需要批准，可选择单次批准或当前会话批准；显式加入自动批准列表的工具可免确认
- 内置工具按各自的自动批准列表执行，列表中的能力不一定只读
- 完整的 MCP 工具、提示词（Prompts）、资源（Resources）管理与连接状态展示
- 支持开发者日志监控与实时错误排查

### 企业级 API 管理

- **双 API 模式**：支持在 Gemini 原生 与 OpenAI 兼容 两条请求路径之间切换
- **多 Key 选择**：支持配置多把 Key 并在未锁定密钥的请求间轮换；同一项目的密钥可能共享配额，轮换不保证避免限流
- **配置隔离**：OpenAI 兼容模式使用独立 Key、独立 Base URL、独立模型列表，不会污染 Gemini 设置
- **Gemini API 代理**：Gemini 原生模式支持通过 SDK 原生 `baseUrl` 配置接入自定义 Gemini API 代理

### 多语言界面

- 支持英文 / 中文 / 日文 / 韩文 / 西班牙文 / 法文 / 德文共七种界面语言，并可跟随系统自动切换
- 覆盖所有 UI 组件（聊天、设置、侧边栏、快捷键等）

### PWA 支持

- 提供完整 Web App Manifest、Service Worker 与安装/更新提示
- 可安装为桌面/移动端应用，并支持离线打开应用 Shell
- 模型 API 请求使用网络连接，模型响应与远端 API 能力仍需联网
- 支持画中画 (Picture-in-Picture) 模式

### 日志价格统计

- 日志与用量页采用“严格精确”模式，根据已存储的计费字段和内置价格表计算可确定的费用。代理定价、折扣、税费与最终账单以服务商为准
- 新生成的聊天、TTS、转写与部分图片生成请求会记录更完整的计费元数据
- 纯文本聊天请求会在本地补齐 `TEXT -> TEXT` 模态证据，因此纯文本 `gemini-3.8-flash`、`gemini-3.1-pro-preview`、`gemini-3.5-flash-lite` 等对话可显示价格
- 历史记录或缺少精确定价字段的请求会继续显示 `—`
- TTS、`image_generate` 和缺少受支持费率的请求当前无法显示费用，计费元数据可保留供用量查看

### 多标签同步

- 在同一浏览器、同一来源的标签页之间通过 BroadcastChannel 通知会话和设置更新
- 浏览器支持 Web Locks 时为写入加锁，不支持时直接使用 IndexedDB 事务

### 自定义快捷键

- 内置快捷键系统，支持新建聊天、打开日志、切换模型、画中画等操作
- 所有快捷键均可自定义覆盖

### 安全设置

- 5 个安全过滤类别：骚扰内容、仇恨言论、色情内容、危险内容、越狱防护 (Jailbreak)
- 每个类别可独立配置过滤级别（关闭 / 不拦截 / 拦截少量 / 拦截部分 / 拦截大部分）
- 默认全部为「关闭」，与 Gemini 2.5 / 3 系列模型的官方默认值一致

### 主题系统

- 内置 Onyx（暗色）、Graphite（灰色）、Pearl（亮色，默认）与 Sepia（暖米色）4 款精选主题
- 支持跟随系统主题自动切换

### 数据管理

- 完整的聊天记录导入 / 导出
- 会话分组管理
- 会话搜索（标题 + 内容全文搜索）
- 日志与用量面板（本地系统日志、Token 用量、可用时的成本记录）

---

## 快速开始

### 方式一：标准开发模式

本地开发推荐使用 Node.js 26（仓库提供 `.nvmrc`，CI 主流程使用同一主版本），最低支持 Node.js 24。Docker 镜像基于 `node:24-slim` 构建。仓库使用 pnpm 管理依赖（声明于 `packageManager` 并由 `pnpm-lock.yaml` 锁定），启用了 `engine-strict`，如果你使用 Node 27+ 或 23 及以下版本，安装会直接失败；建议先执行 `nvm use` 使用推荐版本。

```bash
# 克隆仓库
git clone https://github.com/yeahhe365/AMC-WebUI.git
cd AMC-WebUI

# 安装仓库声明的 pnpm 版本
npm install -g pnpm@11.22.0

# 安装依赖（必须使用 pnpm，仓库仅提供 pnpm-lock.yaml）
pnpm install

# 启动开发服务器
pnpm dev
```

如需分析生产包体积，可执行：

```bash
pnpm run build:analyze
```

命令会生成 `dist/bundle-stats.html`，用于查看主包、懒加载 chunk 与 PWA 预缓存边界。

访问 `http://localhost:5175`，在 **设置 → 模型与连接 → 密钥来源** 中启用 **使用自定义 API 设置** 并填入 Gemini API Key。

本地开发也可在根目录创建 `.env.local` 预置前端密钥。Gemini 环境变量用于关闭「自定义 API 配置」时的请求，`VITE_OPENAI_API_KEY` 用于未单独填写 Key 的 OpenAI 兼容连接：

```bash
VITE_GEMINI_API_KEY=your_api_key_here
VITE_OPENAI_API_KEY=your_openai_compatible_key_here
```

Vite 在开发和生产构建时都会读取这些变量。构建时提供的 `VITE_*` 值会进入可公开读取的前端资源，发布前请移除本地密钥，部署托管密钥使用服务端的 `GEMINI_API_KEY`。

如需配置第三方服务商（OpenAI 兼容等）：

1. 进入 **设置 → 模型与连接**，首次配置时点击 **添加服务商**，已有连接时点击 **第三方服务商** 选择或添加服务商
2. 填写 API Key，或在 `.env.local` 中预置 `VITE_OPENAI_API_KEY`
3. 填写 Base URL（例如 `https://api.openai.com/v1`），并可点击测试连通性与延迟
4. 在服务商详情中同步或编辑模型列表，再到 **设置 → 常用 → 新对话模型** 选择默认模型

示例 Base URL：

- OpenAI 官方：`https://api.openai.com/v1`
- Gemini OpenAI 兼容端点：`https://generativelanguage.googleapis.com/v1beta/openai`
- 其他兼容服务：填写其 `chat/completions` 所属的 `/v1` 或等价根路径

### 方式二：Docker Compose（自用推荐）

项目包含双容器部署：

- `web`：Node 轻量服务托管前端静态资源，并反向代理 `/api/*` 到 `api` 服务
- `api`：Node 服务，提供 Gemini 代理（`/api/gemini/*`）、第三方兼容转发（`/api/openai/*`）、Live API WebSocket 代理（`/api/live`）、剪贴板图片获取与 MCP 桥接等服务

运行方式：

推荐使用官方预构建 GHCR 镜像，无需本地构建（支持 `linux/amd64` 与 `linux/arm64`）：

```bash
docker compose pull
docker compose up -d
```

本地源码构建：

```bash
# 在仓库根目录安装依赖并构建
pnpm install --frozen-lockfile
pnpm run build:docker
docker compose up -d --build
```

默认访问 `http://localhost:8080`。如需关闭后台运行可执行 `docker compose down`。

说明：

- Docker 默认是 BYOK 自用模式：启动后在 **设置 → 模型与连接 → 密钥来源** 填入 Gemini API Key，即可使用普通聊天与 Live API。第三方兼容模型在 **模型与连接** 页通过 **添加服务商** 或 **第三方服务商** 单独配置，不需要在 `.env` 或 `docker-compose.yml` 里配置 `GEMINI_API_KEY` 或 `THIRD_PARTY_ROUTES`。服务端 Key 仅在浏览器未携带 Key 时兜底。
- `web` 镜像默认直接打包宿主机已生成的 `dist/`，不再在容器内执行前端生产构建。
- `api` 镜像使用固定版本 pnpm，通过 frozen `pnpm deploy --prod` 从仓库锁文件与安全 overrides 提取 API 运行依赖；构建和运行阶段均无需安装前端依赖。
- 修改前端或后端 API 代码后，请先重新执行 `pnpm run build:docker`，再执行 `docker compose up -d --build`。

> ⚠️ 安全边界说明
> 当前 `web + api` 代理方案定位为 **受信任/自托管环境**（trusted self-hosted deployment）。
> 默认 BYOK 模式会使用浏览器设置里的 API Key 发起请求；它**本身并不足以**作为公开互联网下“无鉴权多用户 API 网关”。
> 若要对公网开放，请额外引入鉴权、配额/限流、滥用防护、审计与租户隔离等能力。
> NAS 若需远程访问，建议将服务放在 Tailscale/WireGuard 等 VPN 或启用 HTTPS 与访问控制的可信反向代理之后，并保持 API 的 3001 端口仅在 Docker 网络内可达。应用口令失败达到 5 次后会按客户端地址临时限流 15 分钟，计数保存在进程内，不能替代网络层防护。

### 运行时配置与环境变量

> Robotics 模型返回 `403` 时，请依据上游错误详情检查 API Key、项目权限、模型访问权限和请求来源限制。Google 的[API Key 指南](https://ai.google.dev/gemini-api/docs/api-key)会说明当前密钥政策。

部署时请区分两类配置：

| 变量名                            | 用途                                                                                                                                                   | 公开性             | Docker 默认值                               |
| :-------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------- | :------------------------------------------ |
| `GEMINI_API_KEY`                  | 可选的服务端托管 Gemini API Key；浏览器 BYOK 优先，留空则回落此 Key                                                                                    | **仅服务端**       | 空                                          |
| `LIVE_GEMINI_API_KEY`             | 可选的 Live API 专属服务端 Gemini API Key；优先级高于 `GEMINI_API_KEY`                                                                                 | 仅服务端           | 空                                          |
| `PORT`                            | 独立 API 的监听端口；Compose 内部固定为 `3001`                                                                                                         | 仅服务端           | `3001`                                      |
| `WEB_PORT`                        | `web` 服务宿主机映射端口                                                                                                                               | 仅宿主机           | `8080`                                      |
| `API_IMAGE`                       | `api` 服务镜像；可覆盖为固定版本标签或私有镜像仓库地址                                                                                                 | 仅宿主机           | `ghcr.io/yeahhe365/amc-webui-api:latest`    |
| `WEB_IMAGE`                       | `web` 服务镜像；可覆盖为固定版本标签或私有镜像仓库地址                                                                                                 | 仅宿主机           | `ghcr.io/yeahhe365/amc-webui-web:latest`    |
| `NPM_REGISTRY`                    | API 镜像构建时安装运行依赖的 npm 源（中国大陆用户可改为镜像源）                                                                                        | 构建参数           | `https://registry.npmjs.org`                |
| `GEMINI_API_BASE`                 | Gemini 上游地址（代理目标）                                                                                                                            | 仅服务端           | `https://generativelanguage.googleapis.com` |
| `ALLOWED_ORIGINS`                 | 逗号分隔 CORS 白名单（跨域部署时使用）                                                                                                                 | 仅服务端           | 空                                          |
| `TRUST_PROXY_HEADERS`             | API 是否信任 Docker Web 注入的客户端地址头                                                                                                             | 仅服务端           | `true`                                      |
| `WEB_TRUST_PROXY_HOPS`            | Web 前置可信反向代理数量；直连 NAS 保持 `0`                                                                                                            | 仅 Web 容器        | `0`                                         |
| `ENABLE_MCP_STDIO`                | 启用 `stdio` MCP 服务调用能力                                                                                                                          | 仅服务端           | `false`                                     |
| `ENABLE_MCP_PRIVATE_HTTP`         | 允许 API 服务访问内网/本机 HTTP MCP 地址                                                                                                               | 仅服务端           | `false`                                     |
| `ENABLE_THIRD_PARTY_PRIVATE_HTTP` | 允许第三方路由访问内网/本机 HTTP 端点（如 Ollama）                                                                                                     | 仅服务端           | `false`                                     |
| `ENABLE_LIVE_WS_PROXY`            | 启用 `/api/live` WebSocket 全代理（Docker 默认开启）                                                                                                   | 仅服务端           | `true`                                      |
| `LIVE_WS_IDLE_TIMEOUT_MS`         | Live WS 空闲回收时间（毫秒）                                                                                                                           | 仅服务端           | `300000`                                    |
| `SERVER_KEY_PRIORITY`             | Key 优先级：`false`=浏览器 BYOK 优先·服务端兜底；`true`=服务端优先                                                                                     | 仅服务端           | `false`                                     |
| `THIRD_PARTY_ROUTES`              | JSON：provider → { baseUrl, apiKey } 第三方路由表（默认仅 https、非私网）                                                                              | 仅服务端           | 空                                          |
| `RUNTIME_SERVER_MANAGED_API`      | 前端默认启用服务端托管凭据流程（密钥仍只在 API 容器中）                                                                                                | **公开运行时配置** | `true`                                      |
| `RUNTIME_USE_CUSTOM_API_CONFIG`   | 前端默认启用“自定义 API 配置”                                                                                                                          | 公开运行时配置     | `true`                                      |
| `RUNTIME_USE_API_PROXY`           | 前端默认启用 API 代理                                                                                                                                  | 公开运行时配置     | `true`                                      |
| `RUNTIME_API_PROXY_URL`           | 前端默认 Gemini 代理地址                                                                                                                               | 公开运行时配置     | `/api/gemini`                               |
| `RUNTIME_LIVE_API_BASE_URL`       | 前端 Live API 代理地址（留空则浏览器直连官方 WS）                                                                                                      | 公开运行时配置     | `/api/live`                                 |
| `RUNTIME_THIRD_PARTY_PROXY_URL`   | 前端第三方兼容接口代理地址（留空则浏览器直连 provider）                                                                                                | 公开运行时配置     | `/api/openai`                               |
| `RUNTIME_PYODIDE_BASE_URL`        | 可选 Pyodide 运行时资源地址；留空时使用同源 `/pyodide/`                                                                                                | 公开运行时配置     | 空                                          |
| `ACCESS_PASSWORD`                 | 保护 API 请求的部署口令                                                                                                                                | **仅服务端**       | 空                                          |
| `SERVER_ACCESS_TOKEN`             | `ACCESS_PASSWORD` 的兼容别名                                                                                                                           | **仅服务端**       | 空                                          |
| `RUNTIME_SERVER_ACCESS_PASSWORD`  | **不写入前端**：由 Web 容器用于 WebSocket 桥接认证，前端只收到“是否需要口令”的布尔值                                                                   | Web 容器内部       | 空                                          |
| `VITE_STREAM_IDLE_TIMEOUT_MS`     | 前端流式响应空闲看门狗超时（毫秒）；构建时注入，修改后需重新构建                                                                                       | 构建时（前端公开） | `180000`                                    |
| `AMC_STREAM_JOB_*`                | 流式任务容量、超时与内存历史保留上限（各后缀含义见 docs-site 环境变量页）；容量、超时与续传 `409` 见 [优化与运维说明](docs/optimization-2026-10-23.md) | 仅服务端           | 见环境变量页                                |
| `MCP_API_BASE_URL`                | 本地开发时 Vite 插件转发 `/api/mcp` 请求的目标 API 地址                                                                                                | 开发时（仅服务端） | `http://127.0.0.1:3001`                     |

说明：

- 公开的 `RUNTIME_*` 配置会在容器启动时写入 `runtime-config.js`，可被浏览器读取。`RUNTIME_SERVER_ACCESS_PASSWORD` 仅供 Web 容器使用。
- Web 容器使用 `RUNTIME_SERVER_ACCESS_PASSWORD` 在 WebSocket 握手中补充 `x-access-token`，并向前端下发 `serverAccessPasswordRequired` 布尔值。用户输入的 `ACCESS_PASSWORD` 保存在当前浏览器的应用设置中。部署口令提供共享访问控制，持有口令即可访问受保护的 API，也可结合网络层访问控制使用。
- 独立运行 Node API 时，`TRUST_PROXY_HEADERS` 和 `ENABLE_LIVE_WS_PROXY` 默认为 `false`，启动命令不会自动读取 `.env`。Compose 会从根 `.env` 注入其声明的变量，并将这两个开关默认设为 `true`。
- Live WebSocket 部署认证只接受请求头或验证后签发的 HttpOnly Cookie，不再从 URL 查询参数读取部署口令，避免口令进入代理访问日志。若 Web 容器前有反向代理，应确认它会正确清理并生成 `X-Forwarded-For`，再按代理跳数设置 `WEB_TRUST_PROXY_HOPS`。
- public/runtime-config.js 模板用于纯静态构建，默认不启用自定义 API 配置或代理；Docker 部署会由 `docker/web-server.js` 在容器启动时按上表默认值覆盖该文件。
- 默认生产构建将 Pyodide 核心和科学计算包复制到 `dist/pyodide/`，运行时从同源 `/pyodide/` 按需加载。首次构建按运行时清单下载包并校验 SHA-256，后续复用本地缓存。若部署独立版本化资源源，可执行 `PYODIDE_ASSETS_EXTERNAL=true pnpm run build` 省略这些资源，并将 `RUNTIME_PYODIDE_BASE_URL` 设置为与安装版本匹配的完整目录 URL，例如 `https://cdn.jsdelivr.net/pyodide/v0.29.5/full/`；纯静态部署需在 `runtime-config.js` 设置对应值。
- PWA 预缓存默认排除 `pyodide/` 大体积产物，首次执行本地 Python 时仍会按上述地址按需加载。
- 默认 BYOK 模式只需要在设置界面填写 API Key：普通 Gemini 代理会使用浏览器请求携带的 key；Live API 走 `/api/live` 的 WebSocket 全代理，由 `api` 容器桥接到官方 `wss://generativelanguage…/BidiGenerateContent`，浏览器 Key 存在时优先透传（BYOK 兜底），否则回落服务端 `LIVE_GEMINI_API_KEY` 或 `GEMINI_API_KEY`。
- 如需服务端统一托管普通 Gemini 请求的 key，可配置 `GEMINI_API_KEY` 并将 `RUNTIME_SERVER_MANAGED_API=true`；Live API 与第三方接口同样遵循「浏览器 Key 优先·服务端兜底」（除非显式设 `SERVER_KEY_PRIORITY=true`）。
- 服务端普通 Gemini Key 始终发往管理员配置的 `GEMINI_API_BASE`；浏览器自定义地址只与浏览器 BYOK Key 一起生效。管理员地址属于受信任配置，可指向本地反代。
- MCP 的 `stdio` 与内网/本机 HTTP 访问默认关闭；仅在可信自托管环境中按需设置 `ENABLE_MCP_STDIO=true` 或 `ENABLE_MCP_PRIVATE_HTTP=true`。
- 第三方请求经 `/api/openai/*` 转发时，按服务商模板对应的 `x-third-party-provider` 查 `THIRD_PARTY_ROUTES`，未命中时还会尝试 `openai` 路由。没有预设路由时，可使用浏览器携带的 Key 和 Base URL。默认只允许公共 HTTPS 目标，`ENABLE_THIRD_PARTY_PRIVATE_HTTP=true` 可允许 HTTP 或私网。Key 优先级受 `SERVER_KEY_PRIORITY` 控制。静态部署默认直连服务商，也可在 `runtime-config.js` 中配置 `thirdPartyProxyUrl`。
- 浏览器本地 key 适合自用/可信部署。它不会因为“保存在本地”而变成服务器密钥，同一浏览器上下文中的脚本、扩展、XSS 或设备风险仍可能读取它。
- 前端在 Docker 部署时依赖后端端点：`/api/gemini/*`、`/api/openai/*`、`/api/live`（WS）；静态部署（Pages）不注入这些 runtime 地址，前端自动回退浏览器直连官方 Live/第三方上游。
- 全部新行为由 env 门控：置 `ENABLE_LIVE_WS_PROXY=false` 并清空 `RUNTIME_LIVE_API_BASE_URL` 即恢复 Live 浏览器直连；清空 `THIRD_PARTY_ROUTES` 与 `RUNTIME_THIRD_PARTY_PROXY_URL` 即恢复第三方直连，无需改代码重构建。

流式任务的容量、超时、续传 `409` 和可选资源构建方式见 [优化与运维说明](docs/optimization-2026-10-23.md)。

### 方式三：Cloudflare Pages（静态前端）+ 独立 API 服务

可将前端部署在 Cloudflare Pages，同时将 `server/` 独立部署到长期运行的 Node 主机（虚拟机、容器进程等长连接 Node 进程）。流任务是内存状态、Live 依赖持久 WebSocket，因此不适合短命/Serverless 执行环境：

1. 前端（Pages）执行标准构建并发布 `dist`：

```bash
pnpm run build
```

2. 后端（独立服务）构建并启动：

```bash
pnpm run build:api
pnpm run start:api
```

3. 在发布目录的 `runtime-config.js` 配置后端地址，并启用自定义 API 配置和代理。示例：

```js
window.__AMC_RUNTIME_CONFIG__ = {
  serverManagedApi: true,
  useCustomApiConfig: true,
  useApiProxy: true,
  apiProxyUrl: 'https://your-api.example.com/api/gemini',
};
```

4. 如需服务端统一托管普通 Gemini 请求的密钥，在后端环境设置 `GEMINI_API_KEY`；如果使用 BYOK，可不设置该变量。跨域部署时按需配置 `ALLOWED_ORIGINS=https://your-pages-domain.pages.dev`。在静态部署下，Live API 由浏览器使用本地 Key 直连官方服务。

补充：

- `server/` 同时提供 Gemini 原生代理和 `/api/openai/*` 第三方代理。静态部署若未配置 `thirdPartyProxyUrl`，第三方请求由浏览器直连
- 使用独立 Node API 转发第三方请求时，将 `thirdPartyProxyUrl` 指向其 `/api/openai` 地址，并配置允许的前端来源

#### 可选：使用 AIStudio2API 作为 Gemini 兼容后端

如果你希望通过 Google AI Studio 网页端账号提供 API 来源，推荐将 [AIStudio2API](https://github.com/Mag1cFall/AIStudio2API) 部署为第三方 Gemini 兼容后端。它是 Go 编写的单文件服务，用多个 Google 账号提供 Gemini Native API 格式的 `/v1beta/*` 接口（同时兼容 OpenAI Chat Completions、Responses 与 Anthropic Messages），原生流式输出，并支持图片 / 视频生成、TTS、Live 与文件上传。

示例：

```text
RUNTIME_API_PROXY_URL=https://your-aistudio2api.example.com/v1beta
```

在 **设置 → 模型与连接 → 密钥来源** 中启用 **使用自定义 API 设置**，再展开同页的 **代理与服务器访问**，启用 **使用代理端点** 并填入 AIStudio2API 的 Gemini 兼容 Base URL（例如 `http://localhost:2048/v1beta`）。AMC WebUI 中填写的 API Key 应与 AIStudio2API 部署时配置的 `PROXY_API_KEY` 对应。

AIStudio2API 提供 Gemini Files 兼容接口，可用于上传并复用附件。其当前文档说明，生成请求中的内联附件也会优先上传到生成账号的 Drive，未授予 Drive 权限或配额不足时保持内联发送。这是该代理的存储行为，保留期限由代理实现决定。详见 [AIStudio2API API 使用说明](https://github.com/Mag1cFall/AIStudio2API#api-使用)。

AIStudio2API 的模型可用性取决于代理版本、账号订阅和权限。Gemini 自定义地址控制普通请求，Live 使用独立的连接配置。静态部署默认直连 Google，Docker 的普通 Live 桥接固定连接 Google 官方服务。

备选项目 [AIStudioToAPI](https://github.com/iBUHub/AIStudioToAPI) 通过浏览器自动化使用 AI Studio Build App。接口、模型和部署要求请按该项目当前文档核对。

### 构建与预览

```bash
pnpm run build    # 构建生产版本
pnpm run preview  # 本地预览构建结果
```

预览服务固定监听 `http://localhost:4173`（`vite.config.ts` 的 `preview.port` 与 `strictPort`，端口占用时直接报错，不会自动切换）。

### 质量检查

```bash
pnpm run typecheck
pnpm run lint
pnpm run test
pnpm run knip
pnpm run build
pnpm run build:api

# 或者一次性执行
pnpm run verify
```

如果只想验证 Gemini Code Execution 相关链路，可以执行：

```bash
pnpm run test:code-execution
```

这个命令覆盖：

- 文本 / CSV / 代码文件的 MIME 与上传策略
- Code Execution 请求构造与多轮历史回放
- 流式 `thoughtSignature` 保留
- Live API 中 `codeExecutionResult.output` 展示

如果你想用真实 `GEMINI_API_KEY` 做一次手动联调检查，也可以执行：

```bash
GEMINI_API_KEY=your_key_here pnpm run verify:code-execution:api
```

可选环境变量：

- `CODE_EXECUTION_MODEL`：覆盖默认模型（默认 `gemini-3.8-flash`）

这个脚本会：

- 上传一个临时 CSV 文件，并显式使用 `text/csv`
- 发起一次启用 `codeExecution` 的请求
- 检查响应里是否同时出现 `executableCode` 和 `codeExecutionResult`
- 复用第一轮完整模型内容发起第二轮追问，验证多轮历史可继续使用

---

## 技术架构

| 层级            | 技术栈                                                                                   |
| :-------------- | :--------------------------------------------------------------------------------------- |
| **核心框架**    | React 19 + TypeScript 5.5 + Vite 7 + pnpm                                                |
| **样式方案**    | Tailwind CSS 4 + CSS 变量主题系统                                                        |
| **持久化层**    | 原生 IndexedDB（dbService.ts 封装），支持 Web Locks 跨标签写锁                           |
| **Gemini SDK**  | `@google/genai` 3.9+，含流式 / 非流式消息、文件上传、图片生成、TTS、转录                 |
| **音频引擎**    | AudioWorklet API（实时流处理）+ 浏览器端 Worker 音频预处理 / 压缩流程                    |
| **渲染引擎**    | React-Markdown + KaTeX (公式) + Highlight.js (代码高亮) + Mermaid.js + Graphviz (viz.js) |
| **Python 沙箱** | Pyodide (WASM)，Web Worker 内执行，科学计算库在首次 `import` 时按需安装                  |
| **API 代理**    | 基于 `@google/genai` SDK `httpOptions.baseUrl` 的 Gemini API 代理配置                    |
| **PWA**         | Web App Manifest + `beforeinstallprompt` / `appinstalled` 安装事件处理                   |
| **部署形态**    | Vite 标准构建 / Docker Compose（web+api）/ Cloudflare Pages + 独立 API                   |

生产部署若采用服务端托管普通 Gemini API，前端默认请求后端端点：

- `/api/gemini/*`

Live API 在静态部署下由浏览器使用本地 API Key 直连官方 Live 服务；Docker 部署默认走 `/api/live` 的 WebSocket 全代理。

---

## 项目结构

核心前端目录包括 `src/components/`、`src/features/`、`src/hooks/`、`src/services/`、`src/i18n/`、`src/pwa/`、`src/schemas/` 与 `src/test/`。仓库顶层还有前后端共用的 `shared/`、Vite 插件配置 `vite/`，以及脚本目录 `scripts/`。

放置规则：

- `src/components/` 只放可渲染 UI 与 UI 专属的小型 view model；跨页面复用的控件放 `components/shared/`。
- `src/features/` 放领域能力的实现边界，例如消息发送、本地 Python、音频处理、标准聊天工具循环。
- `src/hooks/` 放 React 编排层；如果 hook 只是某个领域能力的 React 入口，优先靠近对应领域目录命名。
- `src/services/` 放外部系统与持久化边界，例如 API client、IndexedDB、日志和对象 URL 生命周期。
- `src/utils/` 放无 React 状态的小型跨域工具；相关工具按领域分子目录（如 `utils/model/`、`utils/file/`、`utils/live-ui/`、`utils/export/`），避免笼统的 `*Helpers` 桶文件。
- `src/test/architecture/` 放结构和风格护栏测试，用来防止历史清理问题回流。
- `shared/` 放 web 与 Node API 共用的纯逻辑（例如 image proxy、MCP 配置、私网判断）。
- `src` 内跨目录引用统一使用 `@/` alias，同目录引用保留 `./`。

聊天与消息相关目录边界：

- `components/chat/`：会话外壳（输入区、消息列表编排、拖放遮罩）。
- `components/chat/message-list/`：消息列表入口与滚动/选区/欢迎页等列表级 UI。
- `components/message/`：单条消息气泡、Markdown、附件与导出按钮等。
- `hooks/chat/message/`：单条消息操作与 TTS 等 React 编排。
- `components/audio/` + `features/audio/`：录音 UI 与音频处理能力（域名统一为 audio）。
- `components/pwa/`：PWA 相关 UI（如更新横幅）；`src/pwa/`：Service Worker 与安装运行时。

```
AMC-WebUI/
├── src/                        # 前端应用源码（Vite SPA）
│   ├── assets/                 # 模型图标等静态资源（model-icons 等）
│   ├── components/             # UI 组件（chat / message / layout / settings / modals / audio 等）
│   ├── features/               # 本地 Python（src/features/local-python/）、消息发送、场景、音频、标准聊天等业务能力
│   ├── hooks/                  # 业务 hooks（app / chat / chat-input / data-management / live-api / ui）
│   ├── services/               # API、IndexedDB、日志、对象 URL 等基础设施
│   ├── stores/                 # Zustand 状态（chat / settings / ui）
│   ├── utils/                  # 领域子目录工具（model / file / live-ui / export / chat 等）
│   ├── i18n/                   # 翻译聚合、覆盖率测试与多语言文案
│   ├── pwa/                    # Service Worker、PWA 注册与安装状态
│   ├── runtime/                # 运行时配置读取与公开配置映射
│   ├── schemas/                # Zod 配置 schema
│   ├── contexts/               # I18n / WindowContext 等上下文
│   ├── constants/              # 模型、提示词、快捷键、主题等常量
│   ├── test/                   # 测试工具、fixtures 与架构回归测试
│   ├── types/                  # TypeScript 类型定义
│   ├── styles/                 # 全局样式、动画、Markdown 样式
│   ├── App.tsx                 # 应用入口组件
│   └── index.tsx               # React 挂载入口
├── server/                     # 独立 Node API（Gemini/OpenAI 代理、Live WS、MCP 等）
│   ├── src/
│   └── tsconfig.json
├── shared/                     # 前后端共用纯逻辑（image proxy、MCP、私网等）
├── vite/                       # Vite 插件与分包配置
├── scripts/                    # 测试/校验辅助脚本
├── public/                     # 静态资源与 runtime-config.js 模板
├── e2e/                        # Playwright 端到端测试
├── docs/                       # 截图、model-logos 等文档资源（运行时图标见 src/assets/model-icons/）
├── docs-site/                  # Astro Starlight 官方文档站点源码
├── docker/                     # 部署辅助脚本（如 web-server.js）
├── Dockerfile.api              # Node API 容器镜像构建配置
├── Dockerfile.web              # Web 前端容器镜像构建配置
├── docker-compose.yml          # web + api 双服务部署入口
├── .env.example                # 环境变量配置模板
├── .nvmrc                      # Node.js 推荐版本声明（v26）
├── pnpm-lock.yaml              # pnpm 依赖锁定文件
├── vite.config.ts              # Vite 配置（React、静态复制、手工分包）
├── playwright.config.ts        # E2E 配置
├── vitest.config.ts            # 单元/集成测试配置
├── eslint.config.js            # ESLint 配置
├── knip.json                   # 未使用文件/导出分析配置
└── package.json                # 前端依赖与脚本
```

---

## Gemini 原生模型列表

下表区分新安装默认选择器、连接测试和需手动添加的条目。模型配置不保证上游账号已获访问权限。

### 默认模型列表（23 项）

| 类型                | 模型 ID                                                                                                                                                                                  |
| :------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gemini 通用与多模态 | `gemini-helium`, `gemini-4-carbon`, `gemini-4-neon`                                                                                                                                      |
| 视频生成与编辑      | `gemini-omni-1.2-flash`                                                                                                                                                                  |
| Live 与转写         | `gemini-4-live`, `gemini-live-1`, `gemini-4-live-translate`, `gemini-transcribe-1`, `gemini-transcribe-live-1`                                                                           |
| Robotics 与专用流程 | `gemini-robotics-er-2-preview`, `gemini-robotics-er-2-streaming-preview`, `gemini-decision-1`, `gemini-decision-2`, `deep-research-preview-04-2026`, `deep-research-max-preview-04-2026` |
| Gemma 4             | `gemma-4-31b-it`, `gemma-4-26b-a4b-it`                                                                                                                                                   |
| TTS                 | `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`                                                                                                                                      |
| 音乐生成            | `lyria-4`                                                                                                                                                                                |
| 图像生成            | `gemini-nano-banana-3`, `gemini-nano-banana-2.1`, `gemini-3.1-flash-lite-image`                                                                                                          |

### 连接测试选项（10 项）

`gemini-4-hydrogen`, `gemini-helium`, `gemini-4-carbon`, `gemini-4-neon`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-pro-preview`, `gemini-robotics-er-2-preview`, `gemma-4-31b-it`, `gemma-4-26b-a4b-it`

### 注册表中的其他手动添加项（8 项）

`gemini-3.6-flash`, `gemini-3.8-live`, `gemini-3.8-live-extended-thinking`, `gemini-3.5-live-translate-preview`, `gemini-3-pro-image`, `lyria-3.5`, `lyria-3-clip-preview`, `lyria-3-pro-preview`

连接测试中未列入默认聊天选择器的模型，也需要在聊天模型列表中手动添加。Lyria、Decision、Deep Research、Live Translate 和 Robotics Streaming 使用各自的请求流程，上游须实现相应端点。Nano Banana 的尺寸和比例以应用提供选项及上游接受的参数为准。

---

## 参与贡献

我们欢迎任何形式的贡献！

1. **报告问题**：提交 [GitHub Issue](https://github.com/yeahhe365/AMC-WebUI/issues)
2. **代码贡献**：Fork 仓库 -> 创建特性分支 -> 提交 Pull Request
3. **支持作者**：点个 **Star** 或前往 [爱发电](https://afdian.com/a/gemini-nexus) 支持持续开发

---

## 友链

- [Linux.do](https://linux.do/)：也称 L 站，是一个活跃的中文技术社区，围绕 AI、软件开发、资源分享与前沿资讯展开讨论；社区愿景是“新的理想型社区”，社区文化是“真诚、友善、团结、专业，共建你我引以为荣之社区”。

---

<div align="center">
  <p>Developed with :heart: by <strong>yeahhe365</strong></p>
</div>
