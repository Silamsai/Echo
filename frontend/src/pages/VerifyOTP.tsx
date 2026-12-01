import { useState, useRef, useEffect, type FormEvent } from 'react';
import type { User } from '../types/models';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { MailCheck } from 'lucide-react';
import axiosInstance from '../utils/axiosInstance';
import useAuthStore from '../store/authStore';
import { consumePostLoginRedirect } from '../utils/postLoginRedirect';
import AuthLayout, { CodeInput } from '../components/AuthLayout';
import { apiMessage } from '../utils/errors';

const EMPTY = ['', '', '', '', '', ''];

const VerifyOTP = () => {
  const [otp, setOtp] = useState(EMPTY);
  const [isLoading, setIsLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(60);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const location = useLocation();
  const navigate = useNavigate();
  const { loginWithToken } = useAuthStore();

  const email = location.state?.email;

  useEffect(() => {
    if (!email) navigate('/register');
    inputs.current[0]?.focus();
  }, [email, navigate]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  const handleVerify = async (e?: FormEvent) => {
    e?.preventDefault();
    const code = otp.join('');
    if (code.length !== 6) return toast.error('Enter the full 6-digit code.');
    setIsLoading(true);
    try {
      const { data } = await axiosInstance.post<{ token: string; user: User }>('/auth/verify-otp', { email, otp: code });
      loginWithToken(data.token, data.user);
      toast.success('Email verified. Welcome to Echo!');
      navigate(consumePostLoginRedirect());
    } catch (err) {
      toast.error(apiMessage(err, 'Invalid code.'));
      setOtp(EMPTY);
      inputs.current[0]?.focus();
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendTimer > 0) return;
    try {
      await axiosInstance.post('/auth/resend-otp', { email });
      toast.success('New code sent');
      setResendTimer(60);
    } catch (err) {
      toast.error(apiMessage(err, 'Failed to resend code.'));
    }
  };

  return (
    <AuthLayout
      icon={<MailCheck size={20} />}
      title="Check your email"
      subtitle={<>We sent a 6-digit code to <span className="font-medium text-pri">{email}</span></>}
      footer={<Link to="/register" className="link">Use a different email</Link>}
    >
      <form onSubmit={handleVerify}>
        <CodeInput value={otp} onChange={setOtp} inputsRef={inputs} idPrefix="otp" />

        <button
          id="verify-submit"
          type="submit"
          disabled={isLoading || otp.join('').length !== 6}
          className="btn btn-primary btn-block btn-lg mt-6"
        >
          {isLoading ? <><span className="spinner" /> Verifying…</> : 'Verify email'}
        </button>
      </form>

      <p className="text-center text-[13px] text-sec mt-5">
        Didn&apos;t get it?{' '}
        {resendTimer > 0 ? (
          <span className="text-mute tabular-nums">Resend in {resendTimer}s</span>
        ) : (
          <button type="button" onClick={handleResend} className="link">Resend code</button>
        )}
      </p>
    </AuthLayout>
  );
};

export default VerifyOTP;
