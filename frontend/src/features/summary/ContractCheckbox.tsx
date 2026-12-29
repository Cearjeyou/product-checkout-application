import type { ReactNode } from 'react';

interface ContractCheckboxProps {
  text: string;
  url: string;
  linkText: ReactNode;
  isAccepted: boolean;
  onChange: (isAccepted: boolean) => void;
}

function ContractCheckbox({
  text,
  url,
  linkText,
  isAccepted,
  onChange,
}: ContractCheckboxProps) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-2">
      <input
        type="checkbox"
        checked={isAccepted}
        onChange={(event) => onChange(event.currentTarget.checked)}
        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-ink"
      />
      <span>
        {text}{' '}
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4"
        >
          {linkText}
          <span className="sr-only"> (se abre en otra pestaña)</span>
        </a>
      </span>
    </label>
  );
}

export default ContractCheckbox;
