import { useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../store/authStore';
import { getGoogleAuthUrl } from '../utils/runtimeConfig';
import { consumePostLoginRedirect } from '../utils/postLoginRedirect';
import AuthLayout, { GoogleButton, Divider } from '../components/AuthLayout';

const GOOGLE_URL = getGoogleAuthUrl();

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const { login, isLoading } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const error = searchParams.get('error');
    if (!error) return;
    if (error === 'google_failed' || error === 'google_auth_failed') {
      toast.error('Google login failed. Please try again.');
    }
    const next = new URLSearchParams(searchParams);
    next.delete('error');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email || !password) return toast.error('Please fill all fields.');
    const result = await login(email, password);
    if (result.success) {
      toast.success('Welcome back');
      navigate(consumePostLoginRedirect(result.user?.isAdmin ? '/admin' : '/'));
    } else {
      toast.error(result.message);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue to Echo."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/register" className="link">Create one</Link>
        </>
      }
    >
      <GoogleButton href={GOOGLE_URL} />
      <Divider label="or continue with email" />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="login-email">Email or username</label>
          <input
            id="login-email"
            type="text"
            className="input h-10"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            autoFocus
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="label !mb-0" htmlFor="login-password">Password</label>
            <Link to="/forgot-password" className="text-[12.5px] link">Forgot password?</Link>
          </div>
          <div className="input-group h-10">
            <input
              id="login-password"
              type={showPw ? 'text' : 'password'}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
            <button type="button" onClick={() => setShowPw((p) => !p)} aria-label={showPw ? 'Hide password' : 'Show password'}>
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button id="login-submit" type="submit" disabled={isLoading} className="btn btn-primary btn-block btn-lg !mt-6">
          {isLoading ? <><span className="spinner" /> Signing in…</> : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  );
};

export default Login;
