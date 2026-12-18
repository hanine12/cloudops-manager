'use client';

import { useEffect, useRef, type ReactNode } from 'react';

// A modal built on the native <dialog> element: focus is trapped, Escape
// closes it, and the page behind it is inert. Content is only rendered while
// open, so forms inside start fresh every time they are opened.
export function Modal({
  open,
  onClose,
  title,
  description,
  wide = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  // Open or close the native dialog when the "open" prop changes.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // A click on the dark backdrop targets the dialog element itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`m-auto w-[calc(100%-2rem)] rounded-md border bg-card p-0 text-card-foreground shadow-xl shadow-black/50 backdrop:bg-black/60 ${
        wide ? 'max-w-lg' : 'max-w-md'
      }`}
    >
      {open && (
        <div className="flex max-h-[90vh] flex-col gap-4 overflow-y-auto p-5">
          <div>
            <h2 className="text-base font-medium">{title}</h2>
            {description && (
              <p className="mt-1 text-sm text-muted-foreground">{description}</p>
            )}
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}