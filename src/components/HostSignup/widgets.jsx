import { cloneElement, useEffect, useRef, useState } from 'react'

// O erro fica ligado ao campo (aria-invalid + aria-describedby) para o leitor de tela anunciar.
export function Field({ id, label, error, optional, hint, className = '', children }) {
    const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined
    return (
        <div className={`hs-field ${className}`}>
            <label className="hs-label" htmlFor={id}>
                {label}{optional && <> <span className="hs-optional">(opcional)</span></>}
            </label>
            {cloneElement(children, { 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
            {hint && <div id={`${id}-hint`} className="hs-hint">{hint}</div>}
            {error && <p id={`${id}-error`} className="hs-field-error" role="alert">{error}</p>}
        </div>
    )
}

// Grupo de botões marcáveis. `common` = os que ficam à vista (o que está marcado nunca se esconde).
export function Chips({ label, options, selected, onToggle, common, error, className = '' }) {
    const [open, setOpen] = useState(false)
    const top = common ? options.filter((o) => common.includes(o.value)) : []
    const collapse = top.length > 0 && options.length - top.length > 1
    const ordered = collapse ? [...top, ...options.filter((o) => !common.includes(o.value))] : options
    const visible = ordered.filter((o) => !collapse || open || common.includes(o.value) || selected.includes(o.value))
    const hidden = ordered.length - visible.length
    return (
        <div className={`hs-field hs-center ${className}`} role="group" aria-label={label} aria-invalid={error ? true : undefined}>
            <span className="hs-label">{label}</span>
            <div className="hs-chips">
                {visible.map((o) => (
                    <button key={o.value} type="button" className="hs-chip" aria-pressed={selected.includes(o.value)} onClick={() => onToggle(o.value)}>
                        {o.label}
                    </button>
                ))}
            </div>
            {collapse && (open || hidden > 0) && (
                <button type="button" className="hs-link-button" aria-expanded={open} onClick={() => setOpen(!open)}>
                    {open ? 'Ver menos' : `Ver mais (${hidden})`}
                </button>
            )}
            {error && <p className="hs-field-error" role="alert">{error}</p>}
        </div>
    )
}

export function Segmented({ label, options, value, onChange, hint }) {
    return (
        <div className="hs-field" role="group" aria-label={label}>
            <span className="hs-label">{label}</span>
            <div className="hs-seg">
                {options.map((o) => (
                    <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
                ))}
            </div>
            {hint && <div className="hs-hint">{hint}</div>}
        </div>
    )
}

// Lista própria nas cores da marca (o <select> do navegador pinta de azul).
export function Dropdown({ id, label, value, options, onChange, error, placeholder = 'Selecione' }) {
    const [open, setOpen] = useState(false)
    const root = useRef(null)
    const current = options.find((o) => o.value === value)

    useEffect(() => {
        if (!open) return undefined
        const list = root.current.querySelector('[role=listbox]')
        const at = list.querySelector('[aria-selected=true]') || list.firstChild
        if (at) { list.scrollTop = at.offsetTop - 90; at.focus({ preventScroll: true }) }
        list.scrollIntoView({ block: 'nearest' })
        const outside = (e) => { if (!root.current.contains(e.target)) setOpen(false) }
        document.addEventListener('pointerdown', outside)
        return () => document.removeEventListener('pointerdown', outside)
    }, [open])

    const close = () => { setOpen(false); root.current.querySelector('button').focus() }
    const onKeyDown = (e) => {
        if (!open) return
        if (e.key === 'Escape') { e.preventDefault(); close() }
        const next = { ArrowDown: e.target.nextElementSibling, ArrowUp: e.target.previousElementSibling }[e.key]
        if (next !== undefined && e.target.role === 'option') { e.preventDefault(); next?.focus() }
    }

    return (
        <div className="hs-field" ref={root} onKeyDown={onKeyDown}>
            <span className="hs-label" id={`${id}-label`}>{label}</span>
            <div className="hs-dd">
                <button type="button" id={id} className="hs-input hs-ddb" aria-haspopup="listbox" aria-expanded={open}
                    aria-labelledby={`${id}-label ${id}`} aria-invalid={error ? true : undefined} onClick={() => setOpen(!open)}>
                    {current ? current.label : placeholder}
                </button>
                {open && (
                    <div className="hs-ddl" role="listbox" aria-labelledby={`${id}-label`}>
                        {options.map((o) => (
                            <button key={o.value} type="button" role="option" aria-selected={o.value === value}
                                onClick={() => { onChange(o.value); close() }}>{o.label}</button>
                        ))}
                    </div>
                )}
            </div>
            {error && <p className="hs-field-error" role="alert">{error}</p>}
        </div>
    )
}
