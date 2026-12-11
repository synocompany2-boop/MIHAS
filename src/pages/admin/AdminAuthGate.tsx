import React, { useEffect, useState } from 'react';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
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
  const [envPasscodeConfigured, setEnvPasscodeConfigured] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [usePasscodeMode, setUsePasscodeMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/admin/auth-status')
      .then((r) => r.json())
      .then((data) => {
        setNeedsBootstrap(Boolean(data.needsBootstrap));
        setEnvPasscodeConfigured(Boolean(data.envPasscodeConfigured));
      })
      .catch(() => setError('Unable to reach MIHAS authentication server.'))
      .finally(() => setLoadingStatus(false));
  }, []);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to initialize Super Admin.');
        return;
      }
      onAuthenticated(data.token, data.employee);
    } catch {
      setError('Network error initializing Super Admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(usePasscodeMode ? { passcode } : { email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid credentials.');
        return;
      }
      onAuthenticated(data.token, data.employee);
    } catch {
      setError('Network error signing in.');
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
          <p className="py-10 text-center text-sm text-[#162B22]/70">Verifying staff access...</p>
        ) : needsBootstrap ? (
          <form onSubmit={handleBootstrap} className="mt-6 space-y-4">
            <div className="border border-[#C5A059]/40 bg-[#FBF9F4] p-4 text-xs leading-relaxed text-[#113224]">
              <p className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#9C7934]" />
                First-Run Super Admin Setup
              </p>
              <p className="mt-1 text-[#162B22]/75">
                Claim the primary MIHAS Super Admin account. Once created, this setup locks
                automatically.
              </p>
            </div>

            {error && (
              <div className="border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
                {error}
              </div>
            )}

            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name (e.g. Dihan Zunnurain)"
              className="w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Admin Email Address"
              className="w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Mobile Number (+880...)"
              className="w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Choose Password (min 8 characters)"
              className="w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#113224] py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#FBF9F4] hover:bg-[#0B2319]"
            >
              {submitting ? 'Initializing...' : 'Claim Super Admin & Enter'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <h1 className="font-display text-2xl font-semibold text-[#113224]">
              MIHAS Staff Console
            </h1>
            <p className="text-xs text-[#162B22]/70">
              Sign in with your assigned MIHAS employee credentials.
            </p>

            {error && (
              <div className="border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
                {error}
              </div>
            )}

            {envPasscodeConfigured && (
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setUsePasscodeMode(false)}
                  className={`flex-1 py-1.5 border ${
                    !usePasscodeMode ? 'bg-[#113224] text-white border-[#113224]' : 'border-[#113224]/20'
                  }`}
                >
                  Staff Account
                </button>
                <button
                  type="button"
                  onClick={() => setUsePasscodeMode(true)}
                  className={`flex-1 py-1.5 border ${
                    usePasscodeMode ? 'bg-[#113224] text-white border-[#113224]' : 'border-[#113224]/20'
                  }`}
                >
                  Env Passcode
                </button>
              </div>
            )}

            {usePasscodeMode ? (
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter ADMIN_PASSCODE"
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
              {submitting ? 'Signing In...' : 'Sign In to Dashboard'}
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
