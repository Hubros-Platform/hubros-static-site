import { cloneElement } from 'react'

// Campo com rótulo, dica e erro ligados por aria (mesmo padrão do cadastro de espaço).
export default function Field({ id, label, error, optional, hint, className = '', children }) {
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
