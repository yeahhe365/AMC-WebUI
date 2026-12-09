export const getFavicon = (url: string, title?: string) => {
  try {
    if (title?.includes('.') && !title.trim().includes(' ')) {
      return `https://www.google.com/s2/favicons?domain=${title.trim()}&sz=64`;
    }
    const domain = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
  } catch {
    return null;
  }
};
