import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import StoreBadges from '../StoreBadges/StoreBadges'
import { api, detectPlatform, isFirstToday, normalizeCode, rememberCode } from '../../lib/affiliates'
import './Ambassador.css'

// hubros.com.br/a/<CODIGO>/: o link curto do embaixador. Conta a visita (sem dado pessoal), guarda o código
// no navegador e mostra como usar. Quem já tem o app abre direto nele pelo link universal; esta página é para
// quem ainda não tem o app (a atribuição de quem instala depende do código digitado).
export default function AmbassadorLanding() {
    const { code: raw } = useParams()
    const [params] = useSearchParams()
    const code = normalizeCode(raw)
    const [name, setName] = useState(null)   // null = ainda conferindo; '' = código sem nome/inválido
    const [copied, setCopied] = useState(false)

    useEffect(() => {
        if (!code) { setName(''); return }
        const store = typeof localStorage !== 'undefined' ? localStorage : null
        if (store) rememberCode(store, code)
        // Contagem da visita: nunca atrapalha a página.
        api('/affiliates/click', {
            method: 'POST',
            body: {
                code, source: 'web', platform: detectPlatform(navigator.userAgent),
                firstToday: store ? isFirstToday(store, code) : true,
                utm_source: params.get('utm_source') || undefined, utm_campaign: params.get('utm_campaign') || undefined,
            },
        }).catch(() => {})
        api(`/affiliates/code/${code}`).then((r) => setName(r?.name || '')).catch(() => setName(''))
    }, [code]) // eslint-disable-line react-hooks/exhaustive-deps

    const copy = async () => {
        try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch { /* sem permissão */ }
    }
    const valid = Boolean(code && name)

    return (
        <section className="am-landing">
            <Helmet>
                <title>{valid ? `${name} indica a Hubros` : 'Hubros | Espaços de trabalho'}</title>
                <meta name="robots" content="noindex, nofollow" />
            </Helmet>
            <div className="hs-card hs-card--narrow">
                <p className="home-label hs-head__label">Hubros</p>
                {name === null && <p className="hs-text" role="status">Carregando…</p>}
                {name !== null && (
                    <>
                        <h1>{valid ? `${name} indica a Hubros` : 'Encontre e reserve espaços de trabalho'}</h1>
                        <p className="hs-text">
                            {valid
                                ? 'Baixe o app e use o código abaixo ao criar a sua conta, antes da primeira reserva.'
                                : 'Baixe o app da Hubros e reserve coworking, salas e estúdios por hora ou dia.'}
                        </p>
                        {valid && (
                            <p style={{ marginTop: '1.25rem' }}>
                                <span className="am-code"><strong>{code}</strong>
                                    <button type="button" className="hs-link-button" onClick={copy}>{copied ? 'Copiado' : 'Copiar código'}</button>
                                </span>
                            </p>
                        )}
                        <StoreBadges className="hs-stores" idPrefix="embaixador" />
                        {valid && <p className="am-note">O código vale para quem ainda não fez uma reserva paga na Hubros.</p>}
                    </>
                )}
            </div>
        </section>
    )
}
