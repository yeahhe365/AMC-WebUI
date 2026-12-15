import { Github, Star, ExternalLink, History } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { useI18n } from '@/contexts/I18nContext';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { useSettingsStore } from '@/stores/settingsStore';
import { isDarkThemeId } from '@/utils/theme/themeMode';

import packageJson from '../../../../package.json';

const GITHUB_REPOSITORY = 'https://github.com/yeahhe365/AMC-WebUI';
const LINK_CLASS = `flex min-h-12 min-w-0 items-center gap-3 px-4 py-3 text-sm font-medium text-[var(--theme-text-primary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] wrap-anywhere [&>svg]:shrink-0 [&>svg]:text-[var(--theme-text-secondary)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`;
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
    <div
      data-settings-item="about-root"
      className="mx-auto max-w-md space-y-6 py-4 sm:space-y-8 sm:py-10 [@media(max-height:480px)]:py-0"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <img
          src={isDarkThemeId(themeId) ? '/app-logo-dark.png' : '/app-logo.png'}
          alt={t('aboutLogoAlt')}
          className="h-auto w-32 sm:w-40"
        />
        <p className="whitespace-pre-line text-balance text-sm leading-relaxed text-[var(--theme-text-secondary)] sm:whitespace-normal">
          {t('aboutDescription')}
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--theme-border-secondary)]/60">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-[var(--theme-bg-secondary)]/60 px-4 py-4">
          <div className="flex flex-wrap items-baseline gap-x-2 text-sm font-medium text-[var(--theme-text-primary)]">
            {t('aboutInstalledVersion')}
            <span className="font-mono text-sm tabular-nums text-[var(--theme-text-secondary)]">v{currentVersion}</span>
          </div>
          <p
            role="status"
            className="flex items-center gap-2 text-xs leading-relaxed text-[var(--theme-text-secondary)] wrap-anywhere"
          >
            <span className={`size-1.5 shrink-0 rounded-full ${getStatusColor()}`} aria-hidden="true" />
            <span>
              {getStatusText()}
              {isUpdateAvailable && latestVersion ? ` (${latestVersion})` : null}
            </span>
          </p>
        </div>
        <a href={`${GITHUB_REPOSITORY}/releases`} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
          <History size={17} aria-hidden="true" />
          {t('aboutReleasesLink')}
          <ExternalLink size={14} className="ml-auto" aria-hidden="true" />
        </a>
        <a
          href={GITHUB_REPOSITORY}
          target="_blank"
          rel="noopener noreferrer"
          data-settings-item="about-github"
          className={`${LINK_CLASS} border-t border-[var(--theme-border-secondary)]/50`}
        >
          <Github size={17} aria-hidden="true" />
          {t('aboutViewOnGithub')}
          <ExternalLink size={14} className="ml-auto" aria-hidden="true" />
        </a>
        {stars !== null && (
          <a
            href={`${GITHUB_REPOSITORY}/stargazers`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${LINK_CLASS} border-t border-[var(--theme-border-secondary)]/50`}
          >
            <Star size={17} aria-hidden="true" />
            <span className="tabular-nums">
              {stars.toLocaleString(language)} {t('aboutStarsLabel')}
            </span>
            <ExternalLink size={14} className="ml-auto" aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );
};
