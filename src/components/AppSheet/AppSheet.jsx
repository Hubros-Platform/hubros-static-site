import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import logo from '../../assets/logo.png'
import './AppSheet.css'

// Folha "baixe o app" no celular. Momento: cookies já respondidos, um tempo de leitura e parte do
// conteúdo vista (aviso que cobre a página na chegada é penalizado pelo Google). Sempre dá para fechar.
const READING_MS = 12000
const AFTER_COOKIES_MS = 6000
const KEY = 'hubros_app_sheet_fechada'
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000
const PAGES = /^\/($|blog(\/|$)|sobre\/?$)/

const snoozed = () => {
    try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < SNOOZE_MS } catch { return false }
}
// enquanto o aviso de cookies não foi respondido, um aviso por vez
const answeredCookies = () => {
    try { return !!localStorage.getItem('hubros_cookie_consent') } catch { return true }
}

// home: depois de passar pelos espaços, e nunca sobre a chamada para hosts (não competir com o cadastro).
// blog e sobre: depois de metade da página.
const readEnough = () => {
    const spaces = document.querySelector('#spaces')
    if (!spaces) return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight / 2 && window.scrollY > window.innerHeight / 2
    const hosts = document.querySelector('#hosts')?.getBoundingClientRect()
    if (hosts && hosts.top < window.innerHeight && hosts.bottom > 0) return false
    return spaces.getBoundingClientRect().bottom < window.innerHeight
}

export default function AppSheet() {
    const { pathname } = useLocation()
    const [open, setOpen] = useState(false)
    const allowed = PAGES.test(pathname)

    useEffect(() => {
        setOpen(false)
        if (!allowed || snoozed() || !window.matchMedia('(max-width: 720px)').matches) return
        const arrived = Date.now()
        let answeredAt = answeredCookies() ? 0 : null
        const timer = setInterval(() => {
            if (!answeredCookies()) return
            answeredAt ??= Date.now()
            if (Date.now() - arrived < READING_MS || Date.now() - answeredAt < AFTER_COOKIES_MS || !readEnough()) return
            setOpen(true)
            clearInterval(timer)
        }, 500)
        return () => clearInterval(timer)
    }, [pathname, allowed])

    const close = () => {
        try { localStorage.setItem(KEY, String(Date.now())) } catch { /* sem armazenamento: fecha só agora */ }
        setOpen(false)
    }

    if (!allowed || !open) return null

    return (
        <aside className="appsheet" aria-labelledby="appsheet-title">
            <div className="appsheet__top">
                <img src={logo} width="64" height="64" alt="" />
                <p>Grátis para<br />iPhone e Android</p>
            </div>
            <h2 id="appsheet-title">Reserve pelo app da Hubros</h2>
            <p className="appsheet__text">Veja os espaços perto de você, escolha o horário e pague por PIX ou cartão.</p>
            <a className="appsheet__btn" href="/app" onClick={close}>Baixar o app</a>
            <button type="button" className="appsheet__later" onClick={close}>Continuar no site</button>
        </aside>
    )
}
