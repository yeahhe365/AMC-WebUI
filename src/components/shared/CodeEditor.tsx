import React, { useEffect, useState } from 'react';
import CodeMirror, { type Extension } from '@uiw/react-codemirror';
import { oneDark } from '@codemirror/theme-one-dark';
import { logService } from '@/services/logService';
import { useSettingsStore } from '@/stores/settingsStore';

export const getLanguageExtension = async (language: string): Promise<Extension | null> => {
  const lang = (language || '')
    .toLowerCase()
    .trim()
    .replace(/^language-/, '')
    .replace(/^\./, '');
  if (['javascript', 'js', 'jsx', 'ts', 'typescript', 'tsx', 'mjs', 'cjs', 'node'].includes(lang)) {
    const { javascript } = await import('@codemirror/lang-javascript');
    return javascript({ jsx: true, typescript: true });
  }
  if (['python', 'py', 'py3'].includes(lang)) {
    const { python } = await import('@codemirror/lang-python');
    return python();
  }
  if (['json', 'jsonc'].includes(lang)) {
    const { json } = await import('@codemirror/lang-json');
    return json();
  }
  if (['html', 'htm'].includes(lang)) {
    const { html } = await import('@codemirror/lang-html');
    return html();
  }
  if (['css', 'scss', 'less'].includes(lang)) {
    const { css } = await import('@codemirror/lang-css');
    return css();
  }
  if (['markdown', 'md'].includes(lang)) {
    const { markdown } = await import('@codemirror/lang-markdown');
    return markdown();
  }
  if (['xml', 'svg'].includes(lang)) {
    const { xml } = await import('@codemirror/lang-xml');
    return xml();
  }
  if (['sql', 'mysql', 'pgsql', 'postgres', 'postgresql', 'sqlite'].includes(lang)) {
    const { sql } = await import('@codemirror/lang-sql');
    return sql();
  }
  if (['cpp', 'c', 'c++', 'cc', 'cxx', 'h', 'hpp'].includes(lang)) {
    const { cpp } = await import('@codemirror/lang-cpp');
    return cpp();
  }
  if (['rust', 'rs'].includes(lang)) {
    const { rust } = await import('@codemirror/lang-rust');
    return rust();
  }
  if (['java'].includes(lang)) {
    const { java } = await import('@codemirror/lang-java');
    return java();
  }
  if (['php'].includes(lang)) {
    const { php } = await import('@codemirror/lang-php');
    return php();
  }
  if (['yaml', 'yml'].includes(lang)) {
    const { yaml } = await import('@codemirror/lang-yaml');
    return yaml();
  }
  if (['go', 'golang'].includes(lang)) {
    const { go } = await import('@codemirror/lang-go');
    return go();
  }
  return null;
};

const plainTextExtensions: Extension[] = [];
const basicSetup = {
  lineNumbers: true,
  highlightActiveLineGutter: true,
  foldGutter: true,
  bracketMatching: true,
  closeBrackets: true,
  autocompletion: true,
  history: true,
};

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: string;
  className?: string;
  readOnly?: boolean;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  onChange,
  language,
  className = '',
  readOnly = false,
}) => {
  const isDark = useSettingsStore((state) => state.currentTheme.isDark);

  const [loaded, setLoaded] = useState<{ language: string; extensions: Extension[] } | null>(null);
  const extensions = loaded?.language === language ? loaded.extensions : plainTextExtensions;

  useEffect(() => {
    let cancelled = false;
    void getLanguageExtension(language)
      .then((extension) => {
        if (!cancelled && extension) setLoaded({ language, extensions: [extension] });
      })
      .catch((error) => {
        if (!cancelled) logService.warn('Failed to load editor language support', { language, error });
      });
    return () => {
      cancelled = true;
    };
  }, [language]);

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[var(--theme-bg-code-block)] ${className}`}>
      <CodeMirror
        value={value}
        height="100%"
        theme={isDark ? oneDark : 'light'}
        extensions={extensions}
        editable={!readOnly}
        readOnly={readOnly}
        onChange={onChange}
        basicSetup={basicSetup}
        className="w-full h-full text-sm font-mono"
      />
    </div>
  );
};
