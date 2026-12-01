import { MessageSquare, Search, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { EchoMark } from './Logo';

/* Shown in the main pane when no conversation is open (desktop). */
const ChatIllustration = ({
  modeLabel = 'Direct Messages',
  helperText = 'Select a conversation or search for someone to start chatting.',
}) => {
  const navigate = useNavigate();

  const tips = [
    { icon: MessageSquare, title: 'Open a chat', desc: 'Pick any conversation from the list.' },
    { icon: Search, title: 'Find people', desc: 'Search by username and send a request.', onClick: () => navigate('/search') },
    { icon: Users, title: 'Start a group', desc: 'Use the + button in the sidebar.' },
  ];

  return (
    <div className="w-full h-full flex items-center justify-center p-8 bg-app">
      <div className="max-w-md w-full text-center fade-in">
        <div className="mx-auto mb-5 w-14 h-14 rounded-2xl flex items-center justify-center bg-surface border border-pri">
          <EchoMark size={30} />
        </div>
        <p className="section-label mb-2">{modeLabel}</p>
        <h2 className="text-xl font-semibold text-pri">No conversation selected</h2>
        <p className="text-sm text-sec mt-2 leading-relaxed">{helperText}</p>

        <div className="mt-8 card text-left row-list overflow-hidden">
          {tips.map((t) => (
            <button
              key={t.title}
              type="button"
              onClick={t.onClick}
              disabled={!t.onClick}
              className={`row w-full text-left !justify-start !py-3 ${t.onClick ? 'cursor-pointer hover:bg-[var(--bg-hover)]' : 'cursor-default'}`}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-panel text-accent flex-shrink-0">
                <t.icon size={16} />
              </div>
              <div className="min-w-0">
                <p className="row-title">{t.title}</p>
                <p className="row-desc !mt-0">{t.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ChatIllustration;
