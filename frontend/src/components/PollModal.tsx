import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../utils/axiosInstance';
import Modal from './ui/Modal';
import type { FormEvent } from 'react';
import type { Id, Message } from '../types/models';

interface PollModalProps {
  open: boolean;
  onClose: () => void;
  conversationId: Id | undefined;
  onSuccess?: (message: Message) => void;
}
import { apiMessage } from '../utils/errors';

const PollModal = ({ open, onClose, conversationId, onSuccess }: PollModalProps) => {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddOption = () => {
    if (options.length >= 6) return toast.error('A poll can have at most 6 options.');
    setOptions([...options, '']);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= 2) return toast.error('A poll must have at least 2 options.');
    setOptions(options.filter((_, idx) => idx !== index));
  };

  const handleOptionChange = (value: string, index: number) => {
    const updated = [...options];
    updated[index] = value;
    setOptions(updated);
  };

  const handleClose = () => {
    setQuestion('');
    setOptions(['', '']);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return toast.error('Poll question is required.');

    const cleanOptions = options.map((opt) => opt.trim()).filter(Boolean);
    if (cleanOptions.length < 2) return toast.error('Please submit at least 2 non-empty options.');

    try {
      setIsSubmitting(true);
      const response = await axiosInstance.post<Message>('/message', {
        conversationId,
        type: 'poll',
        pollQuestion: question.trim(),
        pollOptions: cleanOptions,
      });
      toast.success('Poll created');
      onSuccess?.(response.data);
      handleClose();
    } catch (err) {
      console.error(err);
      toast.error(apiMessage(err, 'Failed to create poll.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title="Create poll" description="Ask a question and let everyone vote." maxWidth={440}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="label" htmlFor="poll-question">Question</label>
          <input
            id="poll-question"
            type="text"
            className="input"
            placeholder="Where should we have lunch?"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div>
          <span className="label">Options</span>
          <div className="space-y-2 max-h-[240px] overflow-y-auto">
            {options.map((option, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  className="input"
                  placeholder={`Option ${idx + 1}`}
                  value={option}
                  onChange={(e) => handleOptionChange(e.target.value, idx)}
                  required
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveOption(idx)}
                    className="icon-btn"
                    aria-label={`Remove option ${idx + 1}`}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {options.length < 6 && (
            <button type="button" onClick={handleAddOption} className="btn btn-ghost btn-sm mt-2 -ml-2.5">
              <Plus size={15} /> Add option
            </button>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-ghost" onClick={handleClose}>Cancel</button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary">
            {isSubmitting ? 'Creating…' : 'Create poll'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default PollModal;
