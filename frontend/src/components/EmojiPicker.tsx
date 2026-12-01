import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';

// The emoji data is large, so the picker loads on first open instead of with the app.
const Picker = lazy(() => import('emoji-picker-react'));

const WIDTH = 320;
const HEIGHT = 380;
const GAP = 8;

interface EmojiPickerProps {
  /** The button that opened the picker; the panel opens above it (or below when there is no room). */
  anchor: DOMRect;
  /** Align the panel's right edge with the anchor instead of its left edge. */
  alignRight?: boolean;
  onSelect: (emoji: string) => void;
  onClose: () => void;
}

const EmojiPicker = ({ anchor, alignRight = false, onSelect, onClose }: EmojiPickerProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const pos = useMemo(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(WIDTH, vw - GAP * 2);
    let left = alignRight ? anchor.right - width : anchor.left;
    left = Math.max(GAP, Math.min(left, vw - width - GAP));
    let top = anchor.top - HEIGHT - GAP;
    if (top < GAP) top = Math.min(anchor.bottom + GAP, vh - HEIGHT - GAP);
    return { top: Math.max(GAP, top), left };
  }, [anchor, alignRight]);

  useEffect(() => {
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    // Defer so the click that opened the picker doesn't close it again
    const id = setTimeout(() => {
      document.addEventListener('mousedown', onDown);
      document.addEventListener('touchstart', onDown);
    });
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(id);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div ref={ref} className="echo-emoji-picker fixed z-[9999]" style={pos}>
      <Suspense
        fallback={(
          <div className="card flex items-center justify-center" style={{ width: Math.min(WIDTH, window.innerWidth - GAP * 2), height: HEIGHT }}>
            <div className="spinner" />
          </div>
        )}
      >
        <Picker
          // Echo's own colors are applied through the dark-theme variables in index.css (they follow light mode too)
          theme="dark"
          // Native emojis: no image downloads from a third-party CDN
          emojiStyle="native"
          width={Math.min(WIDTH, window.innerWidth - GAP * 2)}
          height={HEIGHT}
          lazyLoadEmojis
          previewConfig={{ showPreview: false }}
          searchPlaceholder="Search emoji"
          onEmojiClick={(data) => onSelect(data.emoji)}
        />
      </Suspense>
    </div>
  );
};

export default EmojiPicker;
