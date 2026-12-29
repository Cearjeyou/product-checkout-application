import * as Dialog from '@radix-ui/react-dialog';
import type { ReactElement, ReactNode } from 'react';

interface ModalProps {
  title: string;
  trigger: ReactElement;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function Modal({ title, trigger, children, open, onOpenChange }: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-ink/70 transition-opacity motion-safe:starting:opacity-0" />
        <Dialog.Content
          aria-describedby={undefined}
          onInteractOutside={(event) => event.preventDefault()}
          className="fixed inset-x-0 bottom-0 grid max-h-dvh gap-6 overflow-y-auto bg-canvas p-gutter transition duration-200 md:inset-0 md:m-auto md:h-fit md:max-h-[calc(100dvh-4rem)] md:max-w-xl md:p-gutter-wide motion-safe:starting:translate-y-8 motion-safe:starting:opacity-0"
        >
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="min-w-0 pt-2 font-display text-heading wrap-break-word uppercase">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Cerrar"
              className="grid size-control shrink-0 cursor-pointer place-items-center border border-ink bg-surface hover:bg-canvas"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="size-4 stroke-current"
              >
                <path d="M2 2l12 12M14 2L2 14" strokeWidth="1.5" />
              </svg>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default Modal;
