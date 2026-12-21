"use client";

import { createContext, useContext, useId, type ReactNode, type Ref } from "react";

const DialogTitleContext = createContext("dialog-title");

export function Dialog({ children, dialogRef, onClose, className }: {
  children: ReactNode;
  dialogRef: Ref<HTMLDialogElement>;
  onClose: () => void;
  className?: string;
}) {
  const titleId = useId();
  return <DialogTitleContext.Provider value={titleId}><dialog ref={dialogRef} onClose={onClose} className={"dialog" + (className ? " " + className : "")} aria-labelledby={titleId}>
    <button type="button" className="close-button" onClick={event => event.currentTarget.closest("dialog")?.close()} aria-label="Close dialog">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
    </button>
    {children}
  </dialog></DialogTitleContext.Provider>;
}

export function DialogHeading({ icon, title, description }: { icon: ReactNode; title: string; description?: string }) {
  const titleId = useContext(DialogTitleContext);
  return <header className="dialog-heading">
    <span className="dialog-heading-icon" aria-hidden="true">{icon}</span>
    <div className="dialog-heading-copy">
      <h2 id={titleId}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  </header>;
}
