import { useEffect, useState } from 'react';

// Defer the first import, then let the dialog manage its own exit animation.
export function useHasOpened(isOpen: boolean) {
  const [hasOpened, setHasOpened] = useState(isOpen);
  useEffect(() => {
    if (isOpen) setHasOpened(true);
  }, [isOpen]);
  return isOpen || hasOpened;
}
