import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  Children,
  type InputHTMLAttributes,
  isValidElement,
  type ReactNode,
  type TextareaHTMLAttributes,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </>
    ),
    file: (
      <>
        <path d="M6 2h8l4 4v16H6z" />
        <path d="M14 2v5h5M9 12h6M9 16h6" />
      </>
    ),
    layers: (
      <>
        <path d="m12 2 9 5-9 5-9-5z" />
        <path d="m3 12 9 5 9-5M3 17l9 5 9-5" />
      </>
    ),
    inbox: (
      <>
        <path d="M4 4h16v16H4z" />
        <path d="M4 14h5l2 3h2l2-3h5" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    x: <path d="m6 6 12 12M18 6 6 18" />,
    eye: (
      <>
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    edit: (
      <>
        <path d="m4 16-1 5 5-1L20 8l-4-4z" />
        <path d="m14 6 4 4" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        <line x1="10" y1="11" x2="10" y2="17" />
        <line x1="14" y1="11" x2="14" y2="17" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    down: <path d="m6 9 6 6 6-6" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 22a8 8 0 0 1 16 0" />
      </>
    ),
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6l4 2" />
      </>
    ),
    alert: (
      <>
        <path d="M12 3 2 21h20z" />
        <path d="M12 9v5M12 18h.01" />
      </>
    ),
    database: (
      <>
        <ellipse cx="12" cy="5" rx="9" ry="3" />
        <path d="M3 5V19A9 3 0 0 0 21 19V5" />
        <path d="M3 12A9 3 0 0 0 21 12" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" />
      </>
    ),
    logout: <path d="M10 4H4v16h6M14 8l4 4-4 4M8 12h10" />,
    whatsapp: (
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    ),
  }
  return (
    <svg
      aria-hidden="true"
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name] ?? paths.file}
    </svg>
  )
}

export function Button({
  children,
  variant = "primary",
  icon,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger"
  icon?: string
}) {
  return (
    <button className={`btn btn-${variant}`} {...props}>
      {icon && <Icon name={icon} />}
      <span>{children}</span>
    </button>
  )
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string
  error?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {(error || hint) && (
        <span className={error ? "field-error" : "field-hint"}>
          {error || hint}
        </span>
      )}
    </label>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="input" {...props} />
}


