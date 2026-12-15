import React from 'react';
import { MarkdownRendererCore, type MarkdownRendererProps } from './MarkdownRendererCore';
import { baseRemarkPlugins, getBaseRehypePlugins } from '@/utils/markdown';

const markdownPlugins = getBaseRehypePlugins(false);
const htmlPlugins = getBaseRehypePlugins(true);

export const StandardMarkdownRenderer: React.FC<MarkdownRendererProps> = React.memo((props) => {
  // Both paths sanitize the tree. Only raw HTML needs a second parse through rehype-raw.
  const rehypePlugins = props.allowHtml && props.content.includes('<') ? htmlPlugins : markdownPlugins;

  return <MarkdownRendererCore {...props} remarkPlugins={baseRemarkPlugins} rehypePlugins={rehypePlugins} />;
});
