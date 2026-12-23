import React, { useState } from 'react';
import { ShieldAlert, Stethoscope, UserCheck, Lock, Mail } from 'lucide-react';
import { signInWithDemoCredentials } from '../services/authService';
import type { User } from '../types/domain';

interface LoginViewProps {
  onSignedIn: (user: User) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onSignedIn }) => {
  const [email, setEmail] = useState('student@pseutient.demo');
  const [password, setPassword] = useState('Demo123!');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    const result = signInWithDemoCredentials(email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSignedIn(result.user);
  };

  const quickLogin = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
    const result = signInWithDemoCredentials(demoEmail, demoPassword);
    if (result.ok) {
      onSignedIn(result.user);
    } else {
      setError(result.error);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex items-center justify-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shadow-sm">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Pseutient Simulator</h1>
            <p className="text-xs font-medium text-[#0891B2]">Clinical Consultation &amp; Education</p>
          </div>
        </div>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-7 px-6 shadow-sm border border-slate-200 rounded-xl sm:px-8">
          <div className="mb-5 rounded-lg bg-[#EFF6FF] border border-blue-200 p-3.5 text-xs text-slate-700 flex gap-2.5">
            <ShieldAlert className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#0F172A]">Educational Simulation — Demo Mode</p>
              <p className="mt-0.5 text-slate-600">
                Fictional clinical cases for medical education only. Not a diagnostic or patient-care system. Local demo authentication is active.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1">
                Email address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8]"
                  placeholder="student@pseutient.demo"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8]"
                  placeholder="Demo123!"
                  required
                />
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
            >
              Sign in
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Demo Accounts (Password: Demo123!)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => quickLogin('student@pseutient.demo', 'Demo123!')}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-[#EFF6FF] hover:border-blue-300 transition-colors cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Demo Student
              </button>
              <button
                type="button"
                onClick={() => quickLogin('faculty@pseutient.demo', 'Demo123!')}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-[#EFF6FF] hover:border-blue-300 transition-colors cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#0891B2]" />
                Demo Faculty
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
