import { useEffect, useState } from 'react';
import { isCanonicalFaceLoaded, loadCanonicalFace } from './canonicalLayout';

/** Prevent saved text rendering in a system fallback during its first load. */
export function useCanonicalFacesReady(faceIds: string[]): boolean {
  const key = [...new Set(faceIds)].sort().join(',');
  const [, refresh] = useState(0);
  useEffect(() => {
    let mounted = true;
    void Promise.all(key ? key.split(',').map(id => loadCanonicalFace(id)) : [])
      .then(() => { if (mounted) refresh(value => value + 1); })
      .catch(() => { /* The picker exposes retry; never declare a fallback loaded. */ });
    return () => { mounted = false; };
  }, [key]);
  return !key || key.split(',').every(isCanonicalFaceLoaded);
}
