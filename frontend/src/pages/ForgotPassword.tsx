import { useState, useRef, useEffect, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, EyeOff, ArrowLeft, KeyRound } from 'lucide-react';
import axiosInstance from '../utils/axiosInstance';
import AuthLayout, { CodeInput } from '../components/AuthLayout';
import { apiMessage } from '../utils/errors';

const ForgotPassword = () => {
  const [step, setStep] = useState(1); // 1: enter email, 2: enter code & new password
  const [email, setEmail] = useState('');
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const codeInputs = useRef<(HTMLInputElement | null)[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (step === 2) codeInputs.current[0]?.focus();
  }, [step]);

  const handleSendCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!email) return toast.error('Please enter your email address.');

    setIsLoading(true);
    try {
      await axiosInstance.post('/auth/forgot-password', { email });
      toast.success('Reset code sent. Check your inbox.');
      setStep(2);
    } catch (err) {
      toast.error(apiMessage(err, 'Failed to send reset code.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    const verificationCode = code.join('');

    if (verificationCode.length !== 6) return toast.error('Please enter the 6-digit code sent to your email.');
    if (!password) return toast.error('Please enter your new password.');
    if (password.length < 6) return toast.error('Password must be at least 6 characters long.');
    if (password !== confirmPassword) return toast.error('Passwords do not match.');

    setIsLoading(true);
    try {
      await axiosInstance.post('/auth/reset-password', { email, code: verificationCode, password });
      toast.success('Password reset. Please sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(apiMessage(err, 'Failed to reset password.'));
    } finally {
      setIsLoading(false);
    }
  };

  const backToLogin = (
    <Link to="/login" className="inline-flex items-center gap-1.5 link">
      <ArrowLeft size={14} /> Back to sign in
    </Link>
  );

  if (step === 1) {
    return (
      <AuthLayout
        icon={<KeyRound size={20} />}
        title="Reset your password"
        subtitle="Enter your email and we'll send you a 6-digit code."
        footer={backToLogin}
      >
        <form onSubmit={handleSendCode} className="space-y-5">
          <div>
            <label className="label" htmlFor="fp-email">Email</label>
            <input
              id="fp-email"
              type="email"
              className="input h-10"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoFocus
              required
            />
          </div>
          <button type="submit" disabled={isLoading} className="btn btn-primary btn-block btn-lg">
            {isLoading ? <><span className="spinner" /> Sending…</> : 'Send reset code'}
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={<KeyRound size={20} />}
      title="Choose a new password"
      subtitle={<>Enter the code sent to <span className="font-medium text-pri">{email}</span></>}
      footer={
        <button type="button" onClick={() => setStep(1)} className="link">
          Resend code or change email
        </button>
      }
    >
      <form onSubmit={handleResetPassword} className="space-y-5">
        <div>
          <span className="label text-center">Verification code</span>
          <CodeInput value={code} onChange={setCode} inputsRef={codeInputs} idPrefix="reset-code" />
        </div>

        <div>
          <label className="label" htmlFor="fp-password">New password</label>
          <div className="input-group h-10">
            <input
              id="fp-password"
              type={showPw ? 'text' : 'password'}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            <button type="button" onClick={() => setShowPw((p) => !p)} aria-label={showPw ? 'Hide passwords' : 'Show passwords'}>
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="fp-confirm">Confirm new password</label>
          <input
            id="fp-confirm"
            type={showPw ? 'text' : 'password'}
            className="input h-10"
            placeholder="Repeat your new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </div>

        <button type="submit" disabled={isLoading} className="btn btn-primary btn-block btn-lg">
          {isLoading ? <><span className="spinner" /> Resetting…</> : 'Reset password'}
        </button>
      </form>
    </AuthLayout>
  );
};

export default ForgotPassword;
