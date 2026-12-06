export type WelcomeAsciiFill = 'dots' | 'ascii';

// The three bands of AMC's mark on a 100 × 100 grid.
const MARK_OUTLINES = [
  [
    [3, 50],
    [44, 4],
    [55, 4],
    [91, 44],
    [58, 23],
    [16, 50],
  ],
  [
    [13, 65],
    [60, 33],
    [95, 47],
    [70, 45],
    [26, 78],
  ],
  [
    [31, 86],
    [69, 53],
    [98, 46],
    [49, 95],
    [40, 95],
  ],
] as const;
const BAND_OPACITIES = [0.52, 0.62, 0.48] as const;
const BAND_STAGGER = 0.085;
const BAND_REVEAL_DURATION = 0.23;
const FADE_DURATION = 0.32;

const CODE = [
  'const chat = createConversation();',
  'const { model, content } = message;',
  'await model.reply(prompt);',
  'for (const chunk of stream) {',
  '  messages.append(chunk);',
  'return conversation.at(-1);',
  'const models = await listModels();',
  'render(markdown);  // AMC',
] as const;

export function createWelcomeAsciiArtwork(context: CanvasRenderingContext2D) {
  const bands = MARK_OUTLINES.map((points, index) => {
    const outline = new Path2D();
    for (const [x, y] of points) outline.lineTo(x, y);
    outline.closePath();

    const dots = new Path2D();
    for (let y = 1; y < 100; y += 2.2) {
      for (let x = 1; x < 100; x += 2.2) {
        if (!context.isPointInPath(outline, x, y)) continue;
        const radius = 0.63;
        dots.moveTo(x + radius, y);
        dots.arc(x, y, radius, 0, Math.PI * 2);
      }
    }
    return { outline, dots, opacity: BAND_OPACITIES[index] };
  });

  const lettering = Array.from({ length: 25 }, (_, row) => ({
    x: -3 * (row % 5),
    y: 4 + row * 4,
    text: `${CODE[row % CODE.length]}  ${CODE[(row + 3) % CODE.length]}  ${CODE[(row + 6) % CODE.length]}`,
  }));

  return (
    width: number,
    spaceAboveGreeting: number,
    progress: number,
    fill: WelcomeAsciiFill,
    style: CSSStyleDeclaration,
  ) => {
    const size = Math.min(width * 0.45, spaceAboveGreeting * 0.78, 224);
    const fade = Math.min(1, (1 - progress) / FADE_DURATION);
    const opacity = fade * fade * (3 - 2 * fade);

    context.save();
    context.translate((width - size) / 2, (spaceAboveGreeting - size) / 2);
    context.scale(size / 100, size / 100);
    context.fillStyle = style.color;
    context.font = `500 3.4px ${style.fontFamily}`;
    for (const [index, band] of bands.entries()) {
      const reveal = Math.min(1, (progress - index * BAND_STAGGER) / BAND_REVEAL_DURATION);
      if (reveal <= 0) continue;

      context.save();
      context.globalAlpha = opacity * band.opacity * Math.min(1, reveal * 4);
      if (reveal < 1) {
        const revealedWidth = 100 * (1 - (1 - reveal) ** 2);
        context.beginPath();
        context.rect(0, 0, revealedWidth, 100);
        context.clip();
      }
      if (fill === 'dots') {
        context.fill(band.dots);
      } else {
        context.clip(band.outline);
        for (const line of lettering) context.fillText(line.text, line.x, line.y);
      }
      context.restore();
    }
    context.restore();
  };
}
