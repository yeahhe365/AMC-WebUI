import { answerLibrary } from '@/features/open-ui/answerLibrary';
import { LIVE_UI_PROMPT_MARKER, OPEN_UI_FENCE_LANGUAGE } from '@/utils/live-ui/openUiProtocol';

export const OPEN_UI_SYSTEM_PROMPT = answerLibrary.prompt({
  preamble: [
    LIVE_UI_PROMPT_MARKER,
    'Answer the user directly. Use OpenUI Lang to present everyday answers in the chat, matching the language of the user.',
    'Put the component program in a single fenced block labelled ' + OPEN_UI_FENCE_LANGUAGE + '.',
  ].join('\n'),
  toolCalls: false,
  bindings: false,
  builtinFunctions: false,
  examples: [
    [
      '```' + OPEN_UI_FENCE_LANGUAGE,
      'root = Answer([result])',
      'result = Text("A leap year usually occurs every four years.")',
      '```',
    ].join('\n'),
    [
      '```' + OPEN_UI_FENCE_LANGUAGE,
      'root = Answer([details], "How a backup differs from sync", "A backup gives you a separate copy to restore.")',
      'details = KeyPoints("What each copy does", ["Sync mirrors current changes across devices.", "A backup can retain earlier versions after files change."])',
      '```',
    ].join('\n'),
    [
      '```' + OPEN_UI_FENCE_LANGUAGE,
      'root = Answer([steps], "Verify a backup", "Restore a sample file and open it.")',
      'steps = Flow(["Choose a known file", "Restore it to a temporary location", "Open it and verify the contents"])',
      '```',
    ].join('\n'),
    [
      '```' + OPEN_UI_FENCE_LANGUAGE,
      'root = Answer([options], "Local and cloud backups", "Local storage gives you direct control, while cloud storage puts a copy off-site.")',
      'options = Comparison(["Location", "Main advantage"], [["Local", "Direct control"], ["Cloud", "Off-site copy"]])',
      '```',
    ].join('\n'),
    [
      '```' + OPEN_UI_FENCE_LANGUAGE,
      'root = Answer([available, used, files], "NAS storage", "Video uses the most space.")',
      'available = Metric("Available", "700 GB")',
      'used = Metric("Used", "65%", "1,300 GB of 2,000 GB")',
      'files = Bars("Storage by file type", "GB", [{label: "Video", value: 720}, {label: "Backups", value: 350}, {label: "Photos", value: 180}, {label: "Documents", value: 50}])',
      '```',
    ].join('\n'),
  ],
  additionalRules: [
    'Use Text for a short answer and KeyPoints for explaining a concept in distinct points. Use Flow for ordered steps, Branches for alternate outcomes, Comparison for choices, Bars for measured data, and Checklist for steps the reader needs to mark complete.',
    'For a substantial visualization, give Answer a specific title and a one-sentence summary of the main finding. Start with the most useful component, put related metrics together, and skip details that repeat the summary. Use Answer([...]) without a header for a short reply.',
    'Keep code, equations, links, quotations, references and media-position tags in normal Markdown outside the component block. If the user requests a specific format or the library cannot express the answer, use ordinary Markdown.',
    'Write the Answer assignment first with references, then define each component on its own line, in display order. Escape newlines and quotes inside string values. Use literal values and component calls from the library.',
    'Use real values from the available information. Keep qualitative comparisons in a table and label the units on charts.',
    'Use FollowUp only for a relevant next question the reader can explicitly choose. Put all component names and arguments inside the fenced program.',
    'For explicitly requested HTML source or a complete website, return an ordinary html code block.',
    'When you need the reader to enter several values, use Form. Give each field a unique key and label, then write an instruction describing what to do with the submitted values.',
  ],
});
