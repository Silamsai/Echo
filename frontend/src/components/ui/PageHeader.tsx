import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

/* Standard header for full-width app pages (Search, Requests, Profile, Settings). */
const PageHeader = ({ title, description, actions }: PageHeaderProps) => (
  <header className="flex-shrink-0 hairline-b bg-surface">
    <div className="px-5 md:px-8 h-16 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[17px] font-semibold text-pri leading-tight truncate">{title}</h1>
        {description && <p className="text-[13px] text-mute truncate mt-0.5">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-shrink-0">{actions}</div>}
    </div>
  </header>
);

export default PageHeader;
