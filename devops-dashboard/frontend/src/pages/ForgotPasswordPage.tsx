import React, { useState } from 'react';
import { Box, Loader2, MailCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ForgotPasswordPage({ onBackToLogin }: { onBackToLogin: () => void }) {
  const { forgotPassword, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } catch {
      // error already captured in context
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-screen w-full flex items-center justify-center bg-zinc-950 text-zinc-50">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center gap-2.5 justify-center font-bold text-lg text-zinc-100 tracking-tight">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-600/20">
            <Box className="w-4.5 h-4.5 text-white" />
          </div>
          <span>NexusOps</span>
        </div>

        <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-6 space-y-4">
          {sent ? (
            <div className="space-y-3 text-center py-2">
              <MailCheck className="w-8 h-8 text-emerald-400 mx-auto" />
              <h1 className="text-base font-semibold text-zinc-100">Check your email</h1>
              <p className="text-sm text-zinc-400">
                If an account exists for <span className="text-zinc-200">{email}</span>, a password reset link is on its way. It expires in 30 minutes.
              </p>
              <button
                onClick={onBackToLogin}
                className="text-sm text-indigo-400 hover:text-indigo-300 pt-2"
              >
                Back to sign in
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h1 className="text-base font-semibold text-zinc-100">Reset your password</h1>
                <p className="text-xs text-zinc-500 mt-1">Enter your email and we'll send you a reset link.</p>
              </div>

              {error && (
                <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); clearError(); }}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-sm text-zinc-200 outline-none focus:border-indigo-600 transition-colors"
                  placeholder="you@company.com"
                  autoComplete="email"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-lg py-2.5 text-sm font-medium transition-colors"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Send reset link
              </button>

              <p className="text-xs text-zinc-500 text-center pt-1">
                <button type="button" onClick={onBackToLogin} className="text-indigo-400 hover:text-indigo-300">
                  Back to sign in
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
