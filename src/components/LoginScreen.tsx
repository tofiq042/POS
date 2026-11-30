import React, { useState } from 'react';
import { Coffee, ShieldAlert, Lock } from 'lucide-react';
import { signInWithGoogle, logout, ALLOWED_ADMIN_EMAIL } from '../lib/firebase';

interface LoginScreenProps {
  accessError?: string | null;
  onLoginSuccess?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ accessError: initialAccessError }) => {
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(initialAccessError || null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithGoogle();
      const user = result.user;
      const userEmail = user.email?.toLowerCase() || '';

      if (userEmail !== ALLOWED_ADMIN_EMAIL.toLowerCase()) {
        await logout();
        setError(
          `Access Denied: Account (${user.email || 'No email'}) is not authorized. Access is strictly restricted to ${ALLOWED_ADMIN_EMAIL}.`
        );
      }
    } catch (err: any) {
      console.error('Google Sign-In Error:', err);
      const errCode = err?.code || '';
      if (errCode === 'auth/network-request-failed') {
        setError(
          'Network or iframe restriction error (auth/network-request-failed). Google authentication popups can be blocked inside embedded preview frames. Click "Open App in New Tab" below to sign in cleanly.'
        );
      } else if (errCode === 'auth/popup-blocked') {
        setError(
          'Google Sign-In pop-up was blocked by your browser settings. Please allow pop-ups for this site or open in a new tab.'
        );
      } else if (errCode === 'auth/popup-closed-by-user') {
        setError(null);
      } else {
        setError(err?.message || 'Failed to sign in with Google. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 font-sans selection:bg-rose-500 selection:text-white">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6 text-center relative overflow-hidden">
        {/* Subtle Decorative Ambient Glow */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-rose-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Brand Header */}
        <div className="relative flex flex-col items-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-rose-600 text-white flex items-center justify-center font-black shadow-lg shadow-rose-900/40 border border-rose-500/30">
            <Coffee className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight">Batchelors Cafe</h1>
            <p className="text-xs font-semibold text-rose-400 mt-0.5 tracking-wider uppercase font-mono">
              POS & Daily Ledger System
            </p>
          </div>
        </div>

        {/* Security / Info Callout */}
        <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800 text-slate-400 text-xs space-y-1.5 text-left">
          <div className="flex items-center gap-2 font-bold text-slate-200">
            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Authorized Access Only</span>
          </div>
          <p className="leading-relaxed text-slate-400">
            Please sign in with your authorized Google account to manage cafe billing, daily sales, and kitchen tickets.
          </p>
        </div>

        {/* Access Denied / Error Banner */}
        {error && (
          <div className="bg-rose-950/90 border border-rose-800 text-rose-200 p-4 rounded-2xl text-xs font-medium space-y-3 text-left animate-fadeIn shadow-lg">
            <div className="flex items-center gap-2 font-bold text-rose-300">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Authentication Notice</span>
            </div>
            <p className="leading-relaxed text-rose-200/90 break-words">{error}</p>
            
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-rose-900/80 hover:bg-rose-800 text-white text-xs font-bold transition-all border border-rose-700/60"
            >
              <span>Open App in New Tab to Sign In</span>
            </a>
          </div>
        )}

        {/* Single "Sign in with Google" Action */}
        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full py-3.5 px-5 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-sm transition-all duration-200 flex items-center justify-center gap-3 shadow-lg hover:shadow-xl cursor-pointer disabled:opacity-50 active:scale-[0.99]"
          >
            {loading ? (
              <span className="flex items-center gap-2 text-slate-700">
                <span className="w-4 h-4 border-2 border-slate-400 border-t-slate-900 rounded-full animate-spin" />
                <span>Signing in...</span>
              </span>
            ) : (
              <>
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Sign in with Google</span>
              </>
            )}
          </button>

          <p className="text-[11px] text-slate-500 font-medium">
            Restricted access • Authorized owner only ({ALLOWED_ADMIN_EMAIL})
          </p>
        </div>
      </div>
    </div>
  );
};
