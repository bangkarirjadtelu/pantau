import {
  type ButtonHTMLAttributes,
  type ChangeEvent,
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
import { createPortal } from "react-dom"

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
    chevronLeft: <path d="m15 18-6-6 6-6" />,
    calendar: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2.5" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </>
    ),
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

const DP_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
]

const DP_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
]

const DP_WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]

function pad2(n: number): string {
  return String(n).padStart(2, "0")
}

function parseDateParts(raw: string): {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
} | null {
  const m = raw.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/,
  )
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2]) - 1
  const day = Number(m[3])
  const hour = m[4] !== undefined ? Number(m[4]) : 0
  const minute = m[5] !== undefined ? Number(m[5]) : 0
  const second = m[6] !== undefined ? Number(m[6]) : 0
  if (month < 0 || month > 11 || day < 1 || day > 31) return null
  return { year, month, day, hour, minute, second }
}

function formatDisplayDate(raw: string, includeTime: boolean, showSeconds: boolean): string {
  const p = parseDateParts(raw)
  if (!p) return ""
  const datePart = `${p.day} ${DP_MONTHS_SHORT[p.month]} ${p.year}`
  if (!includeTime) return datePart
  const timePart = showSeconds
    ? `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`
    : `${pad2(p.hour)}:${pad2(p.minute)}`
  return `${datePart}, ${timePart}`
}

