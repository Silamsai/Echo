import { useEffect, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import useWorkspaceStore from '../store/workspaceStore';
import Modal from './ui/Modal';
import { apiMessage } from '../utils/errors';

type WorkspaceTab = 'join' | 'create';

interface WorkspaceModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: WorkspaceTab;
  onSuccess?: (result: unknown) => void;
}

const WorkspaceModal = ({ open, onClose, initialTab = 'join', onSuccess }: WorkspaceModalProps) => {
  const { createWorkspace, joinWorkspace } = useWorkspaceStore();
  const [tab, setTab] = useState<WorkspaceTab>(initialTab);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [initialTab, open]);

  const resetAndClose = () => {
    setName('');
    setDescription('');
    setCode('');
    onClose();
  };

  const handleCreateWorkspace = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Workspace name is required');

    try {
      setIsSubmitting(true);
      const result = await createWorkspace(name.trim(), description.trim());
      toast.success('Workspace created');
      resetAndClose();
      onSuccess?.(result);
    } catch (err) {
      toast.error(apiMessage(err, 'Failed to create workspace.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJoinWorkspace = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return toast.error('Invite code is required');

    try {
      setIsSubmitting(true);
      const result = await joinWorkspace(code.trim());
      toast.success(`Joined ${result.workspace?.name || 'workspace'}`);
      resetAndClose();
      onSuccess?.(result);
    } catch (err) {
      toast.error(apiMessage(err, 'Invalid or expired invite code.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title="Workspaces"
      description="Join your team with an invite code, or create a new workspace."
    >
      <div className="segmented mb-5" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'join'} className={tab === 'join' ? 'is-active' : ''} onClick={() => setTab('join')}>
          Join
        </button>
        <button type="button" role="tab" aria-selected={tab === 'create'} className={tab === 'create' ? 'is-active' : ''} onClick={() => setTab('create')}>
          Create
        </button>
      </div>

      {tab === 'join' ? (
        <form onSubmit={handleJoinWorkspace} className="space-y-5">
          <div>
            <label className="label" htmlFor="ws-code">Invite code</label>
            <input
              id="ws-code"
              type="text"
              required
              autoFocus
              className="input font-mono tracking-wider"
              placeholder="e.g. A1B2C3D4"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <p className="hint">Ask a workspace member for their 8-character code.</p>
          </div>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary btn-block">
            {isSubmitting ? 'Joining…' : 'Join workspace'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
          <div>
            <label className="label" htmlFor="ws-name">Name</label>
            <input
              id="ws-name"
              type="text"
              required
              autoFocus
              className="input"
              placeholder="Acme Inc."
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="ws-desc">
              Description <span className="text-mute font-normal">(optional)</span>
            </label>
            <textarea
              id="ws-desc"
              rows={2}
              className="input"
              placeholder="What is this workspace for?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary btn-block !mt-5">
            {isSubmitting ? 'Creating…' : 'Create workspace'}
          </button>
        </form>
      )}
    </Modal>
  );
};

export default WorkspaceModal;
