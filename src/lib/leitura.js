// Ajuda a leitura a continuar no lugar certo nos formulários em etapas.
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Depois de tocar no botão principal, leva até o primeiro campo com erro. Devolve a função que desliga. */
export function irAoErro() {
    const onClick = (e) => {
        if (!e.target.closest?.('.hs-submit')) return
        setTimeout(() => {
            const error = document.querySelector('.hs-field-error, .hs-form-error')
            error?.parentElement.scrollIntoView({ block: 'center', behavior: still() ? 'instant' : 'smooth' })
        }, 80)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
}

/** Entrada suave do conteúdo novo quando a etapa ou a aba troca. */
export function entrar(selector) {
    if (still()) return
    document.querySelectorAll(selector).forEach((el) => el.animate?.(
        [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
        { duration: 450, easing: 'cubic-bezier(.2, .8, .2, 1)' },
    ))
}
