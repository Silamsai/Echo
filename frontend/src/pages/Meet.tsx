import { useEffect, useState, type FormEvent } from 'react';
import type { Meeting } from '../types/models';
import { useNavigate } from 'react-router-dom';
import { Video, Link2, Keyboard, Copy, Check, ArrowRight, CalendarClock, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../utils/axiosInstance';
import { formatRelativeTime } from '../utils/formatTime';
import PageHeader from '../components/ui/PageHeader';
import Modal from '../components/ui/Modal';
import { meetingUrl, parseMeetingCode } from '../utils/meet';
import { apiMessage } from '../utils/errors';

const CopyButton = ({ text, label = 'Copy link', className = 'btn btn-secondary btn-sm' }: { text: string; label?: string; className?: string }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        toast.success('Link copied');
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : label}
    </button>
  );
};

const hostName = (m: Meeting): string =>
  typeof m.host === 'object' ? (m.host.nickname || m.host.username) : '—';

const Meet = () => {
  const navigate = useNavigate();
  const [joinInput, setJoinInput] = useState('');
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [created, setCreated] = useState<Meeting | null>(null); // meeting just created "for later"

  useEffect(() => {
    axiosInstance.get<Meeting[]>('/meet').then(({ data }) => setMeetings(Array.isArray(data) ? data : [])).catch(() => {});
  }, []);

  const createMeeting = async ({ startNow }: { startNow: boolean }) => {
    setCreating(true);
    try {
      const { data } = await axiosInstance.post<{ meeting: Meeting }>('/meet', { title: title.trim() });
      const meeting = data.meeting;
      setMeetings((list) => [meeting, ...list.filter((m) => m.code !== meeting.code)]);
      setTitle('');
      if (startNow) navigate(`/meet/${meeting.code}`);
      else setCreated(meeting);
    } catch (err) {
      toast.error(apiMessage(err, 'Could not create meeting.'));
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    const code = parseMeetingCode(joinInput);
    if (!code) return toast.error('Enter a meeting code like abc-defg-hij or paste a meeting link.');
    navigate(`/meet/${code}`);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <PageHeader title="Echo Meet" description="Video meetings for everyone on Echo." />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 md:px-8 py-6 space-y-6">
          {/* Start / join */}
          <div className="grid md:grid-cols-2 gap-4">
            <section className="card p-5 flex flex-col">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4" style={{ background: 'var(--accent)', color: '#fff' }}>
                <Video size={19} />
              </div>
              <h2 className="text-[15px] font-semibold text-pri">New meeting</h2>
              <p className="text-[13px] text-mute mt-1 mb-4">Start now or get a link to share for later.</p>
              <input
                className="input mb-3"
                placeholder="Meeting name (optional)"
                value={title}
                maxLength={80}
                onChange={(e) => setTitle(e.target.value)}
              />
              <div className="flex gap-2 mt-auto">
                <button className="btn btn-primary flex-1" disabled={creating} onClick={() => createMeeting({ startNow: true })}>
                  {creating ? <span className="spinner" /> : <Plus size={15} />} Start now
                </button>
                <button className="btn btn-secondary flex-1" disabled={creating} onClick={() => createMeeting({ startNow: false })}>
                  <Link2 size={15} /> Get link
                </button>
              </div>
            </section>

            <section className="card p-5 flex flex-col">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4 bg-panel border border-pri text-accent">
                <Keyboard size={19} />
              </div>
              <h2 className="text-[15px] font-semibold text-pri">Join a meeting</h2>
              <p className="text-[13px] text-mute mt-1 mb-4">Enter a code or paste a meeting link.</p>
              <form onSubmit={handleJoin} className="flex flex-col gap-3 mt-auto">
                <input
                  className="input font-mono"
                  placeholder="abc-defg-hij"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value)}
                />
                <button type="submit" className="btn btn-secondary" disabled={!joinInput.trim()}>
                  Join <ArrowRight size={15} />
                </button>
              </form>
            </section>
          </div>

          {/* Recent */}
          <section>
            <p className="section-label mb-2 px-1">Your meetings</p>
            {meetings.length === 0 ? (
              <div className="card empty-state">
                <div className="empty-icon"><CalendarClock size={20} /></div>
                <p className="empty-title">No meetings yet</p>
                <p className="empty-desc">Meetings you start or join show up here so you can rejoin them.</p>
              </div>
            ) : (
              <div className="card row-list overflow-hidden">
                {meetings.map((m) => (
                  <div key={m.code} className="row !px-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-panel text-mute flex-shrink-0">
                        <Video size={16} />
                      </div>
                      <div className="min-w-0">
                        <p className="row-title truncate">
                          {m.title || 'Echo meeting'}
                          {!m.isActive && <span className="badge ml-2">Ended</span>}
                        </p>
                        <p className="row-desc !mt-0 truncate">
                          <span className="font-mono">{m.code}</span>
                          {' · '}{m.isHost ? 'You host' : `Host: ${hostName(m)}`}
                          {' · '}{formatRelativeTime(m.updatedAt || m.createdAt)}
                        </p>
                      </div>
                    </div>
                    {m.isActive && (
                      <div className="flex gap-2 flex-shrink-0">
                        <CopyButton text={meetingUrl(m.code)} label="Copy" className="btn btn-ghost btn-sm hidden sm:inline-flex" />
                        <button className="btn btn-primary btn-sm" onClick={() => navigate(`/meet/${m.code}`)}>Join</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* "Get link" result */}
      <Modal
        open={!!created}
        onClose={() => setCreated(null)}
        title="Your meeting is ready"
        description="Share this link with the people you want in the meeting. They'll need an Echo account to join."
      >
        {created && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <code className="flex-1 min-w-0 truncate font-mono text-[13px] px-3 h-9 flex items-center rounded-lg bg-panel border border-pri text-pri select-all">
                {meetingUrl(created.code)}
              </code>
              <CopyButton text={meetingUrl(created.code)} label="Copy" />
            </div>
            <div className="flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setCreated(null)}>Close</button>
              <button className="btn btn-primary" onClick={() => navigate(`/meet/${created.code}`)}>
                Join now
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Meet;