export function DatePickerField({
  value,
  defaultValue,
  onChange,
  name,
  required,
  disabled,
  readOnly,
  placeholder,
  title,
  step,
  mode = "date",
  compact = false,
  className = "",
  id,
  "aria-label": ariaLabel,
}: {
  value?: string | number | readonly string[]
  defaultValue?: string | number | readonly string[]
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void
  name?: string
  required?: boolean
  disabled?: boolean
  readOnly?: boolean
  placeholder?: string
  title?: string
  step?: string | number
  mode?: "date" | "datetime"
  compact?: boolean
  className?: string
  id?: string
  "aria-label"?: string
}) {
  const includeTime = mode === "datetime"
  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = useState<string>(() =>
    defaultValue !== undefined ? String(defaultValue) : "",
  )
  const currentValue = isControlled ? String(value ?? "") : internalValue

  const showSeconds =
    includeTime && (String(step || "") === "1" || currentValue.length >= 19)

  const parsed = useMemo(() => parseDateParts(currentValue), [currentValue])

  const today = useMemo(() => new Date(), [])
  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState<number>(
    () => parsed?.year ?? today.getFullYear(),
  )
  const [viewMonth, setViewMonth] = useState<number>(
    () => parsed?.month ?? today.getMonth(),
  )
  const [viewMode, setViewMode] = useState<"days" | "months" | "years">("days")
  const [yearStart, setYearStart] = useState<number>(
    () => Math.floor((parsed?.year ?? today.getFullYear()) / 12) * 12,
  )
  const [pos, setPos] = useState<{ top: number; left: number; ready: boolean }>({
    top: 0,
    left: 0,
    ready: false,
  })

  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const isBlocked = Boolean(disabled || readOnly)

  useEffect(() => {
    if (open) {
      setViewMode("days")
      const baseYear = parsed?.year ?? today.getFullYear()
      setViewYear(baseYear)
      setViewMonth(parsed?.month ?? today.getMonth())
      setYearStart(Math.floor(baseYear / 12) * 12)
    }
  }, [open])

  const updatePopoverPosition = () => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    const popW = 238
    const popH = includeTime ? 315 : 268
    const pad = 12
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < popH && rect.top > popH
    const top = openUp
      ? Math.max(pad, rect.top - popH - 6)
      : Math.min(window.innerHeight - popH - pad, rect.bottom + 6)
    const left = Math.max(
      pad,
      Math.min(rect.left, window.innerWidth - popW - pad),
    )
    setPos({ top, left, ready: true })
  }

  useEffect(() => {
    if (!open) return
    updatePopoverPosition()
    const onResizeOrScroll = () => updatePopoverPosition()
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return
      }
      setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("resize", onResizeOrScroll)
    window.addEventListener("scroll", onResizeOrScroll, true)
    document.addEventListener("mousedown", onMouseDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("resize", onResizeOrScroll)
      window.removeEventListener("scroll", onResizeOrScroll, true)
      document.removeEventListener("mousedown", onMouseDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open, includeTime])

  const emitChange = (nextVal: string) => {
    if (!isControlled) {
      setInternalValue(nextVal)
    }
    if (onChange) {
      const syntheticEvent = {
        target: { value: nextVal, name: name || "" },
        currentTarget: { value: nextVal, name: name || "" },
      } as ChangeEvent<HTMLInputElement>
      onChange(syntheticEvent)
    }
  }

  const buildValue = (
    y: number,
    m: number,
    d: number,
    hh: number,
    mm: number,
    ss: number,
  ) => {
    const dateStr = `${y}-${pad2(m + 1)}-${pad2(d)}`
    if (!includeTime) return dateStr
    return showSeconds
      ? `${dateStr}T${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`
      : `${dateStr}T${pad2(hh)}:${pad2(mm)}`
  }

  const handleSelectDay = (y: number, m: number, d: number) => {
    const now = new Date()
    const hh = parsed ? parsed.hour : now.getHours()
    const mm = parsed ? parsed.minute : now.getMinutes()
    const ss = parsed ? parsed.second : now.getSeconds()
    emitChange(buildValue(y, m, d, hh, mm, ss))
    setViewYear(y)
    setViewMonth(m)
    if (!includeTime) {
      setOpen(false)
    }
  }

  const handleTimePartChange = (part: "hour" | "minute" | "second", val: number) => {
    const now = new Date()
    const base = parsed ?? {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
      hour: now.getHours(),
      minute: now.getMinutes(),
      second: now.getSeconds(),
    }
    const next = { ...base, [part]: val }
    emitChange(
      buildValue(
        next.year,
        next.month,
        next.day,
        next.hour,
        next.minute,
        next.second,
      ),
    )
  }

  const handleToday = () => {
    const now = new Date()
    const nextVal = buildValue(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      now.getHours(),
      now.getMinutes(),
      now.getSeconds(),
    )
    emitChange(nextVal)
    setViewYear(now.getFullYear())
    setViewMonth(now.getMonth())
    if (!includeTime) setOpen(false)
  }

  const handlePrevNav = () => {
    if (viewMode === "years") {
      setYearStart((y) => y - 12)
    } else if (viewMode === "months") {
      setViewYear((y) => y - 1)
    } else if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextNav = () => {
    if (viewMode === "years") {
      setYearStart((y) => y + 12)
    } else if (viewMode === "months") {
      setViewYear((y) => y + 1)
    } else if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const yearGrid = useMemo(
    () => Array.from({ length: 12 }, (_, idx) => yearStart + idx),
    [yearStart],
  )

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1)
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate()

    const cells: {
      year: number
      month: number
      day: number
      outside: boolean
    }[] = []

    for (let i = startOffset - 1; i >= 0; i--) {
      const m = viewMonth === 0 ? 11 : viewMonth - 1
      const y = viewMonth === 0 ? viewYear - 1 : viewYear
      cells.push({ year: y, month: m, day: daysInPrevMonth - i, outside: true })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ year: viewYear, month: viewMonth, day: d, outside: false })
    }
    const remaining = 42 - cells.length
    for (let d = 1; d <= remaining; d++) {
      const m = viewMonth === 11 ? 0 : viewMonth + 1
      const y = viewMonth === 11 ? viewYear + 1 : viewYear
      cells.push({ year: y, month: m, day: d, outside: true })
    }
    return cells
  }, [viewYear, viewMonth])

  const displayStr = formatDisplayDate(currentValue, includeTime, showSeconds)
  const fallbackPlaceholder =
    placeholder || (compact ? "Pilih tanggal" : includeTime ? "Pilih tanggal & waktu..." : "Pilih tanggal...")

  const activeHour = parsed ? parsed.hour : today.getHours()
  const activeMinute = parsed ? parsed.minute : today.getMinutes()
  const activeSecond = parsed ? parsed.second : today.getSeconds()

  return (
    <div
      className={`dp-wrap ${compact ? "dp-compact" : "dp-form"} ${
        isBlocked ? "dp-disabled" : ""
      } ${className}`}
      id={id}
    >
      <input
        tabIndex={-1}
        aria-hidden="true"
        name={name}
        value={currentValue}
        required={required}
        disabled={disabled}
        onChange={() => {}}
        className="dp-hidden-input"
      />
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        title={title}
        aria-label={ariaLabel || title}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`dp-trigger ${open ? "is-open" : ""} ${
          !displayStr ? "is-empty" : ""
        }`}
        onClick={() => {
          if (!isBlocked) setOpen((v) => !v)
        }}
      >
        <span className="dp-trigger-icon">
          <Icon name="calendar" size={compact ? 12 : 14} />
        </span>
        <span className="dp-trigger-text">
          {displayStr || fallbackPlaceholder}
        </span>
        {currentValue && !isBlocked && (!required || compact) && (
          <span
            role="button"
            tabIndex={-1}
            className="dp-clear-inline"
            title="Hapus tanggal"
            onClick={(e) => {
              e.stopPropagation()
              emitChange("")
            }}
          >
            <Icon name="x" size={compact ? 11 : 12} />
          </span>
        )}
      </button>

      {open &&
        pos.ready &&
        createPortal(
          <div
            ref={popoverRef}
            className="dp-popover"
            role="dialog"
            aria-label="Pemilih Tanggal"
            style={{ top: pos.top, left: pos.left }}
          >
            <div className="dp-header">
              <button
                type="button"
                className="dp-nav-btn"
                onClick={handlePrevNav}
                aria-label="Sebelumnya"
              >
                <Icon name="chevronLeft" size={12} />
              </button>

              <div className="dp-header-selects">
                <button
                  type="button"
                  className={`dp-head-pill ${viewMode === "months" ? "is-active" : ""}`}
                  onClick={() =>
                    setViewMode((m) => (m === "months" ? "days" : "months"))
                  }
                >
                  <span>{DP_MONTHS[viewMonth]}</span>
                  <Icon name="down" size={10} />
                </button>
                <button
                  type="button"
                  className={`dp-head-pill ${viewMode === "years" ? "is-active" : ""}`}
                  onClick={() => {
                    setYearStart(Math.floor(viewYear / 12) * 12)
                    setViewMode((m) => (m === "years" ? "days" : "years"))
                  }}
                >
                  <span>{viewYear}</span>
                  <Icon name="down" size={10} />
                </button>
              </div>

              <button
                type="button"
                className="dp-nav-btn"
                onClick={handleNextNav}
                aria-label="Berikutnya"
              >
                <Icon name="chevron" size={12} />
              </button>
            </div>

            {viewMode === "days" && (
              <>
                <div className="dp-weekdays">
                  {DP_WEEKDAYS.map((wd) => (
                    <span key={wd} className="dp-weekday">
                      {wd}
                    </span>
                  ))}
                </div>

                <div className="dp-grid">
                  {calendarDays.map((cell) => {
                    const isToday =
                      cell.year === today.getFullYear() &&
                      cell.month === today.getMonth() &&
                      cell.day === today.getDate()
                    const isSelected =
                      Boolean(parsed) &&
                      parsed!.year === cell.year &&
                      parsed!.month === cell.month &&
                      parsed!.day === cell.day

                    return (
                      <button
                        key={`${cell.year}-${cell.month}-${cell.day}`}
                        type="button"
                        className={`dp-day ${cell.outside ? "is-outside" : ""} ${
                          isToday ? "is-today" : ""
                        } ${isSelected ? "is-selected" : ""}`}
                        onClick={() =>
                          handleSelectDay(cell.year, cell.month, cell.day)
                        }
                      >
                        {cell.day}
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            {viewMode === "months" && (
              <div className="dp-subgrid">
                {DP_MONTHS_SHORT.map((mLabel, mIdx) => {
                  const isCurrentMonth =
                    viewYear === today.getFullYear() && mIdx === today.getMonth()
                  const isSelectedMonth =
                    Boolean(parsed) &&
                    parsed!.year === viewYear &&
                    parsed!.month === mIdx
                  return (
                    <button
                      key={mLabel}
                      type="button"
                      className={`dp-subgrid-item ${
                        isCurrentMonth ? "is-today" : ""
                      } ${isSelectedMonth ? "is-selected" : ""}`}
                      onClick={() => {
                        setViewMonth(mIdx)
                        setViewMode("days")
                      }}
                    >
                      {mLabel}
                    </button>
                  )
                })}
              </div>
            )}

            {viewMode === "years" && (
              <div className="dp-subgrid">
                {yearGrid.map((yr) => {
                  const isCurrentYear = yr === today.getFullYear()
                  const isSelectedYear = Boolean(parsed) && parsed!.year === yr
                  return (
                    <button
                      key={yr}
                      type="button"
                      className={`dp-subgrid-item ${
                        isCurrentYear ? "is-today" : ""
                      } ${isSelectedYear ? "is-selected" : ""}`}
                      onClick={() => {
                        setViewYear(yr)
                        setViewMode("months")
                      }}
                    >
                      {yr}
                    </button>
                  )
                })}
              </div>
            )}

            {includeTime && (
              <div className="dp-time-bar">
                <span className="dp-time-label">
                  <Icon name="clock" size={12} />
                  <span>Waktu</span>
                </span>
                <div className="dp-time-controls">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    className="dp-time-num"
                    aria-label="Jam"
                    value={pad2(activeHour)}
                    onFocus={(e) => e.currentTarget.select()}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp") {
                        e.preventDefault()
                        handleTimePartChange("hour", (activeHour + 1) % 24)
                      } else if (e.key === "ArrowDown") {
                        e.preventDefault()
                        handleTimePartChange("hour", (activeHour + 23) % 24)
                      }
                    }}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(-2)
                      const n = digits ? Math.min(23, Number(digits)) : 0
                      handleTimePartChange("hour", n)
                    }}
                  />
                  <span className="dp-time-colon">:</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    className="dp-time-num"
                    aria-label="Menit"
                    value={pad2(activeMinute)}
                    onFocus={(e) => e.currentTarget.select()}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp") {
                        e.preventDefault()
                        handleTimePartChange("minute", (activeMinute + 1) % 60)
                      } else if (e.key === "ArrowDown") {
                        e.preventDefault()
                        handleTimePartChange("minute", (activeMinute + 59) % 60)
                      }
                    }}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(-2)
                      const n = digits ? Math.min(59, Number(digits)) : 0
                      handleTimePartChange("minute", n)
                    }}
                  />
                  {showSeconds && (
                    <>
                      <span className="dp-time-colon">:</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        className="dp-time-num"
                        aria-label="Detik"
                        value={pad2(activeSecond)}
                        onFocus={(e) => e.currentTarget.select()}
                        onKeyDown={(e) => {
                          if (e.key === "ArrowUp") {
                            e.preventDefault()
                            handleTimePartChange("second", (activeSecond + 1) % 60)
                          } else if (e.key === "ArrowDown") {
                            e.preventDefault()
                            handleTimePartChange("second", (activeSecond + 59) % 60)
                          }
                        }}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "").slice(-2)
                          const n = digits ? Math.min(59, Number(digits)) : 0
                          handleTimePartChange("second", n)
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="dp-footer">
              <button
                type="button"
                className="dp-foot-btn dp-foot-clear"
                onClick={() => {
                  emitChange("")
                  setOpen(false)
                }}
              >
                Kosongkan
              </button>
              <div className="dp-foot-right">
                <button
                  type="button"
                  className="dp-foot-btn dp-foot-today"
                  onClick={handleToday}
                >
                  {includeTime ? "Sekarang" : "Hari Ini"}
                </button>
                {includeTime && (
                  <button
                    type="button"
                    className="dp-foot-btn dp-foot-done"
                    onClick={() => setOpen(false)}
                  >
                    Selesai
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  if (props.type === "date" || props.type === "datetime-local") {
    return (
      <DatePickerField
        value={props.value}
        defaultValue={props.defaultValue}
        onChange={props.onChange}
        name={props.name}
        required={props.required}
        disabled={props.disabled}
        readOnly={props.readOnly}
        placeholder={props.placeholder}
        title={props.title}
        step={props.step}
        mode={props.type === "datetime-local" ? "datetime" : "date"}
        className={props.className}
        id={props.id}
        aria-label={props["aria-label"]}
      />
    )
  }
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

export function MultiSearchableSelect({
  values,
  onChange,
  options,
  placeholder = "Cari & pilih satu atau banyak pegawai...",
  disabled,
  className = "",
  onQuickCreate,
}: {
  values: string[]
  onChange: (nextValues: string[]) => void
  options: SearchOption[]
  placeholder?: string
  disabled?: boolean
  className?: string
  onQuickCreate?: (input: {
    nama: string
    nip: string
    loker: string
    unit: string
  }) => string | null
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [showAddForm, setShowAddForm] = useState(false)
  const [newNama, setNewNama] = useState("")
  const [newNip, setNewNip] = useState("")
  const [newLoker, setNewLoker] = useState("")
  const [newUnit, setNewUnit] = useState("")
  const [pos, setPos] = useState<{
    top: number
    left: number
    width: number
    ready: boolean
  }>({ top: 0, left: 0, width: 320, ready: false })

  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const selectedSet = useMemo(() => new Set(values), [values])
  const selectedOptions = useMemo(
    () =>
      values
        .map((v) => options.find((o) => o.value === v))
        .filter((o): o is SearchOption => Boolean(o)),
    [values, options],
  )

  const q = query.trim().toLowerCase()
  const filtered = useMemo(
    () =>
      options.filter(
        (o) =>
          o.label.toLowerCase().includes(q) ||
          (o.sublabel && o.sublabel.toLowerCase().includes(q)),
      ),
    [options, q],
  )

  const updatePos = () => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    const width = Math.max(290, rect.width)
    const popH = 310
    const pad = 12
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < popH && rect.top > popH
    const top = openUp
      ? Math.max(pad, rect.top - popH - 6)
      : Math.min(window.innerHeight - popH - pad, rect.bottom + 6)
    const left = Math.max(pad, Math.min(rect.left, window.innerWidth - width - pad))
    setPos({ top, left, width, ready: true })
  }

  useEffect(() => {
    if (!open) return
    updatePos()
    setTimeout(() => searchRef.current?.focus(), 30)
    const onResizeOrScroll = () => updatePos()
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return
      }
      setOpen(false)
      setShowAddForm(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
        setShowAddForm(false)
      }
    }
    window.addEventListener("resize", onResizeOrScroll)
    window.addEventListener("scroll", onResizeOrScroll, true)
    document.addEventListener("mousedown", onMouseDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("resize", onResizeOrScroll)
      window.removeEventListener("scroll", onResizeOrScroll, true)
      document.removeEventListener("mousedown", onMouseDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  const toggleVal = (val: string) => {
    if (selectedSet.has(val)) {
      onChange(values.filter((v) => v !== val))
    } else {
      onChange([...values, val])
    }
  }

  const handleSelectFiltered = () => {
    const next = [...values]
    for (const opt of filtered) {
      if (!selectedSet.has(opt.value)) {
        next.push(opt.value)
      }
    }
    onChange(next)
  }

  const handleQuickCreateSubmit = () => {
    if (!onQuickCreate || !newNama.trim() || !newNip.trim()) return
    const createdId = onQuickCreate({
      nama: newNama.trim(),
      nip: newNip.trim(),
      loker: newLoker.trim() || "Direktorat SDM",
      unit: newUnit.trim() || "Telkom University",
    })
    if (createdId) {
      if (!selectedSet.has(createdId)) {
        onChange([...values, createdId])
      }
      setNewNama("")
      setNewNip("")
      setNewLoker("")
      setNewUnit("")
      setShowAddForm(false)
    }
  }

  return (
    <div className={`multi-select ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        className={`searchable-select-trigger ${open ? "is-open" : ""} ${
          disabled ? "disabled" : ""
        }`}
        onClick={() => !disabled && setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="searchable-select-label">
          {selectedOptions.length === 0 ? (
            <span className="placeholder">{placeholder}</span>
          ) : selectedOptions.length === 1 ? (
            <span>
              <strong>{selectedOptions[0].label}</strong>
              {selectedOptions[0].sublabel && (
                <small>{selectedOptions[0].sublabel}</small>
              )}
            </span>
          ) : (
            <span>
              <strong>{selectedOptions.length} pegawai dipilih</strong>
              <small>
                {selectedOptions
                  .slice(0, 3)
                  .map((o) => o.label)
                  .join(", ")}
                {selectedOptions.length > 3
                  ? ` +${selectedOptions.length - 3} lainnya`
                  : ""}
              </small>
            </span>
          )}
        </span>
        <span className="searchable-select-arrow">
          <Icon name="down" size={13} />
        </span>
      </button>

      {selectedOptions.length > 0 && (
        <div className="multi-select-chips-wrap">
          <div className="multi-select-chips-head">
            <span>{selectedOptions.length} pegawai tercantum</span>
            {!disabled && selectedOptions.length > 1 && (
              <button
                type="button"
                className="multi-select-clear-all"
                onClick={() => onChange([])}
              >
                Hapus Semua
              </button>
            )}
          </div>
          <div className="multi-select-chips">
            {selectedOptions.map((opt) => (
              <span key={opt.value} className="multi-select-chip">
                <span className="multi-select-chip-text">
                  <strong>{opt.label}</strong>
                  {opt.sublabel && <small>{opt.sublabel.split(" · ")[0]}</small>}
                </span>
                {!disabled && (
                  <button
                    type="button"
                    aria-label={`Hapus ${opt.label}`}
                    onClick={() => toggleVal(opt.value)}
                  >
                    <Icon name="x" size={11} />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {open &&
        pos.ready &&
        createPortal(
          <div
            ref={popoverRef}
            className="multi-select-popover"
            style={{ top: pos.top, left: pos.left, width: pos.width }}
            role="listbox"
            aria-multiselectable="true"
          >
            <div className="searchable-select-search">
              <Icon name="search" size={13} />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama atau NIP pegawai..."
              />
              {query && (
                <button
                  type="button"
                  className="clear-btn"
                  onClick={() => {
                    setQuery("")
                    searchRef.current?.focus()
                  }}
                >
                  <Icon name="x" size={12} />
                </button>
              )}
            </div>

            <div className="multi-select-actions-bar">
              <span>{values.length} dipilih</span>
              <div style={{ display: "inline-flex", gap: "8px", alignItems: "center" }}>
                {filtered.length > 0 && (
                  <button
                    type="button"
                    className="multi-select-bar-btn"
                    onClick={handleSelectFiltered}
                  >
                    Pilih Semua ({filtered.length})
                  </button>
                )}
                {values.length > 0 && (
                  <button
                    type="button"
                    className="multi-select-bar-btn muted"
                    onClick={() => onChange([])}
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  className="multi-select-bar-done"
                  onClick={() => {
                    setOpen(false)
                    setShowAddForm(false)
                  }}
                >
                  Selesai
                </button>
              </div>
            </div>

            <div className="searchable-select-list" style={{ maxHeight: "190px" }}>
              {filtered.length > 0 ? (
                filtered.map((opt) => {
                  const checked = selectedSet.has(opt.value)
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`multi-select-option ${checked ? "is-checked" : ""}`}
                      onClick={() => toggleVal(opt.value)}
                    >
                      <span className={`multi-select-box ${checked ? "checked" : ""}`}>
                        {checked && <Icon name="check" size={11} />}
                      </span>
                      <span className="multi-select-opt-text">
                        <strong>{opt.label}</strong>
                        {opt.sublabel && <small>{opt.sublabel}</small>}
                      </span>
                    </button>
                  )
                })
              ) : (
                <div className="searchable-select-empty">
                  Pegawai tidak ditemukan.
                </div>
              )}
            </div>

            {onQuickCreate && (
              <div className="multi-select-quickadd">
                {!showAddForm ? (
                  <button
                    type="button"
                    className="multi-select-quickadd-btn"
                    onClick={() => {
                      setNewNama(query.trim())
                      setShowAddForm(true)
                    }}
                  >
                    <Icon name="plus" size={12} />
                    <span>Tambah Pegawai Baru ke Master</span>
                  </button>
                ) : (
                  <div className="multi-select-quickadd-form">
                    <div className="multi-select-quickadd-grid">
                      <input
                        className="input"
                        placeholder="Nama lengkap *"
                        value={newNama}
                        onChange={(e) => setNewNama(e.target.value)}
                      />
                      <input
                        className="input"
                        placeholder="NIP *"
                        value={newNip}
                        onChange={(e) => setNewNip(e.target.value)}
                      />
                      <input
                        className="input"
                        placeholder="Loker / Bagian"
                        value={newLoker}
                        onChange={(e) => setNewLoker(e.target.value)}
                      />
                      <input
                        className="input"
                        placeholder="Unit / Fakultas"
                        value={newUnit}
                        onChange={(e) => setNewUnit(e.target.value)}
                      />
                    </div>
                    <div className="multi-select-quickadd-actions">
                      <button
                        type="button"
                        className="multi-select-bar-btn muted"
                        onClick={() => setShowAddForm(false)}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        className="multi-select-bar-done"
                        disabled={!newNama.trim() || !newNip.trim()}
                        onClick={handleQuickCreateSubmit}
                      >
                        Simpan &amp; Pilih
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}

