import type { ReactNode } from 'react';

interface InlineAlertProps {
  children: ReactNode;
  action?: ReactNode;
}

function InlineAlert({ children, action }: InlineAlertProps) {
  return (
    <div role="alert" className="grid justify-items-start gap-4">
      <p>{children}</p>
      {action}
    </div>
  );
}

export default InlineAlert;
