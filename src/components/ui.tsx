import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate } from "react-router";
import type { CategoryId } from "../../shared/constants.ts";
import { photoUrl } from "../api.ts";
import type { StatusLook, Tone } from "../lib/format.ts";
import { Icon, type IconName } from "./Icon.tsx";

// ---------- Button ----------

type Variant = "primary" | "secondary" | "quiet" | "danger" | "danger-quiet";

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> {
  variant?: Variant;
  block?: boolean;
  /** Shows a spinner and ignores taps: the answer to "did my tap register?" */
  busy?: boolean;
  disabled?: boolean;
  icon?: IconName;
}

export function Button({
  variant = "primary",
  block,
  busy,
  disabled,
  icon,
  children,
  onClick,
  type = "button",
  ...rest
}: ButtonProps) {
  const inactive = busy || disabled;
  return (
    <button
      {...rest}
      type={type}
      className={`btn btn-${variant}${block ? " btn-block" : ""}`}
      // aria-disabled (not disabled) keeps the button focusable, so keyboard
      // and screen-reader users are not thrown elsewhere while it is busy.
      aria-disabled={inactive || undefined}
      aria-busy={busy || undefined}
      onClick={(event) => {
        if (inactive) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
    >
      {busy ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} size={20} /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({
  to,
  variant = "primary",
  block,
  icon,
  children,
}: {
  to: string;
  variant?: Variant;
  block?: boolean;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={`btn btn-${variant}${block ? " btn-block" : ""}`}>
      {icon ? <Icon name={icon} size={20} /> : null}
      {children}
    </Link>
  );
}

// ---------- Status ----------

export function Pill({ look }: { look: StatusLook }) {
  return (
    <span className={`pill tone-${look.tone}`}>
      <Icon name={look.icon} size={16} />
      <span>{look.label}</span>
    </span>
  );
}

export function Note({ tone = "info", icon = "info", children }: { tone?: Tone; icon?: IconName; children: ReactNode }) {
  return (
    <div className={`note tone-${tone}`}>
      <Icon name={icon} size={20} />
      <div className="grow">{children}</div>
    </div>
  );
}

// ---------- Item picture ----------

export function Thumb({
  photoId,
  category,
  hero,
  alt = "",
}: {
  photoId: string | null;
  category: CategoryId;
  hero?: boolean;
  alt?: string;
}) {
  return (
    <div className={`thumb${hero ? " thumb-hero" : ""}${photoId ? "" : " thumb-empty"}`}>
      {photoId ? (
        <img src={photoUrl(photoId)} alt={alt} loading="lazy" />
      ) : (
        <Icon name={category} size={hero ? 44 : 28} />
      )}
    </div>
  );
}

// ---------- Screen furniture ----------

/** Goes back in history when there is one, otherwise to a sensible parent. */
export function useBack(fallback: string): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  return useCallback(() => {
    if (location.key !== "default") navigate(-1);
    else navigate(fallback, { replace: true });
  }, [navigate, location.key, fallback]);
}

export function TopBar({ title, fallback, end }: { title: string; fallback: string; end?: ReactNode }) {
  const back = useBack(fallback);
  return (
    <header className="topbar no-print">
      <button type="button" className="back" onClick={back}>
        <Icon name="chevron-left" size={22} />
        Back
      </button>
      <div className="topbar-title" aria-hidden="true">
        {title}
      </div>
      <div className="topbar-end">{end}</div>
    </header>
  );
}

export function FooterBar({ children }: { children: ReactNode }) {
  return (
    <div className="footer-bar no-print">
      <div className="footer-bar-inner">{children}</div>
    </div>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="state" role="status">
      <span className="spinner spinner-l" aria-hidden="true" />
      <p>{label}…</p>
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="stack" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="state">
      <div className="badge-icon">
        <Icon name={icon} size={30} />
      </div>
      <h2>{title}</h2>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state" role="alert">
      <div className="badge-icon">
        <Icon name="alert" size={30} />
      </div>
      <h2>That didn't load</h2>
      <p>{message}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

// ---------- Form field ----------

export function Field({
  label,
  hint,
  error,
  optional,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  /** Receives the ids to wire the control to its label, hint and error. */
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode;
}) {
  const id = useId();
  const described = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ");
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional ? <span className="muted" style={{ fontWeight: 400 }}> (optional)</span> : null}
      </label>
      {children({
        id,
        ...(described ? { "aria-describedby": described } : {}),
        ...(error ? { "aria-invalid": true as const } : {}),
      })}
      {hint && !error ? (
        <span className="hint" id={`${id}-hint`}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="error" id={`${id}-error`} role="alert">
          <Icon name="alert" size={16} />
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function Chips<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
  scroll,
  hideLegend,
}: {
  legend: string;
  name: string;
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
  scroll?: boolean;
  hideLegend?: boolean;
}) {
  return (
    <fieldset className="field">
      <legend className={hideLegend ? "sr-only" : undefined}>{legend}</legend>
      <div className={`chips${scroll ? " chips-scroll" : ""}`}>
        {options.map((option) => (
          <label className="chip" key={String(option.value)}>
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span>
              {option.icon ? <Icon name={option.icon} size={18} /> : null}
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count ? (
            <span className="count">
              {option.count}
              <span className="sr-only"> need your attention</span>
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

// ---------- Sheet ----------

/**
 * A modal sheet built on the native <dialog>: the browser traps focus inside
 * it, makes the page behind inert, closes it on Escape and returns focus to
 * the control that opened it.
 */
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose(); // tap on the dimmed backdrop
      }}
    >
      {open ? (
        <div className="sheet-body">
          <div className="sheet-head">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="icon-btn" onClick={onClose}>
              Close
            </button>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}

/** Asks before anything that cannot simply be undone. */
export function ConfirmSheet({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = "Keep it",
  danger,
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <p className="muted">{body}</p>
      <div className="stack">
        <Button variant={danger ? "danger" : "primary"} block busy={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button variant="secondary" block onClick={onClose}>
          {cancelLabel}
        </Button>
      </div>
    </Sheet>
  );
}

// ---------- Toasts ----------

interface Toast {
  id: number;
  message: string;
  error: boolean;
  action?: { label: string; to: string };
}

interface ToastApi {
  show: (message: string, options?: { error?: boolean; action?: Toast["action"] }) => void;
}

const ToastContext = createContext<ToastApi>({ show: () => undefined });

export const useToast = (): ToastApi => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  const value = useMemo<ToastApi>(
    () => ({
      show: (message, options = {}) => {
        const id = nextId.current++;
        setToasts((current) => [
          ...current.slice(-1), // at most two on screen
          { id, message, error: options.error ?? false, action: options.action },
        ]);
        // Long enough to read at ~250 words a minute, longer when there is something to act on.
        window.setTimeout(() => dismiss(id), options.error || options.action ? 8000 : 4500);
      },
    }),
    [dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts no-print" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast${toast.error ? " toast-error" : ""}`}>
            <Icon name={toast.error ? "alert" : "check-circle"} size={20} />
            <span className="grow">{toast.message}</span>
            {toast.action ? (
              <Link to={toast.action.to} onClick={() => dismiss(toast.id)}>
                {toast.action.label}
              </Link>
            ) : (
              <button type="button" onClick={() => dismiss(toast.id)} aria-label="Dismiss message">
                <Icon name="x" size={18} />
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