export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className="input textarea" {...props} />
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode
  className?: string
}) {
  return <section className={`card ${className}`}>{children}</section>
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode
  tone?: "neutral" | "success" | "warning" | "info" | "danger" | "accent"
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className={`modal ${wide ? "modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <span className="eyebrow">FORMULIR</span>
            <h2>{title}</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Tutup dialog"
          >
            <Icon name="x" />
          </button>
        </header>
        {children}
      </section>
    </div>
  )
}

export function Empty({
  title = "Belum ada data",
  text = "Data akan muncul di sini setelah tersedia.",
}: {
  title?: string
  text?: string
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name="inbox" size={22} />
      </span>
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  )
}

export function Spinner() {
  return <span className="spinner" aria-label="Memuat" />
}


export type SearchOption = {
  value: string
  label: string
  sublabel?: string
  badge?: string
}

function getTextFromNode(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return ""
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(getTextFromNode).join("")
  if (isValidElement(node)) return getTextFromNode((node.props as any).children)
  return ""
}

function extractOptionsFromChildren(children: ReactNode): SearchOption[] {
  const result: SearchOption[] = []

  function walk(node: ReactNode) {
    if (!node) return
    Children.forEach(node, (child) => {
      if (!isValidElement(child)) return
      if (child.type === "option") {
        const p = child.props as any
        const val =
          p.value !== undefined ? String(p.value) : getTextFromNode(p.children)
        const label =
          p.children !== undefined ? getTextFromNode(p.children) : val
        result.push({ value: val, label: label || val })
      } else if ((child.props as any)?.children) {
        walk((child.props as any).children)
      }
    })
  }

  walk(children)
  return result
}

type DropdownCoreProps = {
  value?: string | number
  defaultValue?: string | number
  onSelect: (value: string) => void
  options: SearchOption[]
  placeholder?: string
  name?: string
  required?: boolean
  disabled?: boolean
  className?: string
  style?: CSSProperties
  id?: string
}

function DropdownCore({
  value,
  defaultValue,
  onSelect,
  options,
  placeholder = "Pilih pilihan...",
  name,
  required,
  disabled,
  className = "",
  style,
  id,
}: DropdownCoreProps) {
  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = useState<string>(() => {
    if (value !== undefined) return String(value)
    if (defaultValue !== undefined) return String(defaultValue)
    if (options.length > 0) return String(options[0].value)
    return ""
  })

  useEffect(() => {
    if (!isControlled && defaultValue !== undefined) {
      setInternalValue(String(defaultValue))
    }
  }, [defaultValue, isControlled])

  const currentValue = isControlled ? String(value) : internalValue

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [dropUp, setDropUp] = useState(false)
  const [alignRight, setAlignRight] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Find selected option
  const selected = options.find((o) => String(o.value) === currentValue)

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  // Auto focus search input & adjust positioning
  useEffect(() => {
    if (open) {
      setQuery("")
      setTimeout(() => inputRef.current?.focus(), 40)

      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        const spaceBelow = window.innerHeight - rect.bottom
        setDropUp(spaceBelow < 250 && rect.top > 250)
        setAlignRight(rect.left + 300 > window.innerWidth)
      }
    }
  }, [open])

  // Filtered options based on search query
  const q = query.trim().toLowerCase()
  const filtered = options.filter(
    (o) =>
      o.label.toLowerCase().includes(q) ||
      (o.sublabel && o.sublabel.toLowerCase().includes(q)),
  )

  const handleItemClick = (val: string) => {
    if (!isControlled) {
      setInternalValue(val)
    }
    setOpen(false)
    setQuery("")
    onSelect(val)
  }

  return (
    <div
      className={`searchable-select ${className}`}
      style={style}
      ref={containerRef}
      id={id}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false)
      }}
    >
      {name && (
        <input
          type="hidden"
          name={name}
          value={currentValue}
          required={required}
          disabled={disabled}
        />
      )}
      <button
        type="button"
        className={`searchable-select-trigger ${open ? "is-open" : ""} ${
          disabled ? "disabled" : ""
        }`}
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="searchable-select-label">
          {selected ? (
            selected.sublabel ? (
              <span>
                <strong>{selected.label}</strong>
                <small>{selected.sublabel}</small>
              </span>
            ) : (
              <span>{selected.label}</span>
            )
          ) : (
            <span className="placeholder">{placeholder}</span>
          )}
        </span>
        <span className="searchable-select-arrow">
          <Icon name="down" size={13} />
        </span>
      </button>

      {open && (
        <div
          className={`searchable-select-dropdown ${dropUp ? "drop-up" : ""} ${
            alignRight ? "align-right" : ""
          }`}
          role="listbox"
        >
          <div className="searchable-select-search">
            <Icon name="search" size={13} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari pilihan..."
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setOpen(false)
                } else if (e.key === "Enter") {
                  e.preventDefault()
                  if (filtered.length > 0) {
                    handleItemClick(filtered[0].value)
                  }
                }
              }}
            />
            {query && (
              <button
                type="button"
                className="clear-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  setQuery("")
                  inputRef.current?.focus()
                }}
                aria-label="Hapus pencarian"
              >
                <Icon name="x" size={12} />
              </button>
            )}
          </div>

          <div className="searchable-select-list">
            {filtered.length > 0 ? (
              filtered.map((opt, idx) => {
                const isSelected = String(opt.value) === currentValue
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`searchable-select-item ${
                      isSelected ? "active" : ""
                    }`}
                    onClick={() => handleItemClick(opt.value)}
                  >
                    <div className="item-text">
                      <strong>{opt.label}</strong>
                      {opt.sublabel && <small>{opt.sublabel}</small>}
                    </div>
                    {opt.badge && <Badge tone="neutral">{opt.badge}</Badge>}
                    {isSelected && (
                      <Icon name="check" size={13} className="check-icon" />
                    )}
                  </button>
                )
              })
            ) : (
              <div className="searchable-select-empty">
                <Icon name="search" size={13} />
                <span>Tidak ada pilihan yang cocok</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export type SelectProps = {
  value?: string | number
  defaultValue?: string | number
  onChange?: (e: {
    target: { value: string; name?: string; id?: string }
    currentTarget: { value: string; name?: string; id?: string }
  }) => void
  options?: (SearchOption | string)[]
  children?: ReactNode
  placeholder?: string
  name?: string
  required?: boolean
  disabled?: boolean
  className?: string
  style?: CSSProperties
  id?: string
}

export function Select({
  value,
  defaultValue,
  onChange,
  options,
  children,
  placeholder,
  name,
  required,
  disabled,
  className,
  style,
  id,
}: SelectProps) {
  const parsedOptions: SearchOption[] = useMemo(() => {
    if (options && options.length > 0) {
      return options.map((opt) =>
        typeof opt === "string" ? { value: opt, label: opt } : opt,
      )
    }
    if (children) {
      return extractOptionsFromChildren(children)
    }
    return []
  }, [options, children])

  const handleSelect = (selectedVal: string) => {
    if (onChange) {
      onChange({
        target: { value: selectedVal, name: name || "", id: id || "" },
        currentTarget: { value: selectedVal, name: name || "", id: id || "" },
      })
    }
  }

  return (
    <DropdownCore
      value={value}
      defaultValue={defaultValue}
      onSelect={handleSelect}
      options={parsedOptions}
      placeholder={placeholder}
      name={name}
      required={required}
      disabled={disabled}
      className={className}
      style={style}
      id={id}
    />
  )
}

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Pilih atau cari...",
  name,
  required,
  disabled,
  className,
  style,
  id,
}: {
  value: string
  onChange: (val: string) => void
  options: SearchOption[]
  placeholder?: string
  name?: string
  required?: boolean
  disabled?: boolean
  className?: string
  style?: CSSProperties
  id?: string
}) {
  return (
    <DropdownCore
      value={value}
      onSelect={onChange}
      options={options}
      placeholder={placeholder}
      name={name}
      required={required}
      disabled={disabled}
      className={className}
      style={style}
      id={id}
    />
  )
}

