import { useEffect, useState } from 'react';
import { contentApi } from '../../services/apiClient';

/**
 * Environment-level T3 capability from the Content Service that saves/renders edits.
 *
 * After the access-unification policy change, this bit reflects the environment kill
 * switch for every authenticated user (not per-user allowlisting). Fail-closed when
 * missing/false. Never treat a local boolean as authorization.
 *
 * Identity Service's /auth/me feature flags do not describe this service's runtime.
 */
export function useCanonicalTypographyAuthorized(): {
  authorized: boolean;
  loading: boolean;
} {
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const capabilities = await contentApi.getEditorCapabilities();
        const bit = capabilities?.canonicalTypography === true;
        if (!cancelled) setAuthorized(bit);
      } catch {
        if (!cancelled) setAuthorized(false);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { authorized, loading };
}
