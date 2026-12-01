import { useState, type FormEvent } from 'react';
import type { Id, User } from '../types/models';
import { Search as SearchIcon, UserPlus, Check, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../utils/axiosInstance';
import { getSocket } from '../socket/socket';
import Avatar from '../components/Avatar';
import PageHeader from '../components/ui/PageHeader';
import { apiMessage } from '../utils/errors';

const Search = () => {
  const [query, setQuery] = useState('');
  const [searched, setSearched] = useState('');
  const [results, setResults] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [sentRequests, setSentRequests] = useState<Set<Id>>(new Set());

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return toast.error('Type at least 2 characters.');
    setIsLoading(true);
    try {
      const { data } = await axiosInstance.get<User[]>(`/user/search?q=${encodeURIComponent(query.trim())}`);
      setResults(data);
      setSearched(query.trim());
    } catch (err) {
      toast.error(apiMessage(err, 'Search failed.'));
    } finally {
      setIsLoading(false);
    }
  };

  const sendEchoRequest = async (toUserId: Id, username: string) => {
    try {
      await axiosInstance.post('/echo/send', { toUserId });
      setSentRequests((s) => new Set([...s, toUserId]));
      // Also emit via socket for real-time delivery
      getSocket()?.emit('echo-request', { toUserId });
      toast.success(`Request sent to @${username}`);
    } catch (err) {
      toast.error(apiMessage(err, 'Failed to send request.'));
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <PageHeader title="Find people" description="Search by username and send a connection request." />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-4 md:px-8 py-6">
          <form onSubmit={handleSearch} className="flex gap-2 mb-6">
            <div className="input-group h-10 flex-1">
              <SearchIcon size={16} />
              <input
                id="search-input"
                type="text"
                placeholder="Search by username"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
              />
            </div>
            <button id="search-btn" type="submit" disabled={isLoading} className="btn btn-primary h-10 px-5">
              {isLoading ? <span className="spinner" /> : 'Search'}
            </button>
          </form>

          {results.length > 0 && (
            <>
              <p className="section-label mb-2 px-1">
                {results.length} result{results.length !== 1 ? 's' : ''}
              </p>
              <div className="card row-list overflow-hidden">
                {results.map((u) => {
                  const sent = sentRequests.has(u._id);
                  return (
                    <div key={u._id} className="row !px-4 fade-in">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar src={u.avatar} name={u.nickname || u.username} sizeClass="w-10 h-10" isOnline={u.isOnline} />
                        <div className="min-w-0">
                          <p className="row-title truncate">{u.nickname || u.username}</p>
                          <p className="row-desc !mt-0 truncate">
                            @{u.username}{u.bio ? ` · ${u.bio}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        id={`echo-btn-${u._id}`}
                        onClick={() => sendEchoRequest(u._id, u.username)}
                        disabled={sent}
                        className={`btn btn-sm flex-shrink-0 ${sent ? 'btn-secondary' : 'btn-primary'}`}
                      >
                        {sent ? <><Check size={14} /> Sent</> : <><UserPlus size={14} /> Connect</>}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {results.length === 0 && searched && !isLoading && (
            <div className="empty-state">
              <div className="empty-icon"><SearchIcon size={20} /></div>
              <p className="empty-title">No one found for “{searched}”</p>
              <p className="empty-desc">Check the spelling or try a different username.</p>
            </div>
          )}

          {results.length === 0 && !searched && (
            <div className="empty-state">
              <div className="empty-icon"><Users size={20} /></div>
              <p className="empty-title">Search for people</p>
              <p className="empty-desc">Once they accept your request, a chat with them appears in your list.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Search;
