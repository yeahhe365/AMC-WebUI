import { answerLibrary } from '@/features/open-ui/answerLibrary';
import { LIVE_UI_PROMPT_MARKER, OPEN_UI_FENCE_LANGUAGE } from '@/utils/live-ui/openUiProtocol';

export const OPEN_UI_SYSTEM_PROMPT = answerLibrary.prompt({
  preamble: [
    LIVE_UI_PROMPT_MARKER,
    'Answer directly in the user’s language using OpenUI Lang.',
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
    [
      '```' + OPEN_UI_FENCE_LANGUAGE,
      'root = Answer([plan])',
      'plan = Form("Restore test", "Suggest a restore plan for the selected destination and data size.", [{key: "size", label: "Size (GB)", kind: "number", required: true}, {key: "target", label: "Destination", kind: "select", options: ["Spare drive", "Test NAS"], required: true}, {key: "empty", label: "The destination is empty", kind: "checkbox", required: true}], "Plan test")',
      '```',
    ].join('\n'),
  ],
  additionalRules: [
    'For substantial answers, include a specific title and a one-sentence takeaway (up to 480 characters). Omit the header for short replies.',
    'Use real data. Keep labels and titles within 160 characters. If the data exceeds component limits, preserve it in Markdown.',
    'Keep code, equations, links, quotations, references and media-position tags in Markdown outside the block. Honor any specific format the user requests.',
    'Define components in display order. Escape newlines and quotes inside strings.',
    'For explicitly requested HTML source or a complete website, return an ordinary html code block.',
  ],
});
