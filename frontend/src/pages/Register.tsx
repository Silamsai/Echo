import { useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from '../types/models';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../utils/axiosInstance';
import useAuthStore from '../store/authStore';
import { getGoogleAuthUrl } from '../utils/runtimeConfig';
import { consumePostLoginRedirect } from '../utils/postLoginRedirect';
import AuthLayout, { GoogleButton, Divider } from '../components/AuthLayout';
import { apiMessage } from '../utils/errors';

const GOOGLE_URL = getGoogleAuthUrl();

const Register = () => {
  const [form, setForm] = useState({ username: '', email: '', password: '', confirmPassword: '' });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { loginWithToken } = useAuthStore();

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.username || !form.email || !form.password || !form.confirmPassword)
      return toast.error('All fields are required.');
    if (form.username.length < 3)
      return toast.error('Username must be at least 3 characters.');
    if (form.password.length < 6)
      return toast.error('Password must be at least 6 characters.');
    if (form.password !== form.confirmPassword)
      return toast.error('Passwords do not match.');
    setLoading(true);
    try {
      const { data } = await axiosInstance.post<{ token?: string; user: User }>('/auth/register', {
        username: form.username,
        email: form.email,
        password: form.password,
      });
      if (data.token) {
        loginWithToken(data.token, data.user);
        toast.success('Welcome to Echo');
        navigate(consumePostLoginRedirect());
      } else {
        toast.success('We sent a code to your email');
        navigate('/verify-otp', { state: { email: form.email } });
      }
    } catch (err) {
      toast.error(apiMessage(err, 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  };

  const pwType = showPw ? 'text' : 'password';
  const passwordsMismatch = form.confirmPassword && form.password !== form.confirmPassword;

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Chat, call and share with the people you work with."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="link">Sign in</Link>
        </>
      }
    >
      <GoogleButton href={GOOGLE_URL} />
      <Divider label="or sign up with email" />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="reg-username">Username</label>
          <input
            id="reg-username"
            name="username"
            type="text"
            className="input h-10"
            placeholder="yourname"
            value={form.username}
            onChange={handleChange}
            autoComplete="username"
            autoFocus
          />
        </div>

        <div>
          <label className="label" htmlFor="reg-email">Email</label>
          <input
            id="reg-email"
            name="email"
            type="email"
            className="input h-10"
            placeholder="name@example.com"
            value={form.email}
            onChange={handleChange}
            autoComplete="email"
          />
        </div>

        <div>
          <label className="label" htmlFor="reg-password">Password</label>
          <div className="input-group h-10">
            <input
              id="reg-password"
              name="password"
              type={pwType}
              placeholder="At least 6 characters"
              value={form.password}
              onChange={handleChange}
              autoComplete="new-password"
            />
            <button type="button" onClick={() => setShowPw((p) => !p)} aria-label={showPw ? 'Hide passwords' : 'Show passwords'}>
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="reg-confirm-password">Confirm password</label>
          <input
            id="reg-confirm-password"
            name="confirmPassword"
            type={pwType}
            className="input h-10"
            placeholder="Repeat your password"
            value={form.confirmPassword}
            onChange={handleChange}
            autoComplete="new-password"
            style={passwordsMismatch ? { borderColor: 'var(--danger)' } : undefined}
          />
          {passwordsMismatch && <p className="hint" style={{ color: 'var(--danger-text)' }}>Passwords don&apos;t match</p>}
        </div>

        <button id="reg-submit" type="submit" disabled={loading} className="btn btn-primary btn-block btn-lg !mt-6">
          {loading ? <><span className="spinner" /> Creating account…</> : 'Create account'}
        </button>

        <p className="text-[12px] text-mute text-center leading-relaxed">
          By continuing you agree to our{' '}
          <Link to="/terms" className="underline hover:text-[var(--text-primary)]">Terms</Link> and{' '}
          <Link to="/privacy" className="underline hover:text-[var(--text-primary)]">Privacy Policy</Link>.
        </p>
      </form>
    </AuthLayout>
  );
};

export default Register;
