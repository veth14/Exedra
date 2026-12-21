"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import styles from "./dropdown-menu.module.css";

export type DropdownOption = { value: string; label: string };

type DropdownProps = {
  variant: "select" | "actions";
  label: string;
  options: DropdownOption[];
  value?: string;
  onChange: (value: string) => void;
  name?: string;
  id?: string;
  placeholder?: string;
  error?: string;
  required?: boolean;
  icon?: ReactNode;
  triggerClassName?: string;
};

export function DropdownMenu({
  variant, label, options, value = "", onChange, name, id, placeholder = "Select an option",
  error, required, icon, triggerClassName,
}: DropdownProps) {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const listId = triggerId + "-options";
  const labelId = triggerId + "-label";
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const isSelect = variant === "select";
  const selectedIndex = options.findIndex(option => option.value === value);
  const selected = options[selectedIndex];

  useLayoutEffect(() => {
    const field = root.current;
    const menu = popup.current;
    const button = trigger.current;
    if (!open || !field || !menu || !button || !menu.showPopover) return;
    menu.showPopover();
    function positionMenu() {
      if (!field || !menu || !button) return;
      const anchor = button.getBoundingClientRect();
      const margin = 12;
      menu.style.right = "auto";
      menu.style.minWidth = Math.min(anchor.width, window.innerWidth - margin * 2) + "px";
      menu.style.width = isSelect ? Math.min(anchor.width, window.innerWidth - margin * 2) + "px" : "max-content";
      menu.style.maxWidth = Math.min(isSelect ? window.innerWidth - margin * 2 : 320, window.innerWidth - margin * 2) + "px";
      const above = anchor.top - margin - 5;
      const below = window.innerHeight - anchor.bottom - margin - 5;
      const desired = Math.min(menu.scrollHeight, 260);
      const flip = below < desired && above > below;
      menu.dataset.placement = flip ? "above" : "below";
      menu.style.maxHeight = Math.max(40, Math.min(260, flip ? above : below)) + "px";
      const bounds = menu.getBoundingClientRect();
      menu.style.left = Math.max(margin, Math.min(anchor.left, window.innerWidth - bounds.width - margin)) + "px";
      menu.style.top = (flip ? anchor.top - bounds.height - 5 : anchor.bottom + 5) + "px";
    }
    positionMenu();
    window.addEventListener("scroll", positionMenu, true);
    window.addEventListener("resize", positionMenu);
    return () => {
      window.removeEventListener("scroll", positionMenu, true);
      window.removeEventListener("resize", positionMenu);
      if (menu.isConnected && menu.matches(":popover-open")) menu.hidePopover();
    };
  }, [open, isSelect]);

  useLayoutEffect(() => {
    const menu = popup.current;
    const option = menu?.children[active] as HTMLElement | undefined;
    if (!menu || !option) return;
    const bounds = menu.getBoundingClientRect();
    const item = option.getBoundingClientRect();
    if (item.top < bounds.top) menu.scrollTop -= bounds.top - item.top;
    else if (item.bottom > bounds.bottom) menu.scrollTop += item.bottom - bounds.bottom;
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    if (!isSelect) popup.current?.focus();
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, isSelect]);

  function show() {
    setActive(Math.max(0, selectedIndex));
    setOpen(true);
  }
  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setOpen(false);
    trigger.current?.focus();
  }
  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) { show(); return; }
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActive(index => (index + direction + options.length) % options.length);
    } else if (open && (event.key === "Home" || event.key === "End")) {
      event.preventDefault();
      setActive(event.key === "Home" ? 0 : options.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) choose(active);
      else show();
    } else if (open && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const index = options.findIndex(option => option.label.toLowerCase().startsWith(event.key.toLowerCase()));
      if (index >= 0) setActive(index);
    }
  }

  return <div ref={root} className={styles.root + (isSelect ? " " + styles.field : "")}
    onKeyDown={handleKeys}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>
    {isSelect && <label id={labelId} htmlFor={triggerId} className={styles.label}>{label}</label>}
    <button ref={trigger} id={triggerId} type="button"
      className={isSelect ? styles.selectTrigger : (triggerClassName ?? styles.actionTrigger)}
      role={isSelect ? "combobox" : undefined}
      aria-labelledby={isSelect ? labelId + " " + triggerId + "-value" : undefined}
      aria-haspopup={isSelect ? "listbox" : "menu"}
      aria-expanded={open} aria-controls={open ? listId : undefined}
      aria-activedescendant={isSelect && open && options[active] ? listId + "-" + active : undefined}
      aria-required={isSelect && required ? true : undefined}
      aria-invalid={error ? true : undefined} aria-describedby={error ? triggerId + "-error" : undefined}
      onClick={() => open ? setOpen(false) : show()}>
      {icon}{isSelect ? <span id={triggerId + "-value"} className={!selected ? styles.placeholder : undefined}>{selected?.label ?? placeholder}</span> : label}
      {isSelect && <svg className={styles.chevron} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>}
    </button>
    {name && <input type="hidden" name={name} value={value}/>}
    {error && <span id={triggerId + "-error"} className={styles.error} role="alert">{error}</span>}
    {open && <div ref={popup} id={listId} popover="manual" role={isSelect ? "listbox" : "menu"}
      aria-label={label} aria-activedescendant={!isSelect && options[active] ? listId + "-" + active : undefined}
      tabIndex={isSelect ? undefined : -1} className={styles.popup}>
      {options.map((option, index) => <div key={option.value} id={listId + "-" + index}
        role={isSelect ? "option" : "menuitem"} aria-selected={isSelect ? option.value === value : undefined}
        className={styles.option + (index === active ? " " + styles.active : "")}
        onMouseEnter={() => setActive(index)}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(index)}>
        <span>{option.label}</span>
        {isSelect && option.value === value && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>}
      </div>)}
    </div>}
  </div>;
}
