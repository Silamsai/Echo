import { useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import toast from 'react-hot-toast';
import axiosInstance from '../utils/axiosInstance';
import { consumePostLoginRedirect } from '../utils/postLoginRedirect';
import type { User } from '../types/models';
import { EchoMark } from '../components/Logo';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const fetchMeWithRetry = async (attempts = 4) => {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const { data } = await axiosInstance.get<User>('/auth/me');
      return data;
    } catch (err) {
      lastError = err;
      // Retry transient Worker/DB failures after Google redirect
      if (i < attempts - 1) {
        await sleep(400 * (i + 1));
      }
    }
  }
  throw lastError;
};

const GoogleSuccess = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginWithToken } = useAuthStore();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const token = searchParams.get('token');
    if (!token) {
      toast.error('Google login failed.');
      navigate('/login');
      return;
    }

    localStorage.setItem('echo_token', token);

    fetchMeWithRetry()
      .then((data) => {
        loginWithToken(token, data);
        toast.success(`Welcome, ${data.username}!`);
        navigate(consumePostLoginRedirect());
      })
      .catch((err) => {
        localStorage.removeItem('echo_token');
        console.error('Google login verification failed:', err);
        toast.error('Google login failed. Please try again.');
        navigate('/login');
      });
  }, [searchParams, navigate, loginWithToken]);

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-5 bg-app">
      <EchoMark size={44} />
      <div className="flex items-center gap-2.5 text-sm text-sec">
        <span className="spinner" />
        Signing you in with Google…
      </div>
    </div>
  );
};

export default GoogleSuccess;
