import React, { useState } from 'react';
import { Copy, Check, Terminal, Download } from 'lucide-react';

interface EnvConfigGeneratorProps {
  locale?: string;
}

export const EnvConfigGenerator: React.FC<EnvConfigGeneratorProps> = ({ locale = 'zh' }) => {
  const isEn = locale === 'en';
  const [deployMode, setDeployMode] = useState<'docker' | 'static'>('docker');
  const [keyMode, setKeyMode] = useState<'byok' | 'server'>('byok');
  const [enableLiveProxy, setEnableLiveProxy] = useState(true);
  const [enableMcpStdio, setEnableMcpStdio] = useState(false);
  const [enableThirdParty, setEnableThirdParty] = useState(true);
  const [enableAccessPassword, setEnableAccessPassword] = useState(false);
  const [accessPassword, setAccessPassword] = useState('');
  const [port, setPort] = useState('8080');
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const configFilename = deployMode === 'static' ? 'runtime-config.js' : 'amc.env';

  const generateConfig = () => {
    if (deployMode === 'static') {
      return `// AMC-WebUI runtime configuration for static hosting.
// Save as dist/runtime-config.js after building, before publishing dist/.
// Only public configuration belongs here.
// Browser-direct only: this mode configures no API proxy (useApiProxy=false); the browser connects directly to the APIs.
window.__AMC_RUNTIME_CONFIG__ = {
  serverManagedApi: false,
  serverAccessPasswordRequired: false,
  useCustomApiConfig: false,
  useApiProxy: false,
  apiProxyUrl: '/api/gemini',
  liveApiBaseUrl: null,
  thirdPartyProxyUrl: null,
  pyodideBaseUrl: null,
};
`;
    }

    const webPort = /^\d+$/.test(port) && Number(port) >= 1 && Number(port) <= 65535 ? port : '8080';
    const lines: string[] = [
      isEn ? '# AMC-WebUI Docker Compose configuration (.env)' : '# AMC-WebUI Docker Compose 环境变量 (.env)',
      isEn
        ? '# Published web port; Compose fixes the internal API port at 3001'
        : '# Web 映射端口；Compose 内部 API 端口固定为 3001',
      `WEB_PORT=${webPort}`,
      '',
      isEn ? '# API credentials and key priority' : '# API 凭据与密钥优先级',
      'RUNTIME_SERVER_MANAGED_API=true',
      'RUNTIME_USE_CUSTOM_API_CONFIG=true',
      'RUNTIME_USE_API_PROXY=true',
    ];

    if (keyMode === 'byok') {
      lines.push(
        isEn
          ? '# Browser keys take priority; optionally fill the server key as a fallback'
          : '# 浏览器 Key 优先；可选填入服务端 Key 作为兜底',
        'GEMINI_API_KEY=',
        'SERVER_KEY_PRIORITY=false',
      );
    } else {
      lines.push(
        isEn ? '# Prefer the server key, falling back to a browser key' : '# 服务端 Key 优先，缺失时使用浏览器 Key',
        'GEMINI_API_KEY=AIzaSyYourGeminiApiKeyHere',
        'SERVER_KEY_PRIORITY=true',
      );
    }

    lines.push(
      '',
      isEn ? '# Gemini upstream and frontend proxy URL' : '# Gemini 上游与前端代理地址',
      'GEMINI_API_BASE=https://generativelanguage.googleapis.com',
      'RUNTIME_API_PROXY_URL=/api/gemini',
    );

    if (enableLiveProxy) {
      lines.push(
        '',
        isEn ? '# Live API WebSocket proxy' : '# Live API WebSocket 代理',
        'ENABLE_LIVE_WS_PROXY=true',
        'RUNTIME_LIVE_API_BASE_URL=/api/live',
        'LIVE_WS_IDLE_TIMEOUT_MS=300000',
      );
    } else {
      lines.push(
        '',
        isEn ? '# Browser Live connections go directly to Google' : '# Live API 由浏览器直连 Google',
        'ENABLE_LIVE_WS_PROXY=false',
        'RUNTIME_LIVE_API_BASE_URL=',
      );
    }

    if (enableThirdParty) {
      lines.push(
        '',
        isEn ? '# Third-party API proxy' : '# 第三方 API 代理',
        'RUNTIME_THIRD_PARTY_PROXY_URL=/api/openai',
      );
    } else {
      lines.push(
        '',
        isEn ? '# Browser connects directly to third-party APIs' : '# 第三方接口由浏览器直连',
        'RUNTIME_THIRD_PARTY_PROXY_URL=',
      );
    }

    lines.push(
      '',
      isEn
        ? '# MCP; enable local process execution only for trusted deployments'
        : '# MCP；仅在可信部署中启用本地进程调用',
      `ENABLE_MCP_STDIO=${enableMcpStdio}`,
      'ENABLE_MCP_PRIVATE_HTTP=false',
    );

    if (enableAccessPassword && accessPassword) {
      lines.push(
        '',
        isEn
          ? '# Deployment access password (server-only; both values must stay identical, never published to the browser)'
          : '# 部署访问口令（仅服务端；两个值必须保持一致，绝不发布到浏览器）',
        `ACCESS_PASSWORD=${accessPassword}`,
        `RUNTIME_SERVER_ACCESS_PASSWORD=${accessPassword}`,
      );
    } else if (enableAccessPassword) {
      lines.push(
        '',
        isEn
          ? '# Deployment access password — NOT SET: no password has been entered, so this provides NO access protection. You must fill in a password below before deploying (both values empty = protection disabled).'
          : '# 部署访问口令 — 未设置：尚未输入口令，当前不提供任何访问保护。部署前必须在上方填入口令（两个值留空即未启用保护）。',
        'ACCESS_PASSWORD=',
        'RUNTIME_SERVER_ACCESS_PASSWORD=',
      );
    }

    return `${lines.join('\n')}\n`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generateConfig());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const content = generateConfig();
    const blob = new Blob([content], {
      type: deployMode === 'static' ? 'text/javascript;charset=utf-8' : 'application/octet-stream',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = configFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2000);
  };

  return (
    <div className="interactive-widget-box not-content" style={{ fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
        <Terminal size={20} color="#8b5cf6" />
        <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600, color: 'var(--sl-color-white)' }}>
          {isEn ? 'Interactive Environment Config Generator' : '交互式部署环境变量生成器'}
        </h3>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '12px',
          marginBottom: '16px',
        }}
      >
        <div>
          <label
            style={{ display: 'block', fontSize: '0.85rem', color: 'var(--sl-color-gray-3)', marginBottom: '6px' }}
          >
            {isEn ? 'Deployment mode' : '部署模式'}
          </label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setDeployMode('docker')}
              style={{
                flex: 1,
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: deployMode === 'docker' ? '#8b5cf6' : 'var(--sl-color-hairline)',
                background: deployMode === 'docker' ? 'rgba(139, 92, 246, 0.2)' : 'transparent',
                color: deployMode === 'docker' ? '#c4b5fd' : 'var(--sl-color-gray-3)',
                cursor: 'pointer',
                fontSize: '0.85rem',
              }}
            >
              {isEn ? 'Docker Compose' : 'Docker 双容器'}
            </button>
            <button
              type="button"
              onClick={() => setDeployMode('static')}
              style={{
                flex: 1,
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: deployMode === 'static' ? '#8b5cf6' : 'var(--sl-color-hairline)',
                background: deployMode === 'static' ? 'rgba(139, 92, 246, 0.2)' : 'transparent',
                color: deployMode === 'static' ? '#c4b5fd' : 'var(--sl-color-gray-3)',
                cursor: 'pointer',
                fontSize: '0.85rem',
              }}
            >
              {isEn ? 'Static hosting (direct)' : '纯静态托管'}
            </button>
          </div>
        </div>

        {deployMode === 'docker' && (
          <>
            <div>
              <label
                style={{ display: 'block', fontSize: '0.85rem', color: 'var(--sl-color-gray-3)', marginBottom: '6px' }}
              >
                {isEn ? 'Key priority' : '密钥优先级'}
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setKeyMode('byok')}
                  style={{
                    flex: 1,
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor: keyMode === 'byok' ? '#8b5cf6' : 'var(--sl-color-hairline)',
                    background: keyMode === 'byok' ? 'rgba(139, 92, 246, 0.2)' : 'transparent',
                    color: keyMode === 'byok' ? '#c4b5fd' : 'var(--sl-color-gray-3)',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                  }}
                >
                  {isEn ? 'Browser key first' : '浏览器 Key 优先'}
                </button>
                <button
                  type="button"
                  onClick={() => setKeyMode('server')}
                  style={{
                    flex: 1,
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor: keyMode === 'server' ? '#8b5cf6' : 'var(--sl-color-hairline)',
                    background: keyMode === 'server' ? 'rgba(139, 92, 246, 0.2)' : 'transparent',
                    color: keyMode === 'server' ? '#c4b5fd' : 'var(--sl-color-gray-3)',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                  }}
                >
                  {isEn ? 'Server key first' : '服务端 Key 优先'}
                </button>
              </div>
            </div>

            <div>
              <label
                style={{ display: 'block', fontSize: '0.85rem', color: 'var(--sl-color-gray-3)', marginBottom: '6px' }}
              >
                {isEn ? 'Web port (WEB_PORT)' : '访问端口 (WEB_PORT)'}
              </label>
              <input
                type="number"
                min="1"
                max="65535"
                value={port}
                onChange={(e) => setPort(e.target.value)}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--sl-color-hairline)',
                  background: 'rgba(0,0,0,0.3)',
                  color: 'var(--sl-color-white)',
                  fontSize: '0.85rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </>
        )}
      </div>

      {deployMode === 'docker' && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '16px',
            marginBottom: '16px',
            fontSize: '0.85rem',
            color: 'var(--sl-color-gray-2)',
          }}
        >
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <input type="checkbox" checked={enableLiveProxy} onChange={(e) => setEnableLiveProxy(e.target.checked)} />
            {isEn ? 'Live WS proxy (/api/live)' : '开启 Live WS 代理 (/api/live)'}
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <input type="checkbox" checked={enableThirdParty} onChange={(e) => setEnableThirdParty(e.target.checked)} />
            {isEn ? 'Third-party proxy (/api/openai)' : '开启第三方兼容反代 (/api/openai)'}
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <input type="checkbox" checked={enableMcpStdio} onChange={(e) => setEnableMcpStdio(e.target.checked)} />
            {isEn ? 'MCP stdio processes' : '开启 MCP stdio 进程支持'}
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={enableAccessPassword}
              onChange={(e) => setEnableAccessPassword(e.target.checked)}
            />
            {isEn ? 'Deployment access password' : '开启部署访问口令'}
          </label>
        </div>
      )}

      {deployMode === 'docker' && enableAccessPassword && (
        <div style={{ marginBottom: '16px' }}>
          <label
            style={{ display: 'block', fontSize: '0.85rem', color: 'var(--sl-color-gray-3)', marginBottom: '6px' }}
          >
            {isEn ? 'Access password (ACCESS_PASSWORD)' : '访问口令 (ACCESS_PASSWORD)'}
          </label>
          <input
            type="password"
            value={accessPassword}
            onChange={(e) => setAccessPassword(e.target.value)}
            autoComplete="new-password"
            placeholder={isEn ? 'Enter deployment password' : '输入部署访问口令'}
            style={{
              width: '100%',
              padding: '6px 10px',
              borderRadius: '6px',
              border: '1px solid var(--sl-color-hairline)',
              background: 'rgba(0,0,0,0.3)',
              color: 'var(--sl-color-white)',
              fontSize: '0.85rem',
              boxSizing: 'border-box',
            }}
          />
          <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: '#f59e0b' }}>
            {accessPassword
              ? isEn
                ? 'Warning: the password stays server-side only and is never published to the browser or runtime-config.js. Both ACCESS_PASSWORD and RUNTIME_SERVER_ACCESS_PASSWORD are set to the same value.'
                : '警告：口令仅保存在服务端，绝不会发布到浏览器或 runtime-config.js。ACCESS_PASSWORD 与 RUNTIME_SERVER_ACCESS_PASSWORD 将设置为相同的值。'
              : isEn
                ? 'Warning: no password is set yet, so there is no access protection. Enter a password first, then copy/download again before deploying. The password stays server-side only and is never published to the browser or runtime-config.js. Both ACCESS_PASSWORD and RUNTIME_SERVER_ACCESS_PASSWORD must be set to the same value.'
                : '警告：尚未设置口令，当前没有访问保护。请先输入口令，再重新复制/下载后部署。口令仅保存在服务端，绝不会发布到浏览器或 runtime-config.js。ACCESS_PASSWORD 与 RUNTIME_SERVER_ACCESS_PASSWORD 必须设置为相同的值。'}
          </p>
        </div>
      )}

      <div style={{ position: 'relative' }}>
        <pre
          style={{
            margin: 0,
            padding: '1rem',
            borderRadius: '8px',
            background: '#040711',
            border: '1px solid var(--sl-color-hairline)',
            fontSize: '0.85rem',
            overflowX: 'auto',
            color: '#e2e8f0',
            lineHeight: 1.5,
          }}
        >
          <code>{generateConfig()}</code>
        </pre>
        <div style={{ position: 'absolute', top: '8px', right: '8px', display: 'flex', gap: '6px' }}>
          <button
            type="button"
            onClick={handleDownload}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '4px 10px',
              borderRadius: '6px',
              border: '1px solid var(--sl-color-hairline)',
              background: 'rgba(255,255,255,0.08)',
              color: downloaded ? '#4ade80' : 'var(--sl-color-gray-2)',
              fontSize: '0.75rem',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            {downloaded ? <Check size={14} /> : <Download size={14} />}
            {downloaded ? (isEn ? 'Downloaded' : '已下载') : isEn ? `Save ${configFilename}` : `下载 ${configFilename}`}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '4px 10px',
              borderRadius: '6px',
              border: '1px solid var(--sl-color-hairline)',
              background: 'rgba(255,255,255,0.08)',
              color: copied ? '#4ade80' : 'var(--sl-color-gray-2)',
              fontSize: '0.75rem',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? (isEn ? 'Copied' : '已复制') : isEn ? 'Copy' : '复制配置'}
          </button>
        </div>
      </div>
    </div>
  );
};
