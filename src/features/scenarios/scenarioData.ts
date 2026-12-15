import { type SavedScenario } from '@/types';

export const SYSTEM_SCENARIO_IDS = [
  'reasoner-scenario-default',
  'succinct-scenario-default',
  'socratic-scenario-default',
  'formal-scenario-default',
];

const RESERVED_SCENARIO_IDS = new Set([...SYSTEM_SCENARIO_IDS, 'cyberpunk-rpg-scenario']);

interface ScenarioImportPayload {
  type: 'AllModelChat-Scenarios';
  version: 1;
  scenarios: SavedScenario[];
}

const getScenarioFingerprint = (scenario: SavedScenario): string =>
  JSON.stringify({
    title: scenario.title.trim(),
    systemInstruction: scenario.systemInstruction?.trim() ?? '',
    messages: scenario.messages.map(({ role, content }) => ({ role, content })),
  });

export const getExportableUserScenarios = (scenarios: SavedScenario[]): SavedScenario[] =>
  scenarios.filter((scenario) => !RESERVED_SCENARIO_IDS.has(scenario.id));

export const buildScenarioExportPayload = (scenarios: SavedScenario[]): ScenarioImportPayload => ({
  type: 'AllModelChat-Scenarios',
  version: 1,
  scenarios: getExportableUserScenarios(scenarios),
});

export const mergeImportedScenarios = ({
  existingScenarios,
  importedScenarios,
  createId,
}: {
  existingScenarios: SavedScenario[];
  importedScenarios: SavedScenario[];
  createId: () => string;
}): SavedScenario[] => {
  const merged = [...getExportableUserScenarios(existingScenarios)];
  const existingIds = new Set(merged.map((scenario) => scenario.id));
  const existingFingerprints = new Set(merged.map(getScenarioFingerprint));

  for (const importedScenario of importedScenarios) {
    if (RESERVED_SCENARIO_IDS.has(importedScenario.id)) {
      continue;
    }

    const fingerprint = getScenarioFingerprint(importedScenario);
    if (existingFingerprints.has(fingerprint)) {
      continue;
    }

    const nextScenario: SavedScenario = {
      ...importedScenario,
      id:
        !importedScenario.id || existingIds.has(importedScenario.id) || RESERVED_SCENARIO_IDS.has(importedScenario.id)
          ? createId()
          : importedScenario.id,
    };

    merged.push(nextScenario);
    existingIds.add(nextScenario.id);
    existingFingerprints.add(fingerprint);
  }

  return merged;
};
