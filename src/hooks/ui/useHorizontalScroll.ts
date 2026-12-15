import { useCallback, useEffect, useRef, useState } from 'react';

export function useHorizontalScroll(visible: boolean) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const checkScroll = useCallback(() => {
    const row = scrollRef.current;
    if (!row) return;
    setCanScrollLeft(row.scrollLeft > 1);
    setCanScrollRight(row.scrollLeft < row.scrollWidth - row.clientWidth - 1);
  }, []);

  // Content can change without resizing the scroll area.
  useEffect(checkScroll);
  useEffect(() => {
    const row = scrollRef.current;
    if (!visible || !row) return;
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', checkScroll);
      return () => window.removeEventListener('resize', checkScroll);
    }
    const observer = new ResizeObserver(checkScroll);
    observer.observe(row);
    if (row.firstElementChild) observer.observe(row.firstElementChild);
    return () => observer.disconnect();
  }, [checkScroll, visible]);

  let fadeClass = '';
  if (canScrollLeft && canScrollRight) fadeClass = 'fade-mask-x-both';
  else if (canScrollLeft) fadeClass = 'fade-mask-x-l';
  else if (canScrollRight) fadeClass = 'fade-mask-x-r';
  return { scrollRef, checkScroll, canScrollLeft, canScrollRight, fadeClass };
}
