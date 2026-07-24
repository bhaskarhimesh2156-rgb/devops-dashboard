import React, { useState } from 'react';
import { Box, Loader2, Check, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const RULES: { label: string; test: (v: string) => boolean }[] = [
  { label: 'At least 10 characters', test: (v) => v.length >= 10 },
  { label: 'One uppercase letter', test: (v) => /[A-Z]/.test(v) },
  { label: 'One lowercase letter', test: (v) => /[a-z]/.test(v) },
  { label: 'One digit', test: (v) => /\d/.test(v) },
  { label: 'One special character', test: (v) => /[^\w\s]/.test(v) },
];

export default function SignupPage({ onSwitchToLogin }: { onSwitchToLogin: () => void }) {
  const { signup, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const allRulesPass = RULES.every((r) => r.test(password));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allRulesPass) return;
    setSubmitting(true);
    try {
      await signup(email, password, fullName);
    } catch {
      // error already captured in context
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-screen w-full flex items-center justify-center bg-zinc-950 text-zinc-50 py-8">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center gap-2.5 justify-center font-bold text-lg text-zinc-100 tracking-tight">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-600/20">
            <Box className="w-4.5 h-4.5 text-white" />
          </div>
          <span>NexusOps</span>
        </div>

        <form onSubmit={handleSubmit} className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-6 space-y-4">
          <h1 className="text-base font-semibold text-zinc-100">Create your account</h1>

          {error && (
            <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs text-zinc-400">Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-sm text-zinc-200 outline-none focus:border-indigo-600 transition-colors"
              placeholder="Ada Lovelace"
              autoComplete="name"
            />
          </div>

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

          <div className="space-y-1.5">
            <label className="text-xs text-zinc-400">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => { setPassword(e.target.value); clearError(); }}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-sm text-zinc-200 outline-none focus:border-indigo-600 transition-colors"
              placeholder="••••••••••"
              autoComplete="new-password"
            />
            {password.length > 0 && (
              <ul className="space-y-1 pt-1">
                {RULES.map((r) => {
                  const pass = r.test(password);
                  return (
                    <li key={r.label} className={`text-[11px] flex items-center gap-1.5 ${pass ? 'text-emerald-400' : 'text-zinc-500'}`}>
                      {pass ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                      {r.label}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || !allRulesPass}
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-lg py-2.5 text-sm font-medium transition-colors"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Create account
          </button>

          <p className="text-xs text-zinc-500 text-center pt-1">
            Already have an account?{' '}
            <button type="button" onClick={onSwitchToLogin} className="text-indigo-400 hover:text-indigo-300">
              Sign in
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
