import React from 'react';

interface FileNameLabelProps {
  name: string;
  title?: string;
  className?: string;
}

/** Keep the filename ending visible when similar names share a long prefix. */
export const FileNameLabel: React.FC<FileNameLabelProps> = ({ name, title = name, className = '' }) => {
  const characters = Array.from(name);
  const extension = name.match(/\.[a-z0-9]{1,6}$/i)?.[0];
  const suffixLength = extension ? extension.length + 4 : 7;
  if (characters.length <= suffixLength) {
    return (
      <span className={`block truncate ${className}`} title={title}>
        {name}
      </span>
    );
  }

  const suffix = characters.slice(-suffixLength).join('');

  return (
    <span className={`flex min-w-0 items-baseline ${className}`} title={title}>
      <span className="sr-only">{name}</span>
      <span aria-hidden="true" className="min-w-0 truncate">
        {name.slice(0, -suffix.length)}
      </span>
      <span aria-hidden="true" className="flex max-w-[78%] shrink-0 justify-end overflow-hidden whitespace-nowrap">
        <bdi className="shrink-0">{suffix}</bdi>
      </span>
    </span>
  );
};
