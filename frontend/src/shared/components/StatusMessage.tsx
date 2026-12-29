import type { ReactNode } from 'react';

interface StatusMessageProps {
  children: ReactNode;
  action?: ReactNode;
}

function StatusMessage({ children, action }: StatusMessageProps) {
  return (
    <div className="page-container grid justify-items-start gap-6 py-12">
      <p role="alert" className="font-display text-heading">
        {children}
      </p>
      {action}
    </div>
  );
}

export default StatusMessage;
