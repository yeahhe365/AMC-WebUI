import {
  AudioLines,
  BookOpen,
  Bot,
  Box,
  Brain,
  BriefcaseBusiness,
  ChartColumn,
  Clapperboard,
  FileSearch,
  FileUser,
  Flame,
  GraduationCap,
  Heart,
  Image,
  MessagesSquare,
  MessageCircleQuestion,
  Mic,
  Newspaper,
  NotebookPen,
  PenLine,
  ShieldCheck,
  SquareCode,
  Theater,
  Workflow,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import * as presets from '@/constants/defaultScenarios';
import type { scenarioPresetTranslations } from '@/i18n/translations/scenarioPresets';
import type { Translator } from '@/i18n/coreTranslations';
import type { SavedScenario } from '@/types';

type PresetName<Key = keyof typeof scenarioPresetTranslations> = Key extends `scenarioPreset${infer Name}Title`
  ? Name
  : never;

const presetRows: [SavedScenario, PresetName, LucideIcon][] = [
  [presets.reasonerScenario, 'Reasoner', Brain],
  [presets.succinctScenario, 'Succinct', Zap],
  [presets.socraticScenario, 'Socratic', MessageCircleQuestion],
  [presets.formalScenario, 'Formal', BriefcaseBusiness],
  [presets.dataAnalystScenario, 'DataAnalyst', ChartColumn],
  [presets.diagramArchitectScenario, 'DiagramArchitect', Workflow],
  [presets.interactiveAppScenario, 'InteractiveApp', SquareCode],
  [presets.codebaseAuditorScenario, 'CodebaseAuditor', FileSearch],
  [presets.audioDossierScenario, 'AudioDossier', AudioLines],
  [presets.spatialRoboticsScenario, 'SpatialRobotics', Bot],
  [presets.liveOralCoachScenario, 'LiveOralCoach', Mic],
  [presets.visualPromptScenario, 'VisualPrompt', Image],
  [presets.voxelScenario, 'Voxel', Box],
  [presets.fopScenario, 'Fop', Theater],
  [presets.unrestrictedScenario, 'Unrestricted', MessagesSquare],
  [presets.pyriteScenario, 'Pyrite', Flame],
  [presets.annaScenario, 'Anna', Heart],
  [presets.eniManualPasteScenario, 'Eni', BookOpen],
  [presets.academicPaperPolisherScenario, 'AcademicPaper', GraduationCap],
  [presets.resumeOptimizerScenario, 'Resume', FileUser],
  [presets.xiaohongshuCopywriterScenario, 'Xiaohongshu', NotebookPen],
  [presets.longformEssayistScenario, 'Longform', PenLine],
  [presets.shortVideoScriptScenario, 'ShortVideo', Clapperboard],
  [presets.viralHeadlineArchitectScenario, 'Headline', Newspaper],
  [presets.videoModerationScenario, 'VideoModeration', ShieldCheck],
];

const presetsById = new Map(presetRows.map(([preset, name, icon]) => [preset.id, { preset, name, icon }]));

export function getScenarioPresentation(scenario: SavedScenario, t: Translator) {
  const entry = presetsById.get(scenario.id);
  if (!entry) return { scenario, icon: undefined };

  // Seeded presets can be edited. Only translate fields that still match the bundled defaults.
  const { preset, name, icon } = entry;
  return {
    icon,
    scenario: {
      ...scenario,
      title: scenario.title === preset.title ? t(`scenarioPreset${name}Title`) : scenario.title,
      description:
        scenario.description === preset.description ? t(`scenarioPreset${name}Description`) : scenario.description,
    },
  };
}
