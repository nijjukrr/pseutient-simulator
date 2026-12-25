import React, { useState } from 'react';
import { ArrowRight, HeartPulse, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { AnatomyHero } from './AnatomyHero';
import { LandingView } from './LandingView';
import { signInWithDemoCredentials } from '../services/authService';
import type { User } from '../types/domain';

export const LoginView: React.FC<{ onSignedIn: (user: User) => void }> = ({ onSignedIn }) => {
  const [page, setPage] = useState<'home' | 'login'>(()=>/^#(respiratory|brain|heart|body)$/.test(window.location.hash)?'login':'home');
  const [email, setEmail] = useState('student@pseutient.demo');
  const [password, setPassword] = useState('Demo123!');
  const [error, setError] = useState<string | null>(null);
  const signIn = (address: string, secret: string) => {
    setError(null);
    const result = signInWithDemoCredentials(address, secret);
    if (result.ok) onSignedIn(result.user); else setError(result.error);
  };
  const submit = (event: React.FormEvent) => { event.preventDefault(); signIn(email, password); };
  if (page === 'home') return <LandingView onEnter={() => { setPage('login'); window.scrollTo(0, 0); }} />;
  return <div className="auth-site"><header className="auth-nav"><button className="auth-brand" onClick={() => setPage('home')}><span className="auth-brand-icon"><HeartPulse size={24} /></span>Pseutient<span className="auth-brand-dot">.</span></button><button className="auth-nav-signin" onClick={() => setPage('home')}>Back to home</button></header><main className="auth-login"><section className="auth-login-visual"><span className="auth-kicker">WELCOME TO PSEUTIENT</span><h1>Your next patient<br /><em>is ready.</em></h1><p>Continue practising consultations, exploring anatomy, and building clinical confidence.</p><AnatomyHero /></section><section className="auth-login-form-wrap"><div className="auth-login-card"><button className="auth-back" onClick={() => setPage('home')}>← Back to home</button><span className="auth-kicker">YOUR LEARNING SPACE</span><h2>Welcome back.</h2><p className="auth-login-subtitle">Sign in to enter the simulator.</p><form onSubmit={submit} noValidate><label htmlFor="login-email">Email address</label><div className="auth-input-wrap"><Mail size={18} /><input id="login-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></div><label htmlFor="login-password">Password</label><div className="auth-input-wrap"><LockKeyhole size={18} /><input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>{error && <p role="alert" className="auth-error">{error}</p>}<button type="submit" className="auth-login-submit">Sign in <ArrowRight size={18} /></button></form><div className="auth-demo-divider">or explore with a demo account</div><div className="auth-demo-buttons"><button onClick={() => signIn('student@pseutient.demo', 'Demo123!')}>Demo student</button><button onClick={() => signIn('faculty@pseutient.demo', 'Demo123!')}>Demo educator</button></div><p className="auth-login-note"><ShieldCheck size={16} /> Educational simulation only. Fictional cases and local demo accounts. Demo password: Demo123!</p></div></section></main></div>;
};
