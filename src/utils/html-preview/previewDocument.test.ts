import { beforeAll, describe, expect, it } from 'vitest';
import { SEMANTIC_SURFACE_MIN_ALPHA } from '@/constants/themeRegistry';
import {
  buildHtmlPreviewSrcDoc,
  buildStandaloneHtmlArtifact,
  createStaticPreviewSnapshotContainer,
  balanceFourItemGrids,
  loadKatex,
  HTML_PREVIEW_MESSAGE_CHANNEL,
} from './previewDocument';
import { HTML_PREVIEW_DIAGNOSTIC_EVENT } from './previewMessageProtocol';

describe('htmlPreview utilities', () => {
  // KaTeX is now loaded lazily so the math chunk is not pulled into every
  // markdown message. The math-rendering tests need it in memory, so load it
  // up front before asserting rendered `class="katex"` output.
  beforeAll(async () => {
    await loadKatex();
  });

  it('injects the iframe bridge script into preview documents', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<html><head><title>Demo</title></head><body>Hello</body></html>');

    expect(srcDoc).toContain(HTML_PREVIEW_MESSAGE_CHANNEL);
    expect(srcDoc).toContain('parent.postMessage');
    expect(srcDoc).toContain("event.key === 'Escape'");
  });

  it('measures artifact height from content bounds instead of body/html offsetHeight', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section style="height:200px">Content</section>');

    // offsetHeight of body/html locks to the iframe viewport and leaves blank space under content.
    expect(srcDoc).toContain('measureContentHeight');
    expect(srcDoc).toContain('getBoundingClientRect');
    expect(srcDoc).toContain("targetElement.style.minHeight = '0'");
    expect(srcDoc).toContain('isMeasuringHeight');
    expect(srcDoc).not.toMatch(/body\s*\?\s*body\.offsetHeight/);
    expect(srcDoc).not.toMatch(/root\s*\?\s*root\.offsetHeight/);
  });

  it('forces content-sized html/body so min-height:100vh cannot inflate the frame', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section>Content</section>');

    expect(srcDoc).toContain('height:auto!important');
    expect(srcDoc).toContain('min-height:0!important');
    expect(srcDoc).toContain('max-height:none!important');
  });

  it('injects modern subtle scrollbar styles into preview documents', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section>Content</section>');

    expect(srcDoc).toContain('scrollbar-width:thin');
    expect(srcDoc).toContain('*::-webkit-scrollbar');
    expect(srcDoc).toContain('*::-webkit-scrollbar-thumb');
  });

  it('injects a sandboxed preview CSP while allowing inline scripts and HTTPS assets', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      '<html><head><title>Demo</title><script src="https://cdn.example/app.js"></script></head><body><img src="https://example.com/demo.png" alt="Demo"></body></html>',
    );

    expect(srcDoc).toContain('http-equiv="Content-Security-Policy"');
    expect(srcDoc).toContain("default-src 'none'");
    expect(srcDoc).toContain("script-src 'unsafe-inline'");
    expect(srcDoc).toContain('img-src http: https: data: blob:');
    expect(srcDoc).toContain('connect-src http: https: data: blob:');
    expect(srcDoc).toContain("frame-src 'none'");
    expect(srcDoc).toContain("object-src 'none'");
    expect(srcDoc).toContain("base-uri 'none'");
    expect(srcDoc.indexOf('http-equiv="Content-Security-Policy"')).toBeLessThan(srcDoc.indexOf('example.com/demo.png'));
  });

  it('allows sandboxed artifact previews to load HTTPS runtime assets', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      '<html><head><script type="module" src="https://cdn.example/app.js"></script><link rel="stylesheet" href="https://cdn.example/app.css"></head><body></body></html>',
    );

    expect(srcDoc).toContain("script-src 'unsafe-inline' http: https: blob:");
    expect(srcDoc).toContain("style-src 'unsafe-inline' http: https:");
    expect(srcDoc).toContain('font-src http: https: data:');
    expect(srcDoc).toContain('connect-src http: https: data: blob:');
    expect(srcDoc).toContain('worker-src blob:');
  });

  it('injects the preview CSP into fragment wrappers before bridge scripts', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section><p>Fragment</p></section>');

    expect(srcDoc).toContain('<head><meta http-equiv="Content-Security-Policy"');
    expect(srcDoc.indexOf('Content-Security-Policy')).toBeLessThan(srcDoc.indexOf(HTML_PREVIEW_MESSAGE_CHANNEL));
  });

  it('still injects the CSP when the artifact merely mentions the policy string', () => {
    // A tutorial artifact that documents `http-equiv="Content-Security-Policy"`
    // must not suppress the real injected policy — otherwise the sandboxed
    // preview runs without one.
    const srcDoc = buildHtmlPreviewSrcDoc(
      '<section><p>Add &lt;meta http-equiv="Content-Security-Policy" content="default-src ...&gt;</p></section>',
    );

    expect(srcDoc).toContain('http-equiv="Content-Security-Policy"');
    expect(srcDoc).toContain("default-src 'none'");
  });

  it('does not double-inject the theme or base font size when they are already present', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      '<html><head><style data-amc-live-artifact-theme="true">:root{--x:1}</style><style data-amc-live-artifact-base-font-size="true">:root{font-size:10px}</style></head><body>x</body></html>',
      { baseFontSize: 18, themeId: 'onyx' },
    );

    // Still no CSP meta (independent of theme/font-size), but the theme and
    // font-size injections must be skipped — not duplicated.
    expect(srcDoc.match(/data-amc-live-artifact-theme="true"/g)?.length).toBe(1);
    expect(srcDoc.match(/data-amc-live-artifact-base-font-size="true"/g)?.length).toBe(1);
  });

  it('injects a bridge command for clearing iframe selections from the parent', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section><p>Select this artifact text.</p></section>');

    expect(srcDoc).toContain("event.data.event !== 'clear-selection'");
    expect(srcDoc).toContain('window.getSelection()?.removeAllRanges()');
  });

  it('maps accent-surface to a soft tint, not solid bgAccent (avoids blue-on-blue invisible text)', () => {
    const pearl = buildHtmlPreviewSrcDoc('<section>x</section>', { themeId: 'pearl' });
    const onyx = buildHtmlPreviewSrcDoc('<section>x</section>', { themeId: 'onyx' });

    // Pearl: textLink and bgAccent are both #2563eb; surface must use soft bgInfo instead.
    expect(pearl).toContain('--amc-live-artifact-accent:#2563eb');
    // Surface alphas are floored at SEMANTIC_SURFACE_MIN_ALPHA (0.22) so the CSS
    // channel and the composited Graphviz fill channel render the same strength.
    expect(pearl).toContain('--amc-live-artifact-accent-surface:rgba(37, 99, 235, 0.22)');
    expect(pearl).not.toContain('--amc-live-artifact-accent-surface:#2563eb');
    expect(pearl).toContain('--amc-live-artifact-success-surface:rgba(22, 163, 74, 0.22)');
    // Every semantic surface is authored translucent, so the floor lands all four
    // on the same strength instead of leaving danger at full opacity.
    expect(pearl).toContain('--amc-live-artifact-danger-surface:rgba(220, 38, 38, 0.22)');
    expect(pearl).toContain('--amc-live-artifact-warning-surface:rgba(212, 167, 44, 0.22)');

    expect(onyx).toContain('--amc-live-artifact-accent:#6ba3fc');
    // Onyx already authors 0.25, above the floor, so it stays unchanged.
    expect(onyx).toContain('--amc-live-artifact-accent-surface:rgba(30, 58, 138, 0.25)');
    expect(onyx).not.toContain('--amc-live-artifact-accent-surface:#4f7cf5');
  });

  it('floors semantic surface alpha so CSS and Graphviz fills agree', () => {
    // Every semantic surface token must be a translucent tint that lands at or
    // above the shared floor; a lighter one renders as a pale tag while the
    // equivalent Graphviz node composites to the floor strength, and an opaque
    // one cannot be floored at all (the two channels then disagree).
    for (const themeId of ['pearl', 'onyx', 'graphite', 'sepia']) {
      const srcDoc = buildHtmlPreviewSrcDoc('<section>x</section>', { themeId });

      for (const varName of ['accent-surface', 'success-surface', 'danger-surface', 'warning-surface'] as const) {
        const match = new RegExp(`--amc-live-artifact-${varName}:(rgba\\([^)]*\\))`).exec(srcDoc);

        expect(match, `${themeId} ${varName} should be a translucent tint`).not.toBeNull();

        const alpha = Number(match![1].split(',').pop()?.replace(')', '').trim());
        expect(alpha, `${themeId} ${varName}`).toBeGreaterThanOrEqual(SEMANTIC_SURFACE_MIN_ALPHA);
      }
    }
  });

  it('maps surface-muted to the artifact muted surface, not the white input fill', () => {
    const pearl = buildHtmlPreviewSrcDoc('<section>x</section>', { themeId: 'pearl' });
    const sepia = buildHtmlPreviewSrcDoc('<section>x</section>', { themeId: 'sepia' });

    // bgInput is #ffffff in both light themes, which made table headers, inline
    // code chips, and progress tracks invisible against the message background.
    expect(pearl).toContain('--amc-live-artifact-surface-muted:#f4f5f7');
    expect(pearl).not.toContain('--amc-live-artifact-surface-muted:#ffffff');
    expect(sepia).toContain('--amc-live-artifact-surface-muted:#f4ece0');
  });

  it('adds an overflow guard so text cannot be silently clipped horizontally', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section><div style="display:grid">longvalue</div></section>');

    // The frame measures vertical extent only, so horizontal overflow would be
    // clipped by the frame's overflow-hidden with no scrollbar and no way to read it.
    expect(srcDoc).toContain('min-width:0');
    expect(srcDoc).toContain('overflow-wrap:anywhere');
  });

  it('injects table cell vertical-align and pill tag nowrap guards', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<table><tr><td><span>Tag</span></td></tr></table>');

    expect(srcDoc).toContain('table td,table th{vertical-align:top;}');
    expect(srcDoc).toContain(
      'table td,table th{border-left:none!important;border-right:none!important;border-top:none!important;}',
    );
    expect(srcDoc).toContain(
      ':where(div,section,article):has(> table:only-child){border:none!important;background:transparent!important;box-shadow:none!important;}',
    );
    expect(srcDoc).toContain(
      'span[style*="border-radius"][style*="padding"]{white-space:nowrap;display:inline-block;}',
    );
  });

  it('enforces 2x2 grid symmetry and injects grid symmetry guard for 4-item cards to prevent 3+1 orphan layout', () => {
    const fourCardHtml = `
      <section>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12em),1fr));gap:0.75rem;">
          <div class="card">Card 1</div>
          <div class="card">Card 2</div>
          <div class="card">Card 3</div>
          <div class="card">Card 4</div>
        </div>
      </section>
    `;
    const srcDoc = buildHtmlPreviewSrcDoc(fourCardHtml);

    // Verifies CSS symmetry guard injection
    expect(srcDoc).toContain(
      ':where(div,section,article)[style*="grid"][style*="auto-fit"]:has(> :nth-child(4):last-child)',
    );
    expect(srcDoc).toContain('grid-template-columns:repeat(2,minmax(0,1fr))!important;');

    // Verifies DOM-level normalization in the rendered body
    expect(srcDoc).toContain('grid-template-columns:repeat(2,minmax(0,1fr))');
    expect(srcDoc).not.toContain('repeat(auto-fit,minmax(min(100%,12em),1fr))');
  });

  it('preserves non-4 card grids and custom multi-column pipelines without unwanted rewriting', () => {
    const threeCardHtml = `
      <section>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12em),1fr));gap:0.75rem;">
          <div>Card 1</div>
          <div>Card 2</div>
          <div>Card 3</div>
        </div>
      </section>
    `;
    const srcDocThree = buildHtmlPreviewSrcDoc(threeCardHtml);
    expect(srcDocThree).toContain('repeat(auto-fit,minmax(min(100%,12em),1fr))');

    const fourStepPipelineHtml = `
      <section>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.5rem;">
          <div>Step 1</div>
          <div>Step 2</div>
          <div>Step 3</div>
          <div>Step 4</div>
        </div>
      </section>
    `;
    const srcDocPipeline = buildHtmlPreviewSrcDoc(fourStepPipelineHtml);
    expect(srcDocPipeline).toContain('repeat(4,1fr)');
  });

  it('balanceFourItemGrids directly normalizes 4-item auto-fit, auto-fill, and repeat(3) grid containers', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(
      `<div>
        <div id="target" style="display:grid;grid-template-columns:repeat(3, 1fr);gap:1rem;">
          <div>A</div><div>B</div><div>C</div><div>D</div>
        </div>
      </div>`,
      'text/html',
    );
    balanceFourItemGrids(doc);
    const target = doc.getElementById('target');
    expect(target?.getAttribute('style')).toContain('grid-template-columns:repeat(2,minmax(0,1fr))');
  });

  it('injects a declarative Live Artifact follow-up click bridge', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      `<section><button data-amc-followup='{"instruction":"Continue","state":{"selected":"B"}}'>Continue</button></section>`,
    );

    expect(srcDoc).toContain('data-amc-followup');
    expect(srcDoc).toContain("notify('followup'");
    expect(srcDoc).toContain("closest('[data-amc-followup]')");
    expect(srcDoc).toContain('JSON.parse');
  });

  it('injects a declarative copy bridge that relays data-amc-copy clicks', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(`<section><button data-amc-copy="npm install katex">Copy</button></section>`);

    expect(srcDoc).toContain('data-amc-copy');
    expect(srcDoc).toContain("closest('[data-amc-copy]')");
    expect(srcDoc).toContain("container.querySelector('pre > code')");
    expect(srcDoc).toContain('"copy"');
  });

  it('injects bridge helpers for collecting current declarative artifact state', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      `<section data-amc-followup-scope>
        <input data-amc-state-key="priority" value="low-risk" />
        <button data-amc-followup='{"instruction":"Continue"}'>Continue</button>
      </section>`,
    );

    expect(srcDoc).toContain('data-amc-state-key');
    expect(srcDoc).toContain('collectFollowupState');
    expect(srcDoc).toContain('data-amc-followup-scope');
    expect(srcDoc).toContain('mergeFollowupState');
  });

  it('injects a Live Artifact text selection bridge', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section><p>Select this artifact text.</p></section>');

    expect(srcDoc).toContain("notify('selection'");
    expect(srcDoc).toContain("document.addEventListener('selectionchange'");
    expect(srcDoc).toContain('window.getSelection');
    expect(srcDoc).toContain('getBoundingClientRect');
  });

  it('injects preview diagnostics for blocked resources and runtime failures', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      '<section><img src="https://example.com/missing.png" alt="Missing"></section>',
    );

    expect(srcDoc).toContain(HTML_PREVIEW_DIAGNOSTIC_EVENT);
    expect(srcDoc).toContain('resource-error');
    expect(srcDoc).toContain('runtime-error');
    expect(srcDoc).toContain('unhandledrejection');
    expect(srcDoc).toContain('securitypolicyviolation');
    expect(srcDoc).toContain('csp-violation');
  });

  it('does not fire followup for synthetic (untrusted) clicks', () => {
    const messages: unknown[] = [];
    const srcDoc = buildHtmlPreviewSrcDoc(
      `<section><button data-amc-followup="生成参考文献">生成参考文献</button></section>`,
    );
    const scriptContent = srcDoc.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    expect(scriptContent).toBeDefined();

    const originalPostMessage = window.postMessage;
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;

    window.postMessage = ((message: unknown) => {
      messages.push(message);
    }) as Window['postMessage'];
    window.requestAnimationFrame = ((callback: FrameRequestCallback) => {
      callback(0);
      return 0;
    }) as Window['requestAnimationFrame'];
    window.cancelAnimationFrame = (() => {}) as Window['cancelAnimationFrame'];

    try {
      document.body.innerHTML = '<section><button data-amc-followup="生成参考文献">生成参考文献</button></section>';
      window.eval(scriptContent!);
      // The bridge only honors real user gestures (event.isTrusted) so a
      // script-injected synthetic click (element.click() or dispatchEvent of a
      // fresh MouseEvent) cannot trigger a followup on the parent page. jsdom
      // cannot synthesize a trusted event, so we assert the security property:
      // an untrusted click produces no followup message.
      document.querySelector('button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

      expect(messages).toEqual([]);
    } finally {
      document.body.innerHTML = '';
      window.postMessage = originalPostMessage;
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it('does not relay data-amc-copy for synthetic (untrusted) clicks', () => {
    const messages: unknown[] = [];
    const srcDoc = buildHtmlPreviewSrcDoc(`<section><button data-amc-copy="npm install katex">Copy</button></section>`);
    const scriptContent = srcDoc.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    expect(scriptContent).toBeDefined();

    const originalPostMessage = window.postMessage;
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;

    window.postMessage = ((message: unknown) => {
      messages.push(message);
    }) as Window['postMessage'];
    window.requestAnimationFrame = ((callback: FrameRequestCallback) => {
      callback(0);
      return 0;
    }) as Window['requestAnimationFrame'];
    window.cancelAnimationFrame = (() => {}) as Window['cancelAnimationFrame'];

    try {
      document.body.innerHTML = '<section><button data-amc-copy="npm install katex">Copy</button></section>';
      window.eval(scriptContent!);
      // Same security property as the followup test: a synthetic (untrusted)
      // click must not fire a copy event to the parent page.
      document.querySelector('button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

      expect(messages).toEqual([]);
    } finally {
      document.body.innerHTML = '';
      window.postMessage = originalPostMessage;
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it('pre-renders TeX math delimiters inside preview HTML with KaTeX styles', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      '<section><p>Action chunk $a_{t:t+H-1}$</p><p>Loss $$L = ||\\epsilon - \\epsilon_\\theta(x_t,t)||^2$$</p></section>',
    );

    expect(srcDoc).toContain('class="katex"');
    expect(srcDoc).toContain('a_{t:t+H-1}');
    expect(srcDoc).toContain('L = ||\\epsilon - \\epsilon_\\theta(x_t,t)||^2');
    expect(srcDoc).toContain('data-amc-katex');
    expect(srcDoc).toContain('.katex');
  });

  it('pre-renders parenthesized and bracketed TeX math inside preview HTML', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      String.raw`<section><p>Inline \(a_t\)</p><p>Display \[E = mc^2\]</p></section>`,
    );

    expect(srcDoc).toContain('class="katex"');
    expect(srcDoc).toContain('a_t');
    expect(srcDoc).toContain('E = mc^2');
    expect(srcDoc).toContain('data-amc-katex');
    expect(srcDoc).not.toContain(String.raw`\(a_t\)`);
    expect(srcDoc).not.toContain(String.raw`\[E = mc^2\]`);
  });

  it('pre-renders common TeX math environments inside preview HTML', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      String.raw`<section><p>\begin{align}a&=b\\c&=d\end{align}</p><p>f(x)=\begin{cases}x,&x>0\\0,&x\le0\end{cases}</p></section>`,
    );

    expect(srcDoc).toContain('class="katex"');
    expect(srcDoc).toContain(String.raw`\begin{align}`);
    expect(srcDoc).toContain(String.raw`\begin{cases}`);
    expect(srcDoc).toContain('data-amc-katex');
    expect(srcDoc).not.toContain(String.raw`<p>\begin{align}`);
  });

  it('does not render TeX delimiters inside code-like preview HTML elements', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      '<section><p>Formula $x_t$</p><code>$x_t$</code><pre>$$y_t$$</pre></section>',
    );

    expect(srcDoc).toContain('class="katex"');
    expect(srcDoc).toContain('<code>$x_t$</code>');
    expect(srcDoc).toContain('<pre>$$y_t$$</pre>');
  });

  it('does not treat ordinary dollar amounts as preview math', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section><p>Budget $20 and $30 this week.</p></section>');

    expect(srcDoc).not.toContain('class="katex"');
    expect(srcDoc).toContain('Budget $20 and $30 this week.');
  });

  it('renders asymptotic complexity formulas in preview HTML', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section><p>AR $O(L)$</p><p>NAR $O(1)$</p></section>');

    expect(srcDoc).toContain('class="katex"');
    expect(srcDoc).toContain('O(L)');
    expect(srcDoc).toContain('O(1)');
    expect(srcDoc).not.toContain('$O(L)$');
    expect(srcDoc).not.toContain('$O(1)$');
  });

  it('renders comma-separated math variable lists in preview HTML', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section><p>Inputs: $K, V$ and $Q, K, V$</p></section>');

    expect(srcDoc).toContain('class="katex"');
    expect(srcDoc).not.toContain('$K, V$');
    expect(srcDoc).not.toContain('$Q, K, V$');
  });

  it('creates a static screenshot container without scripts or inline event handlers', async () => {
    const { container, cleanup } = await createStaticPreviewSnapshotContainer(
      '<html><head><style>.demo { color: red; }</style><script>window.parent.alert("x")</script></head><body class="demo" onclick="alert(1)"><button onmouseover="alert(2)">Run</button></body></html>',
      document,
    );

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('[onclick]')).toBeNull();
    expect(container.querySelector('[onmouseover]')).toBeNull();
    expect(container.textContent).toContain('Run');
    expect(container.querySelector('style')?.textContent).toContain('.demo');

    cleanup();
  });

  it('carries the artifact font size into the static snapshot so exported charts keep the scale', async () => {
    const { container, cleanup } = await createStaticPreviewSnapshotContainer(
      '<html><body><p>Export me</p></body></html>',
      document,
      { themeId: 'pearl', baseFontSize: 24 },
    );

    // The chart hydrator reads --amc-live-artifact-font-size out of this style
    // block; without it an exported PNG would render its charts at the 16px
    // baseline while the on-screen artifact used the user's setting.
    const styleText = Array.from(container.querySelectorAll('style'))
      .map((style) => style.textContent ?? '')
      .join('\n');
    expect(styleText).toContain('--amc-live-artifact-font-size:24px');

    cleanup();
  });

  it('keeps the static screenshot container renderable for html2canvas', async () => {
    const { container, cleanup } = await createStaticPreviewSnapshotContainer(
      '<html><body><div style="width:120px;height:40px;background:#000;color:#fff">Visible</div></body></html>',
      document,
    );

    expect(container.style.opacity).not.toBe('0');
    expect(container.style.visibility).not.toBe('hidden');
    expect(container.style.pointerEvents).toBe('none');
    expect(container.textContent).toContain('Visible');

    cleanup();
  });

  it('sets theme background color and text color on the snapshot container for dark themes', async () => {
    const { container, cleanup } = await createStaticPreviewSnapshotContainer(
      '<html><body><p>Dark snapshot content</p></body></html>',
      document,
      { themeId: 'onyx' },
    );

    // Onyx theme bgPrimary is #0c0c0e -> rgb(12, 12, 14)
    expect(container.style.background).toBe('rgb(12, 12, 14)');
    expect(container.style.color).toBe('var(--amc-live-artifact-text)');

    cleanup();
  });

  it('strips scripts and inline event handlers from artifact HTML before rendering', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      '<section><script>alert(1)</script><button onclick="alert(2)">Run</button><img src="javascript:alert(3)" alt="x"></section>',
    );

    expect(srcDoc).not.toContain('<script>alert(1)</script>');
    expect(srcDoc).not.toContain('onclick=');
    expect(srcDoc).not.toContain('javascript:alert(3)');
    expect(srcDoc).toContain('Run');
  });

  it('injects a horizontal-scroll fallback so wide artifacts are not clipped', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section>wide</section>');

    expect(srcDoc).toContain('overflow-x:auto;');
  });

  it('injects compact layout styles by default without outer body padding', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section>content</section>');

    expect(srcDoc).toContain('html,body{margin:0;padding:0;');
    expect(srcDoc).not.toContain('max-width:1120px');
  });

  it('injects comfortable reading margins and max-width canvas when isExpanded is true', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section>content</section>', { isExpanded: true });

    expect(srcDoc).toContain('max-width:1120px;margin:0 auto!important;');
    expect(srcDoc).toContain('padding:28px 36px 56px 36px!important;');
    expect(srcDoc).toContain('padding:16px 16px 36px 16px!important;');
  });

  it('injects serif reading font variable and body font-family when readingFontFamily is serif', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section>content</section>', { readingFontFamily: 'serif' });

    expect(srcDoc).toContain('--app-font-reading:var(--app-font-serif)');
    expect(srcDoc).toContain('font-family:var(--app-font-reading)');
  });

  it('injects sans reading font variable and body font-family by default', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section>content</section>', { readingFontFamily: 'sans' });

    expect(srcDoc).toContain('--app-font-reading:var(--app-font-sans)');
    expect(srcDoc).toContain('font-family:var(--app-font-reading)');
  });

  it('builds unrestricted code-block previews without CSP, sanitization, or theme height clamps', () => {
    const srcDoc = buildHtmlPreviewSrcDoc(
      [
        '<html><head><script src="https://cdn.example/app.js"></script></head>',
        '<body style="min-height:100vh">',
        '<script>window.boot=1</script>',
        '<iframe src="https://example.com/embed"></iframe>',
        '<button onclick="alert(1)">Go</button>',
        '<p>Budget $20</p>',
        '</body></html>',
      ].join(''),
      { privilege: 'unrestricted' },
    );

    expect(srcDoc).toContain('cdn.example/app.js');
    expect(srcDoc).toContain('<script>window.boot=1</script>');
    expect(srcDoc).toContain('<iframe src="https://example.com/embed"></iframe>');
    expect(srcDoc).toContain('onclick="alert(1)"');
    expect(srcDoc).toContain('Budget $20');
    expect(srcDoc).toContain('min-height:100vh');
    expect(srcDoc).toContain(HTML_PREVIEW_MESSAGE_CHANNEL);
    expect(srcDoc).not.toContain('Content-Security-Policy');
    expect(srcDoc).not.toContain('height:auto!important');
    expect(srcDoc).not.toContain('data-amc-live-artifact-theme');
  });

  it('wraps unrestricted HTML fragments without rewriting their markup', () => {
    const srcDoc = buildHtmlPreviewSrcDoc('<section onclick="x()">Hi</section>', { privilege: 'unrestricted' });

    expect(srcDoc).toContain('<section onclick="x()">Hi</section>');
    expect(srcDoc).toContain('<html>');
    expect(srcDoc).toContain(HTML_PREVIEW_MESSAGE_CHANNEL);
  });

  it('uses the same unrestricted engine when privilege is passed to the shared builder', () => {
    const html = '<section onclick="x()">Hi</section>';

    expect(buildHtmlPreviewSrcDoc(html, { privilege: 'unrestricted' })).toContain('onclick="x()"');
    expect(buildHtmlPreviewSrcDoc(html)).not.toContain('onclick=');
  });

  it('keeps inline handlers in unrestricted screenshot fallbacks', async () => {
    const { container, cleanup } = await createStaticPreviewSnapshotContainer(
      '<html><body><button onclick="run()">Go</button></body></html>',
      document,
      { sanitize: false },
    );

    expect(container.querySelector('[onclick]')?.getAttribute('onclick')).toBe('run()');
    expect(container.textContent).toContain('Go');

    cleanup();
  });

  describe('DOM-layer injection (script/comment/pre containing </body>)', () => {
    it('does not inject the bridge into a script string containing </body> (live artifacts)', () => {
      // Live Artifacts sanitize <script> tags entirely, so the script containing
      // the literal </body> is stripped. The bridge must still land in a real
      // <script> at the END of the body — never spliced into a string (which
      // would be a SyntaxError and white-screen the frame).
      const srcDoc = buildHtmlPreviewSrcDoc(
        `<html><head></head><body><script>const tpl = '<div></body></div>';</script><p>Hello</p></body></html>`,
      );

      const bridgeIndex = srcDoc.indexOf(HTML_PREVIEW_MESSAGE_CHANNEL);
      expect(bridgeIndex).toBeGreaterThan(srcDoc.indexOf('Hello'));
      // The script was sanitized out (its literal </body> string is gone).
      expect(srcDoc.indexOf('<div></body></div>')).toBe(-1);
    });

    it('does not inject the bridge before <pre> text that displays </body> (live artifacts)', () => {
      const srcDoc = buildHtmlPreviewSrcDoc(
        '<html><head></head><body><p>Intro</p><pre>&lt;/body&gt;</pre></body></html>',
      );

      const bridgeIndex = srcDoc.indexOf(HTML_PREVIEW_MESSAGE_CHANNEL);
      expect(bridgeIndex).toBeGreaterThan(srcDoc.indexOf('Intro'));
      // The pre text must survive un-escaped.
      expect(srcDoc).toContain('</body>');
    });

    it('does not inject the bridge into a script string containing </body> (unrestricted preview)', () => {
      const srcDoc = buildHtmlPreviewSrcDoc(
        `<html><head></head><body><script>const tpl = '<div></body></div>';</script><p>Hello</p></body></html>`,
        { privilege: 'unrestricted' },
      );

      const bridgeIndex = srcDoc.indexOf(HTML_PREVIEW_MESSAGE_CHANNEL);
      expect(bridgeIndex).toBeGreaterThan(srcDoc.indexOf('Hello'));
      expect(srcDoc.indexOf('<div></body></div>')).toBeGreaterThan(-1);
    });

    it('does not inject the bridge before a comment containing </body> (unrestricted preview)', () => {
      const srcDoc = buildHtmlPreviewSrcDoc(
        '<html><head></head><body><!-- literal </body> here --><p>Hello</p></body></html>',
        { privilege: 'unrestricted' },
      );

      const bridgeIndex = srcDoc.indexOf(HTML_PREVIEW_MESSAGE_CHANNEL);
      expect(bridgeIndex).toBeGreaterThan(srcDoc.indexOf('Hello'));
      expect(srcDoc).toContain('</body>');
    });

    it('wraps a fragment with no <html> root and appends the bridge last (unrestricted preview)', () => {
      const srcDoc = buildHtmlPreviewSrcDoc('<p>fragment</p>', { privilege: 'unrestricted' });

      const bridgeIndex = srcDoc.indexOf(HTML_PREVIEW_MESSAGE_CHANNEL);
      expect(bridgeIndex).toBeGreaterThan(srcDoc.indexOf('fragment'));
      // Serialized as a full document.
      expect(srcDoc).toMatch(/^<!DOCTYPE html><html>/);
    });

    it('still treats content whose string contains <html as a fragment needing a wrapper', () => {
      // A fragment whose text merely mentions "<html" must not be mistaken for
      // a complete document (the old sniffing regex matched the first "<html ").
      const srcDoc = buildHtmlPreviewSrcDoc('<p>show me &lt;html lang="en"&gt;</p>', { privilege: 'unrestricted' });

      expect(srcDoc).toMatch(/^<!DOCTYPE html><html>/);
      const bridgeIndex = srcDoc.indexOf(HTML_PREVIEW_MESSAGE_CHANNEL);
      expect(bridgeIndex).toBeGreaterThan(srcDoc.indexOf('show me'));
    });

    it('still injects CSP when model prose mentions the meta tag (DOM guard, not regex)', () => {
      const srcDoc = buildHtmlPreviewSrcDoc(
        '<section><p>Add &lt;meta http-equiv="Content-Security-Policy" content="default-src ...&gt;</p></section>',
      );

      expect(srcDoc).toContain('http-equiv="Content-Security-Policy"');
      expect(srcDoc).toContain("default-src 'none'");
    });

    it('does not double-inject the CSP meta when a real CSP element already exists', () => {
      const srcDoc = buildHtmlPreviewSrcDoc(
        '<html><head><meta http-equiv="Content-Security-Policy" content="default-src &apos;self&apos;"></head><body>x</body></html>',
      );

      expect(srcDoc.match(/http-equiv="Content-Security-Policy"/g)?.length).toBe(1);
    });

    it('injects the CSP meta into the head for fragment wrappers', () => {
      const srcDoc = buildHtmlPreviewSrcDoc('<section><p>Fragment</p></section>');

      const cspIndex = srcDoc.indexOf('Content-Security-Policy');
      const bodyIndex = srcDoc.indexOf('<body>');
      expect(cspIndex).toBeGreaterThan(-1);
      expect(cspIndex).toBeLessThan(bodyIndex);
    });
  });

  describe('echarts script injection', () => {
    it('injects echarts vendor script when document contains data-amc-chart', () => {
      const srcDoc = buildHtmlPreviewSrcDoc(
        '<html><body><div data-amc-chart=\'{"type":"bar","x":["A"],"series":[{"y":[1]}]}\'></div></body></html>',
      );

      expect(srcDoc).toContain('<script data-amc-echarts-script="true" src="/vendor/echarts.min.js"></script>');
    });

    it('does not inject echarts vendor script when document has no chart nodes', () => {
      const srcDoc = buildHtmlPreviewSrcDoc('<html><body><p>No charts here</p></body></html>');

      expect(srcDoc).not.toContain('data-amc-echarts-script');
      expect(srcDoc).not.toContain('/vendor/echarts.min.js');
    });

    it('injects micro-component growth keyframes and smooth transitions into preview theme styles', () => {
      const srcDoc = buildHtmlPreviewSrcDoc('<html><body><p>Test</p></body></html>');

      expect(srcDoc).toContain('@keyframes amc-bar-grow');
      expect(srcDoc).toContain('cubic-bezier(0.16,1,0.3,1)');
      expect(srcDoc).toContain('prefers-reduced-motion:reduce');
    });

    it('injects echarts vendor script into unrestricted preview documents with charts', () => {
      const srcDoc = buildHtmlPreviewSrcDoc('<div><div data-amc-chart=\'{"type":"bar"}\'></div></div>', {
        privilege: 'unrestricted',
      });

      expect(srcDoc).toContain('/vendor/echarts.min.js');
    });
  });

  describe('buildStandaloneHtmlArtifact', () => {
    it('builds a self-contained offline HTML document with theme variables and responsive meta', async () => {
      const html = await buildStandaloneHtmlArtifact('<div class="card">Hello Artifact</div>', {
        themeId: 'onyx',
        title: 'Custom Title',
        baseFontSize: 16,
      });

      expect(html).toMatch(/^<!DOCTYPE html>/);
      expect(html).toContain('<title>Custom Title</title>');
      expect(html).toContain('charset="UTF-8"');
      expect(html).toContain('name="viewport"');
      expect(html).toContain('--amc-live-artifact-text:');
      expect(html).toContain('--amc-live-artifact-surface:');
      expect(html).toContain('--amc-live-artifact-font-size:16px;');
      expect(html).toContain('html,body{background-color:#0c0c0e!important;}');
      expect(html).toContain('Hello Artifact');
    });

    it('hydrates declarative charts into static vector SVG for offline rendering', async () => {
      const rawHtml = `
        <div data-amc-chart='{"xAxis":{"type":"category","data":["Mon","Tue"]},"yAxis":{"type":"value"},"series":[{"type":"bar","data":[10,20]}]}'></div>
      `;

      const html = await buildStandaloneHtmlArtifact(rawHtml, { themeId: 'pearl' });

      expect(html).toContain('<svg');
      expect(html).toContain('data-amc-chart-rendered="1"');
    }, 15000);

    it('pre-renders KaTeX math formulas with KaTeX styles in standalone document', async () => {
      const rawHtml = '<p>Formula: $E=mc^2$</p>';
      const html = await buildStandaloneHtmlArtifact(rawHtml);

      expect(html).toContain('class="katex"');
      expect(html).toContain('data-amc-katex="true"');
    });

    it('preserves graphviz diagrams with single quotes in labels without attribute truncation', async () => {
      const rawHtml = `<div data-amc-graphviz='digraph { A [label="User\\'s request"]; B [label="Don\\'t stop"]; A -> B; }'></div>`;
      const html = buildHtmlPreviewSrcDoc(rawHtml);

      const doc = new DOMParser().parseFromString(html, 'text/html');
      const el = doc.querySelector('[data-amc-graphviz]');
      expect(el).not.toBeNull();
      expect(el!.getAttribute('data-amc-graphviz')).toBe(
        `digraph { A [label="User's request"]; B [label="Don't stop"]; A -> B; }`,
      );
    });
  });
});
