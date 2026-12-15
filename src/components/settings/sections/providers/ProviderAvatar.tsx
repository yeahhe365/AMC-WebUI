import React, { useState } from 'react';
import { getModelIcon } from '@/components/shared/ModelIcon';
import { resolveIconRef } from '@/components/shared/modelIconRegistry';
import type { ThirdPartyTemplateId } from '@/types';
import { generateColorFromChar, getFirstCharacter } from '@/utils/third-party/thirdPartyApiProviders';

interface ProviderAvatarProps {
  name: string;
  templateId?: ThirdPartyTemplateId | string;
  modelId?: string;
  modelName?: string;
  size?: number;
  className?: string;
  icon?: string;
}

export const ProviderAvatar: React.FC<ProviderAvatarProps> = ({
  name,
  templateId,
  modelId,
  modelName,
  size = 28,
  className = '',
  icon,
}) => {
  const [failedImage, setFailedImage] = useState<string | null>(null);

  if (icon && icon.trim()) {
    const trimmed = icon.trim();
    const isImage =
      trimmed.startsWith('data:image/') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('blob:') ||
      trimmed.startsWith('/') ||
      /\.(png|jpe?g|svg|webp|gif|ico)(\?.*)?$/i.test(trimmed);

    if (isImage && failedImage !== trimmed) {
      return (
        <div
          className={`flex-shrink-0 flex items-center justify-center rounded-full overflow-hidden bg-[var(--theme-bg-tertiary)]/50 border border-[var(--theme-border-secondary)]/40 ${className}`}
          style={{ width: size, height: size }}
        >
          <img
            src={trimmed}
            alt={name}
            width={size}
            height={size}
            draggable={false}
            onError={() => setFailedImage(trimmed)}
            className="w-full h-full object-cover"
          />
        </div>
      );
    }

    if (!isImage) {
      const fontSize = Math.max(12, Math.round(size * 0.55));
      return (
        <div
          className={`flex-shrink-0 flex items-center justify-center rounded-full bg-[var(--theme-bg-tertiary)] select-none shadow-xs border border-[var(--theme-border-secondary)]/40 ${className}`}
          style={{
            width: size,
            height: size,
            fontSize: `${fontSize}px`,
          }}
          aria-hidden="true"
        >
          {trimmed}
        </div>
      );
    }
  }

  const {
    key: logoKey,
    url: logoUrl,
    darkUrl,
  } = resolveIconRef(modelId, undefined, templateId, modelName || (modelId ? name : undefined));
  const isCustomOrGeneric = logoKey === 'custom';

  if (modelId && logoKey === 'lyria') {
    return (
      <div className={`flex shrink-0 items-center justify-center ${className}`} style={{ width: size, height: size }}>
        {getModelIcon({ id: modelId, name })}
      </div>
    );
  }

  if (logoUrl && !isCustomOrGeneric && failedImage !== logoUrl && failedImage !== icon?.trim()) {
    return (
      <div
        className={`flex-shrink-0 flex items-center justify-center rounded-full overflow-hidden bg-[var(--theme-bg-tertiary)]/50 ${className}`}
        style={{ width: size, height: size }}
      >
        {darkUrl ? (
          <>
            <img
              src={logoUrl}
              alt={name}
              width={size * 0.75}
              height={size * 0.75}
              draggable={false}
              onError={() => setFailedImage(logoUrl)}
              className="object-contain dark:hidden"
              style={{ width: size * 0.75, height: size * 0.75 }}
            />
            <img
              src={darkUrl}
              alt={name}
              width={size * 0.75}
              height={size * 0.75}
              draggable={false}
              onError={() => setFailedImage(logoUrl)}
              className="object-contain hidden dark:block"
              style={{ width: size * 0.75, height: size * 0.75 }}
            />
          </>
        ) : (
          <img
            src={logoUrl}
            alt={name}
            width={size * 0.75}
            height={size * 0.75}
            draggable={false}
            onError={() => setFailedImage(logoUrl)}
            className="object-contain"
            style={{ width: size * 0.75, height: size * 0.75 }}
          />
        )}
      </div>
    );
  }

  const bgColor = generateColorFromChar(name);
  const initial = getFirstCharacter(name);
  const fontSize = Math.max(10, Math.round(size * 0.46));

  return (
    <div
      className={`flex-shrink-0 flex items-center justify-center rounded-full font-semibold text-white select-none shadow-xs ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: bgColor,
        fontSize: `${fontSize}px`,
      }}
      aria-hidden="true"
    >
      {initial}
    </div>
  );
};
