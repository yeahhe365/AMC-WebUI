import { Github, Star, ExternalLink } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_OUTLINE_BUTTON_CLASS } from '@/constants/buttonClasses';
import { SETTINGS_SECTION_CARD_CLASS } from '@/constants/designTokens';
import { useSettingsStore } from '@/stores/settingsStore';
import { isDarkThemeId } from '@/utils/theme/themeMode';

import packageJson from '../../../../package.json';

const GITHUB_REPOSITORY = 'https://github.com/yeahhe365/AMC-WebUI';
const GITHUB_API = 'https://api.github.com/repos/yeahhe365/AMC-WebUI';

const compareVersions = (versionA: string, versionB: string): number => {
  const partsA = versionA.replace(/^v/, '').split('.').map(Number);
  const partsB = versionB.replace(/^v/, '').split('.').map(Number);
  const maxSegmentCount = Math.max(partsA.length, partsB.length);

  for (let index = 0; index < maxSegmentCount; index++) {
    const segmentA = partsA[index] || 0;
    const segmentB = partsB[index] || 0;
    if (segmentA > segmentB) return 1;
    if (segmentA < segmentB) return -1;
  }
  return 0;
};

export const AboutSection: React.FC = () => {
  const { t, language } = useI18n();
  const themeId = useSettingsStore((state) => state.currentTheme.id);
  const currentVersion = packageJson.version;
  const [stars, setStars] = useState<number | null>(null);
  const [latestVersion, setLatestVersion] = useState<string | null>();
  const isLoading = latestVersion === undefined;

  useEffect(() => {
    let isActive = true;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8_000);

    const fetchGithub = async (path: string) => {
      const response = await fetch(`${GITHUB_API}${path}`, { signal: controller.signal });
      return response.ok ? await response.json() : null;
    };

    const loadStars = async () => {
      try {
        const data = await fetchGithub('');
        if (isActive && typeof data?.stargazers_count === 'number') setStars(data.stargazers_count);
      } catch {
        // The repository link is available independently of the star count.
      }
    };

    const loadRelease = async () => {
      let nextVersion: string | null = null;
      try {
        const data = await fetchGithub('/releases/latest');
        if (typeof data?.tag_name === 'string' && /^v?\d+\.\d+(?:\.\d+)?$/.test(data.tag_name)) {
          nextVersion = data.tag_name;
        }
      } finally {
        if (isActive) setLatestVersion(nextVersion);
      }
    };

    void Promise.allSettled([loadStars(), loadRelease()]).then(() => window.clearTimeout(timeoutId));
    return () => {
      isActive = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  const comparison = latestVersion ? compareVersions(latestVersion, currentVersion) : 0;
  const isUpdateAvailable = comparison === 1;
  const isBeta = comparison === -1;
  const isReleaseStatusUnavailable = latestVersion === null;

  const getStatusColor = () => {
    if (isLoading) return 'bg-[var(--theme-text-info)]';
    if (isUpdateAvailable) return 'bg-[var(--theme-text-warning)]';
    if (isBeta) return 'bg-[var(--theme-text-info)]';
    if (isReleaseStatusUnavailable) return 'bg-[var(--theme-text-tertiary)]';
    return 'bg-[var(--theme-text-success)]';
  };

  const getStatusText = () => {
    if (isLoading) return t('aboutVersionChecking');
    if (isUpdateAvailable) return t('aboutUpdateAvailable');
    if (isBeta) return t('aboutBeta');
    if (isReleaseStatusUnavailable) return t('aboutReleaseCheckFailed');
    return t('aboutLatestVersion');
  };

  return (
    <div data-settings-item="about-root" className={`${SETTINGS_SECTION_CARD_CLASS} max-w-xl space-y-4`}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
        <img
          src={isDarkThemeId(themeId) ? '/app-logo-dark.png' : '/app-logo.png'}
          alt={t('aboutLogoAlt')}
          className="h-auto w-20 shrink-0 sm:w-24"
        />
        <div>
          <div className="text-xs font-medium text-[var(--theme-text-secondary)]">{t('aboutInstalledVersion')}</div>
          <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-[var(--theme-text-primary)]">
            v{currentVersion}
          </div>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-[var(--theme-text-secondary)]">{t('aboutDescription')}</p>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--theme-border-secondary)]/55 pt-3">
        <p role="status" className="flex items-center gap-2 text-xs leading-relaxed text-[var(--theme-text-secondary)]">
          <span className={`size-1.5 shrink-0 rounded-full ${getStatusColor()}`} aria-hidden="true" />
          <span>
            {getStatusText()}
            {isUpdateAvailable && latestVersion ? ` (${latestVersion})` : null}
          </span>
        </p>
        <a
          href={`${GITHUB_REPOSITORY}/releases`}
          target="_blank"
          rel="noopener noreferrer"
          className={SETTINGS_OUTLINE_BUTTON_CLASS}
        >
          {t('aboutReleasesLink')}
          <ExternalLink size={13} aria-hidden="true" />
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={GITHUB_REPOSITORY}
          target="_blank"
          rel="noopener noreferrer"
          data-settings-item="about-github"
          className={SETTINGS_OUTLINE_BUTTON_CLASS}
        >
          <Github size={15} aria-hidden="true" />
          <span>{t('aboutViewOnGithub')}</span>
        </a>
        {stars !== null && (
          <a
            href={`${GITHUB_REPOSITORY}/stargazers`}
            target="_blank"
            rel="noopener noreferrer"
            className={SETTINGS_OUTLINE_BUTTON_CLASS}
          >
            <Star size={15} aria-hidden="true" />
            <span className="tabular-nums">{stars.toLocaleString(language)}</span>
            <span>{t('aboutStarsLabel')}</span>
          </a>
        )}
      </div>
    </div>
  );
};
