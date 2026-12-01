import { useEffect, useState } from 'react';
import { Check, X, Inbox } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../utils/axiosInstance';
import useNotificationStore from '../store/notificationStore';
import useChatStore from '../store/chatStore';
import { getSocket } from '../socket/socket';
import { formatRelativeTime } from '../utils/formatTime';
import { getUserAvatar } from '../utils/avatar';
import Avatar from '../components/Avatar';
import PageHeader from '../components/ui/PageHeader';
import type { Conversation, EchoRequest } from '../types/models';
import { apiMessage } from '../utils/errors';

const Notifications = () => {
  const { echoRequests, setEchoRequests, removeEchoRequest } = useNotificationStore();
  const { addOrUpdateConversation } = useChatStore();
  const [loadingId, setLoadingId] = useState<string | null>(null);

  useEffect(() => {
    axiosInstance.get<EchoRequest[]>('/echo/pending').then(({ data }) => setEchoRequests(data)).catch(() => {});
  }, [setEchoRequests]);

  const handleAccept = async (req: EchoRequest) => {
    setLoadingId(req._id);
    try {
      const { data } = await axiosInstance.post<{ conversation?: Conversation }>('/echo/accept', { requestId: req._id });
      removeEchoRequest(req._id);
      if (data.conversation) addOrUpdateConversation(data.conversation);

      getSocket()?.emit('echo-accept', {
        requestId: req._id,
        senderId: req.sender._id,
        conversationId: data.conversation?._id,
      });

      toast.success(`You're now connected with @${req.sender.username}`);
    } catch (err) {
      toast.error(apiMessage(err, 'Failed to accept.'));
    } finally {
      setLoadingId(null);
    }
  };

  const handleDecline = async (req: EchoRequest) => {
    setLoadingId(req._id);
    try {
      await axiosInstance.post('/echo/decline', { requestId: req._id });
      removeEchoRequest(req._id);
      getSocket()?.emit('echo-decline', { senderId: req.sender._id });
      toast('Request declined');
    } catch {
      toast.error('Failed to decline.');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <PageHeader
        title="Requests"
        description={echoRequests.length ? `${echoRequests.length} pending` : 'Connection requests from other people'}
      />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-4 md:px-8 py-6">
          {echoRequests.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon"><Inbox size={20} /></div>
              <p className="empty-title">You're all caught up</p>
              <p className="empty-desc">When someone sends you a connection request, it shows up here.</p>
            </div>
          ) : (
            <div className="card row-list overflow-hidden">
              {echoRequests.map((req) => {
                const busy = loadingId === req._id;
                return (
                  <div key={req._id} className="row !px-4 fade-in">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={getUserAvatar(req.sender)} name={req.sender?.username} sizeClass="w-10 h-10" />
                      <div className="min-w-0">
                        <p className="row-title truncate">
                          {req.sender?.nickname || req.sender?.username}
                          <span className="text-mute font-normal"> wants to connect</span>
                        </p>
                        <p className="row-desc !mt-0 truncate">
                          @{req.sender?.username} · {formatRelativeTime(req.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      <button
                        id={`decline-${req._id}`}
                        onClick={() => handleDecline(req)}
                        disabled={busy}
                        className="btn btn-secondary btn-sm"
                        aria-label="Decline"
                      >
                        <X size={14} /><span className="hidden sm:inline">Decline</span>
                      </button>
                      <button
                        id={`accept-${req._id}`}
                        onClick={() => handleAccept(req)}
                        disabled={busy}
                        className="btn btn-primary btn-sm"
                        aria-label="Accept"
                      >
                        <Check size={14} /><span className="hidden sm:inline">Accept</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Notifications;
