import { useEffect, useRef, useId, type ReactNode } from "react";
import { X, Search, Inbox, ChevronDown, LoaderCircle } from "lucide-react";

import { label, initials } from "@/format";
export function Badge({
  value,
  children,
}: {
  value: string;
  children?: ReactNode;
}) {
  return (
    <span className={`badge badge-${value}`}>
      <span />
      {children || label(value)}
    </span>
  );
}
export function IconButton({
  children,
  label: onLabel,
  onClick,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="icon-button"
      aria-label={onLabel}
      title={onLabel}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
export function Modal({
  title,
  subtitle,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId(),
    closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    const handle = (event: Event) => {
      event.preventDefault();
      closeRef.current();
    };
    dialog?.addEventListener("cancel", handle);
    return () => {
      dialog?.removeEventListener("cancel", handle);
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? "modal-wide" : ""}`}
      aria-labelledby={id}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="modal-heading">
        <div>
          <h2 id={id}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <IconButton label="Cerrar" onClick={onClose}>
          <X size={20} />
        </IconButton>
      </div>
      {children}
    </dialog>
  );
}
export interface Field {
  name: string;
  label: string;
  type?: string;
  placeholder?: string;
  value?: string;
  required?: boolean;
  min?: string;
  options?: { value: string; label: string }[];
  hint?: string;
}
export function Fields({ fields }: { fields: Field[] }) {
  const base = useId();
  return (
    <div className="form-fields">
      {fields.map((f) => (
        <label
          className={f.type === "textarea" ? "field full" : "field"}
          key={f.name}
        >
          <span id={`${base}-${f.name}-label`}>{f.label}</span>
          {f.options ? (
            <div className="select-wrap">
              <select
                aria-labelledby={`${base}-${f.name}-label`}
                aria-describedby={f.hint ? `${base}-${f.name}-hint` : undefined}
                name={f.name}
                required={f.required !== false}
                defaultValue={f.value ?? ""}
              >
                <option value="" disabled>
                  Seleccionar
                </option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </div>
          ) : f.type === "textarea" ? (
            <textarea
              aria-labelledby={`${base}-${f.name}-label`}
              aria-describedby={f.hint ? `${base}-${f.name}-hint` : undefined}
              name={f.name}
              placeholder={f.placeholder}
              defaultValue={f.value}
              required={f.required !== false}
              rows={4}
              maxLength={4000}
            />
          ) : (
            <input
              aria-labelledby={`${base}-${f.name}-label`}
              aria-describedby={f.hint ? `${base}-${f.name}-hint` : undefined}
              name={f.name}
              type={f.type || "text"}
              placeholder={f.placeholder}
              defaultValue={f.value}
              required={f.required !== false}
              min={f.min}
              minLength={f.type === "password" ? 12 : undefined}
              maxLength={f.type === "password" ? 128 : 500}
              step={f.type === "number" ? "0.01" : undefined}
            />
          )}
          {f.hint && <small id={`${base}-${f.name}-hint`}>{f.hint}</small>}
        </label>
      ))}
    </div>
  );
}
export function Empty({
  title = "Todavía no hay registros",
  text = "Los registros aparecerán aquí cuando completes este paso.",
  action,
}: {
  title?: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Inbox size={25} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder = "Buscar...",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="search-box">
      <Search size={17} />
      <input
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
      {value && (
        <button aria-label="Limpiar búsqueda" onClick={() => onChange("")}>
          <X size={14} />
        </button>
      )}
    </label>
  );
}
export function Loading() {
  return (
    <div className="loading-state" role="status">
      <LoaderCircle className="spin" />
      <span>Cargando tu espacio…</span>
    </div>
  );
}
export function Avatar({ name, index = 0 }: { name: string; index?: number }) {
  return <span className={`avatar avatar-${index % 5}`}>{initials(name)}</span>;
}
