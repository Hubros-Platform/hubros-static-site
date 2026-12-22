import { useCallback, useEffect, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { AMBASSADOR_LOGIN_ENABLED, COGNITO_AUTH_DOMAIN, COGNITO_WEB_LOGIN_CLIENT_ID, SOCIAL_REDIRECT_URI } from '../../config/affiliates'
import { api, clearPkce, clearSession, describeApiError, finishSocialLogin, getToken, parseCallback, readPkce, walletState } from '../../lib/affiliates'
import AuthCard, { goSocial } from './AuthCard'
import { CommissionsTab, LinksTab, Summary } from './Dashboard'
import RequestForm from './RequestForm'
import Wallet from './Wallet'
import { entrar, irAoErro } from '../../lib/leitura'
import './Ambassador.css'

const TABS = [['wallet', 'Carteira'], ['summary', 'Resumo'], ['links', 'Meus links'], ['commissions', 'Comissões']]

function Shell({ children, onLogout, sub }) {
    return (
        <section className="am-page">
            <Helmet><title>Área do embaixador | Hubros</title><meta name="robots" content="noindex, nofollow" /></Helmet>
            <div className="am-wrap">
                <header className="hs-head">
                    <p className="home-label hs-head__label">Programa de Embaixadores</p>
                    <h1 className="hs-title">Área do embaixador</h1>
                    {sub && <p className="hs-sub">{sub}</p>}
                </header>
                {children}
                {onLogout && <p style={{ textAlign: 'center', marginTop: '2rem' }}><button type="button" className="hs-link-button" onClick={onLogout}>Sair</button></p>}
            </div>
        </section>
    )
}

// Conta de host: avisa ANTES do formulário (o servidor diz no GET /affiliates/me) e explica o porquê.
// Exceção existe, mas é decisão da equipe: por isso o contato.
function HostNotice() {
    return (
        <div className="hs-card hs-card--narrow am-host" role="status">
            <p className="am-host__eyebrow">Sua conta é de host</p>
            <h2 className="am-host__title">Quem é host não participa do programa de embaixadores</h2>
            <p className="hs-text">
                A comissão do embaixador sai da mesma taxa que a Hubros cobra das reservas. Por isso, quem recebe
                reservas como host fica de fora do programa. Seus espaços e recebimentos continuam normais no app.
            </p>
            <p className="hs-text">Tem uma ideia de parceria ou quer conversar sobre isso? Fale com a gente.</p>
            <div className="am-cta">
                <a className="btn btn-primary hs-submit" href="mailto:contato@hubros.com.br?subject=Programa%20de%20embaixadores%20(conta%20de%20host)">Falar com a Hubros</a>
            </div>
        </div>
    )
}

// /embaixador/: entrar, pedir para ser embaixador e, depois de aprovado, ativar a carteira e acompanhar os números.
// O login depende de um app client próprio do site (ver config/affiliates.js); sem ele a página mostra "em breve".
export default function AmbassadorPanel() {
    const [phase, setPhase] = useState('loading')   // loading | out | none | host | me
    const [me, setMe] = useState(null)
    const [tab, setTab] = useState(null)
    const [error, setError] = useState('')

    const call = useCallback(async (path, options = {}) => {
        const token = await getToken(window.sessionStorage)
        if (!token) { setPhase('out'); throw Object.assign(new Error('sessão vencida'), { name: 'ApiError', status: 401, body: {} }) }
        try { return await api(path, { ...options, token }) } catch (error) {
            if (error.status === 401) { clearSession(window.sessionStorage); setPhase('out') }
            throw error
        }
    }, [])

    const loadMe = useCallback(async () => {
        setError('')
        try {
            const data = await call('/affiliates/me')
            setMe(data); setPhase('me')
            setTab((t) => t || (data.status === 'APPROVED' && data.recipientStatus !== 'active' ? 'wallet' : 'summary'))
        } catch (e) {
            if (e.status === 404) { setMe(null); setPhase(e.body?.eligible === false && e.body?.reason === 'host' ? 'host' : 'none') } else if (e.status !== 401) { setError(describeApiError(e)); setPhase('me') }
        }
    }, [call])

    const [authError, setAuthError] = useState('')
    useEffect(() => {
        if (!AMBASSADOR_LOGIN_ENABLED) return
        const back = parseCallback(window.location.search)
        if (!back) { getToken(window.sessionStorage).then((t) => (t ? loadMe() : setPhase('out'))); return }
        window.history.replaceState(null, '', window.location.pathname)   // tira o code/erro da URL
        const pkce = readPkce(window.sessionStorage)
        if (back.error) {
            // 1º login logo depois de juntar Google/Apple à conta de e-mail: o Cognito recusa uma vez; tenta de novo.
            if (back.retry && pkce && !pkce.retried) { goSocial(pkce.provider, true); return }
            clearPkce(window.sessionStorage)
            setAuthError(back.error === 'access_denied' ? 'Login cancelado.' : 'Não foi possível entrar com essa conta. Tente de novo ou use e-mail e senha.')
            setPhase('out'); return
        }
        finishSocialLogin(window.sessionStorage, back, { domain: COGNITO_AUTH_DOMAIN, clientId: COGNITO_WEB_LOGIN_CLIENT_ID, redirectUri: SOCIAL_REDIRECT_URI })
            .then(() => loadMe())
            .catch((e) => { setAuthError(e.message); setPhase('out') })
    }, [loadMe])

    // tela nova começa do topo; aba nova entra suave sem mover a página
    useEffect(() => { if (phase !== 'loading') { window.scrollTo({ top: 0, behavior: 'instant' }); entrar('.am-page .hs-card') } }, [phase])
    useEffect(() => { entrar('.am-page [role=tabpanel]') }, [tab])
    useEffect(() => irAoErro(), [])

    const logout = () => { clearSession(window.sessionStorage); setMe(null); setTab(null); setPhase('out') }
    const onWalletStatus = useCallback((status) => setMe((m) => (m && m.recipientStatus !== status ? { ...m, recipientStatus: status } : m)), [])

    if (!AMBASSADOR_LOGIN_ENABLED) {
        return (
            <Shell sub="A área do embaixador abre em breve.">
                <div className="hs-card hs-card--narrow">
                    <p className="hs-text">Enquanto isso, conheça o programa e leia os termos.</p>
                    <div className="am-cta"><Link to="/seja-embaixador" className="btn btn-primary hs-submit">Conhecer o programa</Link></div>
                </div>
            </Shell>
        )
    }
    if (phase === 'loading') return <Shell><p className="hs-text" role="status" style={{ textAlign: 'center' }}>Carregando…</p></Shell>
    if (phase === 'out') return <Shell sub="Entre ou crie a sua conta para pedir para ser embaixador."><AuthCard onSignedIn={loadMe} initialError={authError} /></Shell>
    if (phase === 'host') return <Shell onLogout={logout}><HostNotice /></Shell>
    if (phase === 'none') {
        return <Shell onLogout={logout} sub="Conte um pouco sobre você e sobre como pretende divulgar."><RequestForm call={call} onSent={loadMe} onHost={() => setPhase('host')} /></Shell>
    }

    if (error) return <Shell onLogout={logout}><p className="hs-form-error" role="alert">{error}</p></Shell>
    const status = me.status
    if (status === 'PENDING') {
        return <Shell onLogout={logout} sub="Recebemos o seu pedido."><div className="hs-card hs-card--narrow"><p className="hs-text">A equipe da Hubros está analisando. Avisamos por e-mail quando houver resposta. O seu código será <strong>{me.code}</strong>.</p></div></Shell>
    }
    if (status === 'REJECTED') {
        return <Shell onLogout={logout} sub="O seu pedido não foi aprovado desta vez."><div className="hs-card hs-card--narrow"><p className="hs-text">Se quiser entender melhor ou tentar de novo no futuro, fale com o suporte pelo app da Hubros.</p></div></Shell>
    }

    const suspended = status === 'SUSPENDED'
    const state = walletState(me.recipientStatus)
    const tabs = suspended ? TABS.filter(([k]) => k !== 'wallet' && k !== 'links') : TABS
    return (
        <Shell onLogout={logout}>
            <div className="hs-card" style={{ marginTop: '1.5rem' }}>
                <div className="am-inline">
                    <span className="am-code"><strong>{me.code}</strong></span>
                    <span className={`am-badge ${suspended ? 'am-badge--bad' : state.key === 'active' ? 'am-badge--ok' : ''}`}>
                        {suspended ? 'Cadastro suspenso' : state.key === 'active' ? 'Código valendo' : 'Código ainda não vale'}
                    </span>
                </div>
                {suspended && <p className="hs-text" style={{ marginTop: '1rem' }}>O seu cadastro está suspenso: novos clientes não usam o seu código. Você ainda vê o histórico. Para saber mais, fale com o suporte pelo app.</p>}
                {!suspended && state.key !== 'active' && <p className="hs-text" style={{ marginTop: '1rem' }}>O seu pedido foi aprovado. Falta ativar a carteira na Stone: sem ela, o código não é aceito.</p>}
            </div>
            <div className="am-tabs" role="tablist">
                {tabs.map(([key, label]) => (
                    <button key={key} type="button" role="tab" className="am-tab" aria-selected={tab === key} onClick={() => setTab(key)}>{label}</button>
                ))}
            </div>
            <div className="hs-card" style={{ marginTop: '1rem' }} role="tabpanel">
                {tab === 'wallet' && !suspended && <Wallet call={call} onStatus={onWalletStatus} />}
                {tab === 'summary' && <Summary call={call} />}
                {tab === 'links' && !suspended && <LinksTab code={me.code} />}
                {tab === 'commissions' && <CommissionsTab call={call} />}
            </div>
        </Shell>
    )
}
