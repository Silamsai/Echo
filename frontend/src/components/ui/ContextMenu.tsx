import { useLayoutEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';

export type ContextMenuItem =
  | { separator: true }
  | { separator?: false; label: string; icon?: LucideIcon; onClick: () => void; danger?: boolean };

interface ContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

/*
 * Floating menu at a screen position.
 * items: [{ label, icon: Icon, onClick, danger }] or { separator: true }
 */
const ContextMenu = ({ x, y, items, onClose }: ContextMenuProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: y, left: x });

  // Keep the menu inside the viewport
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    setPos({
      left: Math.min(x, window.innerWidth - width - 8),
      top: Math.min(y, window.innerHeight - height - 8),
    });
  }, [x, y]);

  return (
    <>
      <div
        className="fixed inset-0 z-[9998]"
        onClick={onClose}
        onContextMenu={(e) => { e.preventDefault(); onClose(); }}
      />
      <div ref={ref} className="menu" style={pos} role="menu">
        {items.map((item, i) =>
          item.separator ? (
            <div key={`sep-${i}`} className="menu-sep" />
          ) : (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={`menu-item ${item.danger ? 'is-danger' : ''}`}
              onClick={(e) => { e.stopPropagation(); item.onClick(); }}
            >
              {item.icon && <item.icon size={15} />}
              <span>{item.label}</span>
            </button>
          )
        )}
      </div>
    </>
  );
};

export default ContextMenu;
