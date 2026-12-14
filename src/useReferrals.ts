import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { ensureReferralCode, watchReferrals, type ReferralClaim } from './referrals';

export function useReferrals(user: User | null, ready: boolean) {
  const [code, setCode] = useState<string | null>(null);
  const [claims, setClaims] = useState<Record<string, ReferralClaim>>({});
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!user || !ready) return;
    let alive = true;
    setError(false);
    const fail = () => { if (alive) setError(true); };
    void ensureReferralCode(user.uid).then(value => { if (alive) setCode(value); }).catch(fail);
    const stop = watchReferrals(user.uid, value => { if (alive) setClaims(value); }, fail);
    return () => { alive = false; stop(); };
  }, [user, ready, retry]);
  return { code, claims, error, retry: () => setRetry(n => n + 1) };
}
