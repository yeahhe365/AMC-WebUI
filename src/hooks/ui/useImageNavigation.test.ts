import { act, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderHook } from '@/test/render/renderer';
import type { UploadedFile } from '@/types';
import { useImageNavigation } from './useImageNavigation';

describe('useImageNavigation', () => {
  const files: UploadedFile[] = ['first', 'second', 'third'].map((id) => ({
    id,
    name: `${id}.png`,
    type: 'image/png',
    size: 1,
    dataUrl: 'data:image/png;base64,shared-image',
  }));

  it('navigates distinct attachments that share the same image data', () => {
    const { result } = renderHook(() => {
      const [file, setFile] = useState<UploadedFile | null>(files[0]);
      return { file, ...useImageNavigation(files, file, setFile) };
    });

    act(() => result.current.handleNext());
    expect(result.current.file).toBe(files[1]);
    expect(result.current.currentIndex).toBe(1);

    act(() => result.current.handleNext());
    expect(result.current.file).toBe(files[2]);
    expect(result.current.currentIndex).toBe(2);
    expect(result.current.hasNext).toBe(false);

    act(() => result.current.handlePrev());
    expect(result.current.file).toBe(files[1]);
    expect(result.current.currentIndex).toBe(1);
  });

  it('matches inline images by URL when their generated identifier differs', () => {
    const { result } = renderHook(() => useImageNavigation(files, { ...files[0], id: 'inline-click' }, () => {}));

    expect(result.current.currentIndex).toBe(0);
    expect(result.current.hasNext).toBe(true);
  });
});
