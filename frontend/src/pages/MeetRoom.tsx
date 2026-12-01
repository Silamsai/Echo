import { useEffect, useState, type ReactNode } from 'react';
import type { LocalUserChoices } from '@livekit/components-react';
import type { Meeting } from '../types/models';

interface MeetConnection {
  token: string;
  url: string;
  isHost: boolean;
}

type RoomStatus = 'loading' | 'invalid' | 'notfound' | 'error' | 'ended' | 'left' | 'prejoin' | 'incall';
import { useNavigate, useParams } from 'react-router-dom';
import {
  LiveKitRoom,
  VideoConference,
  PreJoin,
  useRoomContext,
  useParticipants,
} from '@livekit/components-react';
import '@livekit/components-styles';
import { ArrowLeft, Copy, Check, Users, PhoneOff, VideoOff, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../utils/axiosInstance';
import useAuthStore from '../store/authStore';
import { meetingUrl, MEETING_CODE_PATTERN } from '../utils/meet';
import { EchoMark } from '../components/Logo';
import { apiMessage, apiStatus } from '../utils/errors';

/* Brand LiveKit's prebuilt UI with Echo's tokens */
const lkTheme = `
  .echo-meet[data-lk-theme] {
    --lk-bg: var(--bg-app);
    --lk-bg2: var(--bg-surface);
    --lk-bg3: var(--bg-panel);
    --lk-bg4: var(--bg-elevated);
    --lk-bg5: var(--border-strong);
    --lk-fg: var(--text-primary);
    --lk-fg2: var(--text-secondary);
    --lk-border-color: var(--border-primary);
    --lk-accent-fg: #fff;
    --lk-accent-bg: #7c6dfa;
    --lk-accent2: #8d80fb;
    --lk-accent3: #6a5ae8;
    --lk-accent4: #5a4bd6;
    --lk-danger: #ef4444;
    --lk-border-radius: 10px;
    --lk-font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    --lk-control-bg: var(--bg-panel);
    --lk-control-hover-bg: var(--bg-elevated);
    background: var(--bg-app);
    color: var(--text-primary);
  }
  .echo-meet .lk-prejoin { width: 100%; max-width: 520px; padding: 0; }
  .echo-meet .lk-prejoin .lk-video-container { border-radius: 14px; border: 1px solid var(--border-primary); }
  .echo-meet .lk-video-conference { height: 100%; }
`;

const CopyLinkButton = ({ code }: { code: string }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={() => {
        navigator.clipboard.writeText(meetingUrl(code));
        setCopied(true);
        toast.success('Meeting link copied');
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy link'}</span>
    </button>
  );
};

/* Bar shown above the call (inside LiveKitRoom so it can read room state) */
interface InCallBarProps {
  meeting: Meeting;
  isHost: boolean;
  onEndForAll: () => Promise<void>;
}

const InCallBar = ({ meeting, isHost, onEndForAll }: InCallBarProps) => {
  const room = useRoomContext();
  const participants = useParticipants();
  const [ending, setEnding] = useState(false);

  const endForAll = async () => {
    if (!window.confirm('End the meeting for everyone?')) return;
    setEnding(true);
    try {
      await onEndForAll();
      room.disconnect();
    } finally {
      setEnding(false);
    }
  };

  return (
    <div className="h-14 px-3 md:px-5 flex items-center justify-between gap-3 hairline-b bg-surface flex-shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <EchoMark size={24} />
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-pri truncate leading-tight">{meeting.title || 'Echo meeting'}</p>
          <p className="text-[12px] text-mute font-mono leading-tight">{meeting.code}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className="badge hidden sm:inline-flex"><Users size={12} /> {participants.length}</span>
        <CopyLinkButton code={meeting.code} />
        {isHost && (
          <button type="button" onClick={endForAll} disabled={ending} className="btn btn-danger btn-sm">
            <PhoneOff size={14} /> <span className="hidden sm:inline">End for all</span>
          </button>
        )}
      </div>
    </div>
  );
};

/* Full-screen message (not found, ended, left…) */
interface StatusScreenProps {
  icon: ReactNode;
  title: string;
  desc?: string;
  children?: ReactNode;
}

const StatusScreen = ({ icon, title, desc, children }: StatusScreenProps) => (
  <div className="h-full flex items-center justify-center p-6">
    <div className="text-center max-w-sm fade-in">
      <div className="empty-icon mx-auto !w-12 !h-12">{icon}</div>
      <h1 className="text-xl font-semibold text-pri">{title}</h1>
      {desc && <p className="text-sm text-sec mt-2 leading-relaxed">{desc}</p>}
      <div className="flex justify-center gap-2 mt-6">{children}</div>
    </div>
  </div>
);

const MeetRoom = () => {
  const { code: rawCode } = useParams();
  const code = String(rawCode || '').toLowerCase();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [status, setStatus] = useState<RoomStatus>(() => (MEETING_CODE_PATTERN.test(code) ? 'loading' : 'invalid'));
  const [connection, setConnection] = useState<MeetConnection | null>(null);
  const [choices, setChoices] = useState<LocalUserChoices | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!MEETING_CODE_PATTERN.test(code)) return;
    let cancelled = false;
    axiosInstance.get<{ meeting: Meeting }>(`/meet/${code}`)
      .then(({ data }) => {
        if (cancelled) return;
        setMeeting(data.meeting);
        setStatus(data.meeting.isActive ? 'prejoin' : 'ended');
      })
      .catch((err) => {
        if (!cancelled) setStatus(apiStatus(err) === 404 ? 'notfound' : 'error');
      });
    return () => { cancelled = true; };
  }, [code]);

  const join = async (userChoices: LocalUserChoices) => {
    setJoining(true);
    try {
      const { data } = await axiosInstance.post<MeetConnection>(`/meet/${code}/token`);
      setChoices(userChoices);
      setConnection(data);
      setStatus('incall');
    } catch (err) {
      if (apiStatus(err) === 410) setStatus('ended');
      else toast.error(apiMessage(err, 'Could not join the meeting.'));
    } finally {
      setJoining(false);
    }
  };

  const endForAll = async () => {
    try {
      await axiosInstance.delete(`/meet/${code}`);
      toast.success('Meeting ended for everyone');
    } catch (err) {
      toast.error(apiMessage(err, 'Failed to end meeting.'));
      throw err;
    }
  };

  const backToMeet = (
    <button className="btn btn-secondary" onClick={() => navigate('/meet')}>
      <ArrowLeft size={15} /> Echo Meet
    </button>
  );

  return (
    <div className="echo-meet h-[100dvh] flex flex-col overflow-hidden" data-lk-theme="default">
      <style>{lkTheme}</style>

      {status === 'loading' && (
        <div className="h-full flex items-center justify-center"><span className="spinner text-mute" /></div>
      )}

      {status === 'invalid' && (
        <StatusScreen icon={<VideoOff size={20} />} title="That link doesn't look right" desc="Meeting codes look like abc-defg-hij.">
          {backToMeet}
        </StatusScreen>
      )}

      {status === 'notfound' && (
        <StatusScreen icon={<VideoOff size={20} />} title="Meeting not found" desc="Check the link with the person who invited you.">
          {backToMeet}
        </StatusScreen>
      )}

      {status === 'error' && (
        <StatusScreen icon={<VideoOff size={20} />} title="Couldn't load this meeting" desc="Check your connection and try again.">
          <button className="btn btn-primary" onClick={() => window.location.reload()}><RotateCcw size={15} /> Retry</button>
          {backToMeet}
        </StatusScreen>
      )}

      {status === 'ended' && (
        <StatusScreen icon={<PhoneOff size={20} />} title="This meeting has ended" desc="Start a new meeting from Echo Meet.">
          {backToMeet}
        </StatusScreen>
      )}

      {status === 'left' && (
        <StatusScreen icon={<PhoneOff size={20} />} title="You left the meeting">
          <button className="btn btn-primary" onClick={() => setStatus('prejoin')}><RotateCcw size={15} /> Rejoin</button>
          {backToMeet}
        </StatusScreen>
      )}

      {status === 'prejoin' && meeting && (
        <div className="h-full overflow-y-auto">
          <header className="h-14 px-4 md:px-6 flex items-center justify-between hairline-b bg-surface">
            <button className="btn btn-ghost btn-sm -ml-2" onClick={() => navigate('/meet')}>
              <ArrowLeft size={15} /> Back
            </button>
            <CopyLinkButton code={code} />
          </header>
          <div className="max-w-5xl mx-auto px-4 md:px-8 py-8 md:py-14 flex flex-col lg:flex-row items-center gap-10">
            <div className="flex-1 w-full flex justify-center">
              <PreJoin
                defaults={{ username: user?.nickname || user?.username || '', videoEnabled: true, audioEnabled: true }}
                onSubmit={join}
                onError={(err) => toast.error(err?.message || 'Camera or microphone unavailable.')}
                joinLabel={joining ? 'Joining…' : 'Join now'}
                userLabel="Your name"
                persistUserChoices
              />
            </div>
            <div className="lg:w-72 text-center lg:text-left">
              <p className="section-label mb-2">Ready to join?</p>
              <h1 className="text-2xl font-bold text-pri">{meeting.title || 'Echo meeting'}</h1>
              <p className="text-sm text-sec mt-2">
                Hosted by {meeting.isHost ? 'you' : typeof meeting.host === 'object' ? (meeting.host.nickname || meeting.host.username) : 'someone'}
              </p>
              <p className="text-[13px] text-mute font-mono mt-1">{meeting.code}</p>
              <p className="text-[13px] text-mute mt-5 leading-relaxed">
                Check your camera and microphone, then join. Anyone with an Echo account and this link can join.
              </p>
            </div>
          </div>
        </div>
      )}

      {status === 'incall' && connection && meeting && (
        <LiveKitRoom
          serverUrl={connection.url}
          token={connection.token}
          connect
          video={choices?.videoEnabled ? (choices.videoDeviceId ? { deviceId: choices.videoDeviceId } : true) : false}
          audio={choices?.audioEnabled ? (choices.audioDeviceId ? { deviceId: choices.audioDeviceId } : true) : false}
          onDisconnected={() => setStatus((s) => (s === 'incall' ? 'left' : s))}
          onError={(err) => toast.error(err?.message || 'Connection problem')}
          className="flex-1 flex flex-col min-h-0"
        >
          <InCallBar meeting={meeting} isHost={!!connection.isHost} onEndForAll={endForAll} />
          <div className="flex-1 min-h-0">
            <VideoConference />
          </div>
        </LiveKitRoom>
      )}
    </div>
  );
};

export default MeetRoom;
