import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { MihasLogo } from '../../components/MihasLogo.tsx';
import { useStore } from '../../context/StoreContext.tsx';
import type { EmployeeAccount } from '../../types/mihas.ts';

interface AdminAuthGateProps {
  onAuthenticated: (token: string, employee: EmployeeAccount) => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({ onAuthenticated }) => {
  const { navigate } = useStore();
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [useStaffEmailMode, setUseStaffEmailMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const initAdminEntry = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const accessKey = params.get('key')?.trim();

        if (accessKey) {
          window.history.replaceState({}, '', window.location.pathname);
          const keyRes = await fetch('/api/admin/key-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: accessKey }),
          });
          if (keyRes.ok) {
            const keyData = await keyRes.json();
            if (!cancelled && keyData.token && keyData.employee) {
              onAuthenticated(keyData.token, keyData.employee);
              return;
            }
          }
        }

        const sessionRes = await fetch('/api/admin/session');
        if (sessionRes.ok) {
          const sessionData = await sessionRes.json();
          if (!cancelled && sessionData.authenticated && sessionData.token && sessionData.employee) {
            onAuthenticated(sessionData.token, sessionData.employee);
            return;
          }
        }

        const statusRes = await fetch('/api/admin/auth-status');
        if (statusRes.ok) {
          const data = await statusRes.json();
          if (!cancelled) {
            setNeedsBootstrap(Boolean(data.needsBootstrap));
          }
        }
      } catch {
        if (!cancelled) {
          setError('Unable to reach MIHAS server.');
        }
      } finally {
        if (!cancelled) {
          setLoadingStatus(false);
        }
      }
    };

    void initAdminEntry();
    return () => {
      cancelled = true;
    };
  }, [onAuthenticated]);

  const handleQuickSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to activate admin access.');
        return;
      }
      onAuthenticated(data.token, data.employee);
    } catch {
      setError('Network error activating admin access.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(useStaffEmailMode ? { email, password } : { passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid passcode or staff credentials.');
        return;
      }
      onAuthenticated(data.token, data.employee);
    } catch {
      setError('Network error opening admin console.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FBF9F4] px-6 py-12">
      <div className="w-full max-w-md border border-[#113224]/15 bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between border-b border-[#113224]/12 pb-5">
          <MihasLogo variant="dark" size="sm" showTagline />
          <Lock className="h-5 w-5 text-[#9C7934]" />
        </div>

        {loadingStatus ? (
          <p className="py-10 text-center text-sm text-[#162B22]/70">
            MIHAS এডমিন প্যানেল লোড হচ্ছে...
          </p>
        ) : needsBootstrap ? (
          <form onSubmit={handleQuickSetup} className="mt-6 space-y-4">
            <div className="border border-[#C5A059]/40 bg-[#FBF9F4] p-4 text-xs leading-relaxed text-[#113224]">
              <p className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#9C7934]" />
                প্রথমবার দ্রুত অ্যাক্সেস চালু করুন (রেজিস্ট্রেশন লাগবে না)
              </p>
              <p className="mt-1 text-[#162B22]/80">
                শুধুমাত্র আপনার নিজের নিরাপত্তার জন্য ১টি পাসকোড (কমপক্ষে ৮ অক্ষর) দিন। এরপর এই
                ব্রাউজারে সেশন সেভ থাকবে—লিংকে ঢুকেই সরাসরি কাজ করতে পারবেন।
              </p>
            </div>

            {error && (
              <div className="border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
                {error}
              </div>
            )}

            <input
              type="password"
              required
              minLength={8}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Admin Passcode দিন (কমপক্ষে ৮ অক্ষর)"
              className="w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#113224] py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#FBF9F4] hover:bg-[#0B2319]"
            >
              {submitting ? 'Entering Console...' : 'Enter Admin Panel'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleUnlock} className="mt-6 space-y-4">
            <h1 className="font-display text-2xl font-semibold text-[#113224]">
              MIHAS Admin Console
            </h1>
            <p className="text-xs text-[#162B22]/75">
              একবার পাসকোড দিলে ব্রাউজারে সেভ থাকবে—পরবর্তীতে লিংকে ঢুকেই সরাসরি কাজ করা যাবে।
            </p>

            {error && (
              <div className="border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
                {error}
              </div>
            )}

            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setUseStaffEmailMode(false)}
                className={`flex-1 py-1.5 border font-semibold ${
                  !useStaffEmailMode ? 'bg-[#113224] text-white border-[#113224]' : 'border-[#113224]/20'
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="h-3 w-3" /> Quick Passcode
                </span>
              </button>
              <button
                type="button"
                onClick={() => setUseStaffEmailMode(true)}
                className={`flex-1 py-1.5 border font-semibold ${
                  useStaffEmailMode ? 'bg-[#113224] text-white border-[#113224]' : 'border-[#113224]/20'
                }`}
              >
                Staff Email
              </button>
            </div>

            {!useStaffEmailMode ? (
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Admin Passcode"
                className="w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
              />
            ) : (
              <>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Staff Email"
                  className="w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
                />
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#113224] py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#FBF9F4] hover:bg-[#0B2319]"
            >
              {submitting ? 'Opening Console...' : 'Open Admin Panel'}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#113224]/75 hover:text-[#113224]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Return to Customer Storefront</span>
        </button>
      </div>
    </div>
  );
};
