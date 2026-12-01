import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Room,
  RoomEvent,
  Track,
  createLocalAudioTrack,
  createLocalVideoTrack,
  type LocalAudioTrack,
  type LocalVideoTrack,
} from 'livekit-client';
import type { User } from '../types/models';

export type CallState = 'idle' | 'outgoing' | 'incoming' | 'connected';
export type CallType = 'audio' | 'video';

interface CallModalProps {
  state: CallState;
  callType: CallType;
  roomName: string | null;
  other: Partial<User> | null | undefined;
  localUser?: User | null;
  onEnd: () => void;
  onAccept: () => void;
  onReject: () => void;
}
import { Phone, Video, VideoOff, Mic, MicOff, PhoneOff } from 'lucide-react';
import axiosInstance from '../utils/axiosInstance';
import { getUserAvatar } from '../utils/avatar';
import Avatar from './Avatar';

/* ─── helpers ─── */
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const avatar = (u: Partial<User> | null | undefined) => getUserAvatar(u);

/* ────────────────────────────────────────────────────────────────────────────
   CallModal
   Props:
     state      : 'idle' | 'outgoing' | 'incoming' | 'connected'
     callType   : 'audio' | 'video'
     roomName   : string   (LiveKit room name)
     other      : { _id, username, nickname, avatar }
     localUser  : current logged-in user object
     onEnd      : () => void   — tear down and go idle
     onAccept   : () => void   — callee accepts
     onReject   : () => void   — callee rejects
────────────────────────────────────────────────────────────────────────────── */
const CallModal = ({ state, callType, roomName, other, onEnd, onAccept, onReject }: CallModalProps) => {
  const roomRef = useRef<Room | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [isCamOff, setIsCamOff] = useState(false);
  const [duration, setDuration] = useState(0);
  const [remoteConnected, setRemoteConnected] = useState(false);

  /* ── duration timer ── */
  useEffect(() => {
    if (state !== 'connected') { setDuration(0); return; }
    const t = setInterval(() => setDuration((d) => d + 1), 1000);
    return () => clearInterval(t);
  }, [state]);

  /* ── connect to LiveKit room when state becomes 'connected' ── */
  useEffect(() => {
    if (state !== 'connected' || !roomName) return;

    let room: Room | undefined;
    let localAudio: LocalAudioTrack | undefined;
    let localVideo: LocalVideoTrack | undefined;
    let cancelled = false;

    const connect = async () => {
      try {
        const { data } = await axiosInstance.post<{ url: string; token: string }>('/livekit/token', { roomName });
        if (cancelled) return;

        const newRoom = new Room({ adaptiveStream: true, dynacast: true });
        room = newRoom;
        roomRef.current = newRoom;

        /* remote participant events */
        newRoom.on(RoomEvent.TrackSubscribed, (track) => {
          if (track.kind === Track.Kind.Video && remoteVideoRef.current) {
            track.attach(remoteVideoRef.current);
          }
          setRemoteConnected(true);
        });

        newRoom.on(RoomEvent.TrackUnsubscribed, (track) => {
          track.detach();
        });

        newRoom.on(RoomEvent.ParticipantDisconnected, () => {
          setRemoteConnected(false);
          onEnd?.();
        });

        await newRoom.connect(data.url, data.token);
        if (cancelled) { newRoom.disconnect(); return; }

        /* publish local audio */
        localAudio = await createLocalAudioTrack({ echoCancellation: true, noiseSuppression: true });
        await newRoom.localParticipant.publishTrack(localAudio);

        /* publish local video if video call */
        if (callType === 'video') {
          localVideo = await createLocalVideoTrack({ resolution: { width: 640, height: 480 } });
          await newRoom.localParticipant.publishTrack(localVideo);
          if (localVideoRef.current) localVideo.attach(localVideoRef.current);
        }
      } catch (err) {
        console.error('LiveKit connect error:', err);
        onEnd?.();
      }
    };

    connect();

    return () => {
      cancelled = true;
      localAudio?.stop();
      localVideo?.stop();
      room?.disconnect();
      roomRef.current = null;
      setRemoteConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, roomName, callType]);

  /* ── toggle mute ── */
  const toggleMute = useCallback(() => {
    const room = roomRef.current;
    if (!room) return;
    const audioTracks = [...room.localParticipant.audioTrackPublications.values()];
    audioTracks.forEach((pub) => {
      if (pub.track) {
        if (isMuted) pub.track.unmute(); else pub.track.mute();
      }
    });
    setIsMuted((m) => !m);
  }, [isMuted]);

  /* ── toggle camera ── */
  const toggleCam = useCallback(() => {
    const room = roomRef.current;
    if (!room) return;
    const videoTracks = [...room.localParticipant.videoTrackPublications.values()];
    videoTracks.forEach((pub) => {
      if (pub.track) {
        if (isCamOff) pub.track.unmute(); else pub.track.mute();
      }
    });
    setIsCamOff((c) => !c);
  }, [isCamOff]);

  if (state === 'idle') return null;

  const name = other?.nickname || other?.username;
  const isVideoLive = callType === 'video' && state === 'connected';

  /* ─────────────── INCOMING CALL ─────────────── */
  if (state === 'incoming') {
    return (
      <div className="call-overlay">
        <div className="call-card">
          <div className="call-avatar-wrap">
            <span className="call-ring" />
            <span className="call-ring" style={{ animationDelay: '0.8s' }} />
            <Avatar src={avatar(other)} name={name} sizeClass="call-avatar" />
          </div>
          <p className="call-label">{callType === 'video' ? 'Incoming video call' : 'Incoming voice call'}</p>
          <h2 className="call-name">{name}</h2>

          <div className="flex items-center gap-10 mt-8">
            <div className="flex flex-col items-center gap-2">
              <button onClick={onReject} className="call-btn call-btn-red" title="Decline" aria-label="Decline">
                <PhoneOff size={22} />
              </button>
              <span className="text-xs text-mute">Decline</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <button onClick={onAccept} className="call-btn call-btn-green" title="Accept" aria-label="Accept">
                {callType === 'video' ? <Video size={22} /> : <Phone size={22} />}
              </button>
              <span className="text-xs text-mute">Accept</span>
            </div>
          </div>
        </div>
        <style>{callStyles}</style>
      </div>
    );
  }

  /* ─────────────── OUTGOING / CONNECTED ─────────────── */
  return (
    <div className="call-overlay">
      <div className="call-card" style={{ width: isVideoLive ? 'min(720px, 100%)' : undefined }}>
        {!isVideoLive && (
          <div className="call-avatar-wrap">
            {state === 'outgoing' && (
              <>
                <span className="call-ring" />
                <span className="call-ring" style={{ animationDelay: '0.8s' }} />
              </>
            )}
            <Avatar src={avatar(other)} name={name} sizeClass="call-avatar" />
          </div>
        )}

        <p className="call-label">{callType === 'video' ? 'Video call' : 'Voice call'}</p>
        <h2 className="call-name">{name}</h2>
        <p className="text-[13px] text-mute mt-1 tabular-nums">
          {state === 'outgoing'
            ? 'Ringing…'
            : remoteConnected ? fmt(duration) : `Connecting… ${fmt(duration)}`}
        </p>

        {isVideoLive && (
          <div className="relative w-full mt-5 rounded-xl overflow-hidden bg-black" style={{ aspectRatio: '16 / 10' }}>
            <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
            {!remoteConnected && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <Avatar src={avatar(other)} name={name} sizeClass="w-20 h-20" className="opacity-80" />
                <p className="text-[13px] text-white/70">Waiting for {name}…</p>
              </div>
            )}
            <div className="absolute bottom-3 right-3 w-24 h-32 sm:w-28 sm:h-36 rounded-lg overflow-hidden border border-white/20 bg-neutral-900">
              {isCamOff ? (
                <div className="w-full h-full flex items-center justify-center text-white/50">
                  <VideoOff size={20} />
                </div>
              ) : (
                <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-center gap-4 mt-8">
          <button
            onClick={toggleMute}
            className={`call-btn ${isMuted ? 'call-btn-on' : 'call-btn-muted'}`}
            title={isMuted ? 'Unmute' : 'Mute'}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            disabled={state !== 'connected'}
          >
            {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          {callType === 'video' && (
            <button
              onClick={toggleCam}
              className={`call-btn ${isCamOff ? 'call-btn-on' : 'call-btn-muted'}`}
              title={isCamOff ? 'Turn camera on' : 'Turn camera off'}
              aria-label={isCamOff ? 'Turn camera on' : 'Turn camera off'}
              disabled={state !== 'connected'}
            >
              {isCamOff ? <VideoOff size={20} /> : <Video size={20} />}
            </button>
          )}

          <button onClick={onEnd} className="call-btn call-btn-red" title="End call" aria-label="End call">
            <PhoneOff size={22} />
          </button>
        </div>
      </div>
      <style>{callStyles}</style>
    </div>
  );
};

const callStyles = `
  .call-overlay {
    position: fixed; inset: 0; z-index: 9999;
    display: flex; align-items: center; justify-content: center; padding: 16px;
    background: rgba(5,5,10,0.72);
    backdrop-filter: blur(8px);
    animation: fadeIn .2s ease-out both;
  }
  .call-card {
    width: 360px; max-width: 100%;
    display: flex; flex-direction: column; align-items: center; text-align: center;
    padding: 32px 24px 28px;
    background: var(--bg-elevated);
    border: 1px solid var(--border-primary);
    border-radius: 20px;
    box-shadow: var(--shadow-lg);
    animation: popIn .2s cubic-bezier(.16,1,.3,1) both;
  }
  .call-label { font-size: 12.5px; font-weight: 500; color: var(--text-muted); }
  .call-name  { font-size: 22px; font-weight: 700; color: var(--text-primary); margin-top: 2px; }
  .call-avatar-wrap { position: relative; width: 104px; height: 104px; margin-bottom: 20px; }
  .call-avatar { position: relative; z-index: 1; width: 104px; height: 104px; border-radius: 50%; object-fit: cover; }
  .call-ring {
    position: absolute; inset: 0; border-radius: 50%;
    border: 2px solid var(--accent);
    animation: pulseRing 1.6s ease-out infinite;
  }
  .call-btn {
    width: 54px; height: 54px; border-radius: 50%;
    display: inline-flex; align-items: center; justify-content: center;
    border: none; cursor: pointer;
    transition: transform .12s ease, background-color .15s ease, opacity .15s ease;
  }
  .call-btn:active:not(:disabled) { transform: scale(.94); }
  .call-btn:disabled { opacity: .45; cursor: not-allowed; }
  .call-btn-red   { background: #ef4444; color: #fff; }
  .call-btn-red:hover { background: #dc2626; }
  .call-btn-green { background: #22c55e; color: #fff; }
  .call-btn-green:hover { background: #16a34a; }
  .call-btn-muted { background: var(--bg-active); color: var(--text-primary); }
  .call-btn-muted:hover:not(:disabled) { background: var(--border-strong); }
  .call-btn-on    { background: var(--text-primary); color: var(--bg-app); }
`;

export default CallModal;
