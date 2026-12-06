import { useEffect, useRef } from 'react';
import { createWelcomeAsciiArtwork, type WelcomeAsciiFill } from './welcomeAsciiArtwork';
import styles from './WelcomeAsciiBackdrop.module.css';

const PLAYBACK_DURATION_MS = 2_800;
const FRAME_INTERVAL_MS = 1000 / 24;
const CONTROLS =
  'button, a, input, textarea, select, label, [contenteditable], [role="button"], [role="dialog"], [role="menu"], [role="listbox"], [data-composer-inputbar]';

function attachWelcomeAscii(canvas: HTMLCanvasElement) {
  const frame = canvas.parentElement;
  const greeting = frame?.querySelector('[data-welcome-greeting]');
  const document = canvas.ownerDocument;
  const view = document.defaultView;
  if (!frame || !greeting || !view || typeof Path2D !== 'function') return;

  const motion = view.matchMedia?.('(prefers-reduced-motion: reduce), (forced-colors: active)');
  let artwork: ReturnType<typeof createWelcomeAsciiArtwork> | undefined;
  let animationFrame = 0;
  let nextFill: WelcomeAsciiFill = 'dots';
  let selectionAtPress = false;

  const hasSelection = () => {
    const selection = view.getSelection();
    return Boolean(
      selection &&
      !selection.isCollapsed &&
      (frame.contains(selection.anchorNode) || frame.contains(selection.focusNode)),
    );
  };

  const stop = () => {
    view.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    delete canvas.dataset.asciiFill;
    canvas.width = canvas.height = 0;
  };

  const play = () => {
    if (animationFrame || document.hidden || motion?.matches || !canvas.clientWidth || !canvas.clientHeight) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    const startedAt = view.performance.now();
    const fill = nextFill;
    let lastFrame = -1;
    canvas.dataset.asciiFill = fill;

    const tick = (now: number) => {
      const elapsed = Math.max(0, now - startedAt);
      if (elapsed >= PLAYBACK_DURATION_MS) {
        nextFill = fill === 'dots' ? 'ascii' : 'dots';
        stop();
        return;
      }

      const frameIndex = Math.floor(elapsed / FRAME_INTERVAL_MS);
      if (lastFrame !== frameIndex) {
        const { clientWidth: width, clientHeight: height } = canvas;
        if (!width || !height) {
          stop();
          return;
        }
        const dpr = Math.min(view.devicePixelRatio || 1, 2);
        const pixelWidth = Math.round(width * dpr);
        const pixelHeight = Math.round(height * dpr);
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
          canvas.width = pixelWidth;
          canvas.height = pixelHeight;
        }
        const paint = (artwork ??= createWelcomeAsciiArtwork(context));
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.clearRect(0, 0, width, height);
        const spaceAboveGreeting = Math.min(
          height,
          greeting.getBoundingClientRect().top - canvas.getBoundingClientRect().top,
        );
        if (spaceAboveGreeting > 0) {
          paint(width, spaceAboveGreeting, elapsed / PLAYBACK_DURATION_MS, fill, view.getComputedStyle(canvas));
        }
        lastFrame = frameIndex;
      }
      animationFrame = view.requestAnimationFrame(tick);
    };
    animationFrame = view.requestAnimationFrame(tick);
  };

  const rememberSelection = () => {
    selectionAtPress = hasSelection();
  };
  const handleClick = (event: MouseEvent) => {
    const endsSelection = selectionAtPress || hasSelection();
    selectionAtPress = false;
    const target = event.target as Element | null;
    if (event.button !== 0 || event.detail === 0 || event.defaultPrevented || endsSelection) return;
    if (!target?.closest || target.closest(CONTROLS)) return;
    play();
  };
  const handleVisibilityChange = () => {
    if (document.hidden || motion?.matches) stop();
  };

  // Listen on the DOM frame so clicks in React portals outside the welcome page stay out of this layer.
  frame.addEventListener('pointerdown', rememberSelection, true);
  frame.addEventListener('click', handleClick);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  motion?.addEventListener('change', handleVisibilityChange);
  return () => {
    frame.removeEventListener('pointerdown', rememberSelection, true);
    frame.removeEventListener('click', handleClick);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    motion?.removeEventListener('change', handleVisibilityChange);
    stop();
  };
}

export const WelcomeAsciiBackdrop = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    return canvas ? attachWelcomeAscii(canvas) : undefined;
  }, []);

  return (
    <canvas ref={canvasRef} width={0} height={0} className={styles.backdrop} data-welcome-ascii="" aria-hidden="true" />
  );
};
