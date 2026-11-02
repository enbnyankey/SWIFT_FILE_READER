'use client';

import { useEffect, useRef, useState } from 'react';

// True until the first load cycle finishes (loading goes true, then false).
// Lets a page show its skeleton on first visit even if its loading flag starts as false.
export function useInitialLoad(loading) {
  const [done, setDone] = useState(false);
  const sawLoading = useRef(false);

  useEffect(() => {
    if (loading) {
      sawLoading.current = true;
    } else if (sawLoading.current) {
      setDone(true);
    }
  }, [loading]);

  // Safety net: never keep a skeleton up forever if a load never starts.
  useEffect(() => {
    const id = window.setTimeout(() => setDone(true), 15000);
    return () => window.clearTimeout(id);
  }, []);

  return !done;
}
