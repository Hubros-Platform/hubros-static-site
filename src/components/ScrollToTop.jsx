import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'

// Troca de página começa no topo; com âncora (/#hosts, /#spaces), começa nela.
export default function ScrollToTop() {
    const { pathname, hash } = useLocation()

    // antes de pintar e antes de as páginas medirem o que está na tela (senão medem na rolagem antiga)
    useLayoutEffect(() => {
        const target = hash && document.getElementById(decodeURIComponent(hash.slice(1)))
        if (target) target.scrollIntoView({ behavior: 'instant' })
        else window.scrollTo({ top: 0, behavior: 'instant' })
    }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps

    return null
}
