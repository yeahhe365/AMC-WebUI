import {
  academicPaperPolisherScenario,
  annaScenario,
  audioDossierScenario,
  codebaseAuditorScenario,
  dataAnalystScenario,
  diagramArchitectScenario,
  eniManualPasteScenario,
  fopScenario,
  formalScenario,
  interactiveAppScenario,
  liveOralCoachScenario,
  longformEssayistScenario,
  pyriteScenario,
  reasonerScenario,
  resumeOptimizerScenario,
  shortVideoScriptScenario,
  socraticScenario,
  spatialRoboticsScenario,
  succinctScenario,
  unrestrictedScenario,
  videoModerationScenario,
  viralHeadlineArchitectScenario,
  visualPromptScenario,
  voxelScenario,
  xiaohongshuCopywriterScenario,
} from '@/constants/defaultScenarios';
import { type SavedScenario } from '@/types';
import { getExportableUserScenarios, SYSTEM_SCENARIO_IDS } from './scenarioData';

type ScenarioSeedStorage = Pick<Storage, 'getItem'>;

interface UserScenarioSeed {
  flag: string;
  scenarios: SavedScenario[];
}

interface InitializeScenarioStateResult {
  userScenarios: SavedScenario[];
  savedScenarios: SavedScenario[];
  didChange: boolean;
  seedFlagsToPersist: string[];
}

const SYSTEM_SCENARIOS: SavedScenario[] = [reasonerScenario, succinctScenario, socraticScenario, formalScenario];

const USER_SCENARIO_SEEDS: UserScenarioSeed[] = [
  {
    flag: 'hasSeededFirstTierPresets_v3',
    scenarios: [
      dataAnalystScenario,
      diagramArchitectScenario,
      interactiveAppScenario,
      codebaseAuditorScenario,
      audioDossierScenario,
      spatialRoboticsScenario,
      liveOralCoachScenario,
      visualPromptScenario,
    ],
  },
  {
    flag: 'hasSeededPlayablePresets_v3',
    scenarios: [voxelScenario],
  },
  {
    flag: 'hasSeededJailbreakPresets_v3',
    scenarios: [fopScenario, unrestrictedScenario, pyriteScenario, annaScenario, eniManualPasteScenario],
  },
  {
    flag: 'hasSeededContentAcademicPresets_v2',
    scenarios: [
      academicPaperPolisherScenario,
      resumeOptimizerScenario,
      xiaohongshuCopywriterScenario,
      longformEssayistScenario,
      shortVideoScriptScenario,
      viralHeadlineArchitectScenario,
    ],
  },
  {
    flag: 'hasSeededVideoModerationPresets_v1',
    scenarios: [videoModerationScenario],
  },
];

export { buildScenarioExportPayload, getExportableUserScenarios, mergeImportedScenarios } from './scenarioData';
export { SYSTEM_SCENARIO_IDS } from './scenarioData';

/**
 * Every scenario shipped with the app: read-only system presets plus the
 * seeded user presets (roleplay / creative). Used to separate "built-in" from
 * truly user-authored scenarios in the library UI.
 */
export const BUILT_IN_SCENARIO_IDS: string[] = [
  ...SYSTEM_SCENARIO_IDS,
  ...USER_SCENARIO_SEEDS.flatMap((seed) => seed.scenarios.map((scenario) => scenario.id)),
];

export const buildSavedScenarios = (userScenarios: SavedScenario[]): SavedScenario[] => [
  ...SYSTEM_SCENARIOS,
  ...getExportableUserScenarios(userScenarios),
];

// These presets live in IndexedDB and are editable. Upgrade only the exact original fields.
const refreshPreviewWording = (scenario: SavedScenario): SavedScenario => {
  if (scenario.id === diagramArchitectScenario.id) {
    const { systemInstruction } = diagramArchitectScenario;
    if (scenario.systemInstruction === systemInstruction?.replace('图表预览', 'LiveUI 侧边栏')) {
      return { ...scenario, systemInstruction };
    }
  }
  if (scenario.id === interactiveAppScenario.id) {
    const { systemInstruction, description } = interactiveAppScenario;
    const updatePrompt = scenario.systemInstruction === systemInstruction?.replace('HTML 预览沙箱', 'LiveUI 沙箱');
    const updateDescription =
      scenario.description === '利用 LiveUI 生成可直接交互操作的单文件 Web 微应用、实用工具与轻量小游戏。';
    if (updatePrompt || updateDescription) {
      return {
        ...scenario,
        ...(updatePrompt && { systemInstruction }),
        ...(updateDescription && { description }),
      };
    }
  }
  return scenario;
};

export const initializeScenarioState = (
  storedScenarios: SavedScenario[],
  storage: ScenarioSeedStorage,
): InitializeScenarioStateResult => {
  let userScenarios = getExportableUserScenarios(storedScenarios).map(refreshPreviewWording);
  const seedFlagsToPersist: string[] = [];
  let didChange =
    userScenarios.length !== storedScenarios.length ||
    userScenarios.some((scenario, index) => scenario !== storedScenarios[index]);

  for (const seed of USER_SCENARIO_SEEDS) {
    if (storage.getItem(seed.flag)) {
      continue;
    }

    const existingIndexMap = new Map(userScenarios.map((scenario, index) => [scenario.id, index]));
    const newScenarios: SavedScenario[] = [];

    for (const seedScenario of seed.scenarios) {
      const existingIdx = existingIndexMap.get(seedScenario.id);
      if (existingIdx !== undefined) {
        const existing = userScenarios[existingIdx];
        const shouldUpdateTitle =
          (existing.messages.length === 0 || existing.id === eniManualPasteScenario.id) &&
          existing.title !== seedScenario.title &&
          seedScenario.title.endsWith(existing.title);
        const shouldUpdateCategory =
          existing.messages.length === 0 &&
          seedScenario.category !== undefined &&
          existing.category !== seedScenario.category;

        if (shouldUpdateTitle || shouldUpdateCategory) {
          userScenarios[existingIdx] = {
            ...existing,
            ...(shouldUpdateTitle ? { title: seedScenario.title } : {}),
            ...(shouldUpdateCategory ? { category: seedScenario.category } : {}),
          };
          didChange = true;
        }
      } else {
        newScenarios.push(seedScenario);
      }
    }

    if (newScenarios.length > 0) {
      userScenarios = [...userScenarios, ...newScenarios];
      didChange = true;
    }

    seedFlagsToPersist.push(seed.flag);
  }

  return {
    userScenarios,
    savedScenarios: buildSavedScenarios(userScenarios),
    didChange,
    seedFlagsToPersist,
  };
};
