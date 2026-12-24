import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import StoreBadges from '../StoreBadges/StoreBadges'
import { entrar, irAoErro } from '../../lib/leitura'
import './HostSignup.css'
import {
    COGNITO_REGION, COGNITO_WEB_CLIENT_ID, HOST_SIGNUP_ENABLED, TURNSTILE_SITE_KEY,
} from '../../config/hostSignup'
import { AFFILIATES_API_URL as API_URL, COGNITO_WEB_LOGIN_CLIENT_ID } from '../../config/affiliates'
import { confirmSignUp, initiateAuth, resendConfirmationCode, signUp } from '../../lib/cognito'
import { ATIVIDADES_COMUNS, createTracker, subFromToken } from '../../lib/spaceSetup'
import { Chips, Dropdown, Field, Segmented } from './widgets'
import SpaceSetup from './SpaceSetup'
import Preview from './Preview'
import { trackPixel } from '../../lib/metaPixel'
import {
    AMBIENTES, CATEGORIES, FIELD_LIMITS, HEARD_DETAIL_MAX, HEARD_FROM, UFS, buildSignUpRequest, lookupCep,
    mapAuthError, maskCep, maskPhone, normalizeEmail, readEntryOrigin, validateAccountStep, validateSpaceStep,
} from '../../lib/hostSignup'

const WAITLIST_URL = '/lista-de-espera/?role=host'
const RESEND_COOLDOWN_SECONDS = 60
const STEPS = ['Espaço', 'Conta', 'Reserva', 'Anúncio', 'Revisão']
const SESSION_KEY = 'hubros_cadastro'

// Token só na aba (some ao fechar) e vale 1h.
function readSession() {
    try {
        const s = JSON.parse(window.sessionStorage.getItem(SESSION_KEY))
        return s && s.expiresAt > Date.now() ? s : null
    } catch { return null }
}

const EMPTY_FORM = {
    name: '', categoria: '', atividadePrincipal: '', ambiente: '', zipCode: '', street: '', number: '', complement: '', district: '',
    city: '', state: '', fullName: '', email: '', phone: '', password: '', heardFrom: '', heardDetail: '', acceptTerms: false,
}

function CardHead({ title, sub }) {
    return (
        <header className="hs-cardhead">
            <h1 className="hs-h1">{title}</h1>
            {sub && <p className="hs-lead">{sub}</p>}
        </header>
    )
}

function useTurnstile(active, setToken) {
    const containerRef = useRef(null)
    useEffect(() => {
        if (!TURNSTILE_SITE_KEY || !active) return undefined
        let widgetId = null
        let cancelled = false
        const loadScript = () => new Promise((resolve) => {
            if (window.turnstile) return resolve(window.turnstile)
            const script = document.createElement('script')
            script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
            script.async = true
            script.onload = () => resolve(window.turnstile)
            document.head.appendChild(script)
            return undefined
        })
        loadScript().then((turnstile) => {
            if (cancelled || !containerRef.current) return
            widgetId = turnstile.render(containerRef.current, {
                sitekey: TURNSTILE_SITE_KEY,
                size: 'flexible',
                callback: setToken,
                'expired-callback': () => setToken(''),
                'error-callback': () => setToken(''),
            })
        })
        return () => {
            cancelled = true
            try { if (widgetId !== null) window.turnstile.remove(widgetId) } catch { /* já removido */ }
        }
    }, [active, setToken])
    return containerRef
}

function HostSignupForm() {
    const [step, setStep] = useState(() => (readSession() ? 'setup' : 'space')) // space | account | code | exists | login | setup
    const [session, setSession] = useState(readSession)
    const [setupStep, setSetupStep] = useState('loading')
    const [config, setConfig] = useState(null) // { activities, amplitudeApiKey }
    const [configFailed, setConfigFailed] = useState(false)
    const [showAddress, setShowAddress] = useState(false)
    const [login, setLogin] = useState({ email: '', password: '' })
    const [form, setForm] = useState(EMPTY_FORM)
    const [errors, setErrors] = useState({})
    const [apiError, setApiError] = useState('')
    const [notice, setNotice] = useState('')
    const [loading, setLoading] = useState(false)
    const [cepStatus, setCepStatus] = useState('') // loading | ok | notfound
    const [code, setCode] = useState('')
    const [cooldown, setCooldown] = useState(0)
    const [turnstileToken, setTurnstileToken] = useState('')
    const turnstileRef = useTurnstile(step === 'account', setTurnstileToken)

    const clientOptions = { region: COGNITO_REGION }
    const email = normalizeEmail(form.email)

    useEffect(() => {
        if (cooldown <= 0) return undefined
        const timer = setTimeout(() => setCooldown((c) => c - 1), 1000)
        return () => clearTimeout(timer)
    }, [cooldown])

    useEffect(() => { window.scrollTo(0, 0); entrar('.hs-shell .hs-card') }, [step, setupStep])
    useEffect(() => irAoErro(), [])

    // Atividades vêm do mesmo lugar que nos apps.
    const loadConfig = () => {
        setConfigFailed(false)
        fetch(`${API_URL}/config`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('config'))))
            .then(setConfig).catch(() => setConfigFailed(true))
    }
    useEffect(loadConfig, [])
    const track = useRef(() => {})
    track.current = createTracker({ apiKey: config?.amplitudeApiKey })
    useEffect(() => { if (config && step !== 'setup') track.current('cadastro_etapa_vista', { etapa: step }) }, [step, !!config])

    const signIn = async (mail, password) => {
        const result = await initiateAuth({ clientId: COGNITO_WEB_LOGIN_CLIENT_ID, email: mail, password }, clientOptions)
        const auth = result.AuthenticationResult
        const next = { idToken: auth.IdToken, sub: subFromToken(auth.IdToken), expiresAt: Date.now() + (auth.ExpiresIn || 3600) * 1000 }
        window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(next))
        setSession(next)
        setForm((prev) => ({ ...prev, password: '' }))
        setLogin({ email: mail, password: '' })
        setStep('setup')
    }
    // Conta confirmada: entra sozinho. Se não der, a tela de entrar resolve.
    const enterAfterConfirm = async () => {
        try { await signIn(email, form.password) } catch { setLogin({ email, password: '' }); setApiError(''); setStep('login') }
    }
    const handleLogin = async (event) => {
        event.preventDefault()
        setLoading(true)
        setApiError('')
        try {
            await signIn(normalizeEmail(login.email), login.password)
        } catch (error) {
            setApiError(error.code === 'NotAuthorizedException' || error.code === 'UserNotFoundException'
                ? 'E-mail ou senha incorretos.'
                : error.code === 'UserNotConfirmedException'
                    ? 'Falta confirmar o e-mail. Abra o app e entre: ele pede o código.'
                    : mapAuthError(error).message)
        } finally {
            setLoading(false)
        }
    }
    const expired = () => {
        window.sessionStorage.removeItem(SESSION_KEY)
        setSession(null)
        setApiError('Sua sessão venceu. Entre de novo para continuar de onde parou.')
        setStep('login')
    }

    const update = (name, value) => {
        setForm((prev) => ({ ...prev, [name]: value }))
        setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev))
    }
    // Trocar a categoria invalida a atividade escolhida (cada categoria tem as suas).
    const onCategoriaChange = (value) => {
        update('categoria', value)
        update('atividadePrincipal', '')
    }
    const onChange = (event) => {
        const { name, value, type, checked } = event.target
        update(name, type === 'checkbox' ? checked : value)
    }

    const onCepChange = async (event) => {
        const masked = maskCep(event.target.value)
        update('zipCode', masked)
        if (masked.length !== 9) { setCepStatus(''); return }
        setCepStatus('loading')
        const address = await lookupCep(masked)
        if (!address) { setCepStatus('notfound'); setShowAddress(true); return }
        setShowAddress(!(address.street && address.district))
        setCepStatus('ok')
        // Preenche o que o ViaCEP trouxe; o que vier vazio (CEP genérico) o usuário completa.
        setForm((prev) => ({
            ...prev,
            street: address.street || prev.street,
            district: address.district || prev.district,
            city: address.city || prev.city,
            state: address.state || prev.state,
        }))
        // O preenchimento automático troca os valores sem passar por `update`: limpa os
        // avisos antigos de endereço, senão "Informe a rua" fica ao lado da rua preenchida.
        setErrors((prev) => ({
            ...prev, zipCode: undefined, street: undefined, district: undefined, city: undefined, state: undefined,
        }))
    }

    const goToAccount = (event) => {
        event.preventDefault()
        const found = validateSpaceStep(form)
        setErrors(found)
        if (!found.zipCode && ['street', 'district', 'city', 'state'].some((k) => found[k])) setShowAddress(true)
        if (Object.keys(found).length === 0) { setApiError(''); setStep('account') }
    }

    const handleSignUp = async (event) => {
        event.preventDefault()
        const found = validateAccountStep(form)
        setErrors(found)
        if (Object.keys(found).length > 0) return
        if (TURNSTILE_SITE_KEY && !turnstileToken) {
            setApiError('Confirme a verificação de segurança antes de continuar.')
            return
        }
        setLoading(true)
        setApiError('')
        try {
            const request = buildSignUpRequest({ clientId: COGNITO_WEB_CLIENT_ID, form, turnstileToken, entry: readEntryOrigin() })
            await signUp(request, clientOptions)
            trackPixel('Lead', { content_name: 'cadastro-host' })
            setNotice(`Enviamos um código de 6 dígitos para ${email}.`)
            setCooldown(RESEND_COOLDOWN_SECONDS)
            setStep('code')
        } catch (error) {
            await handleSignUpError(error)
        } finally {
            setLoading(false)
        }
    }

    // E-mail que já existe: NÃO dá para saber, pelo site, se a conta está confirmada. O Cognito manda
    // um código mesmo para conta já confirmada e responde ao ConfirmSignUp como se houvesse um
    // código pendente, então qualquer tentativa de "resolver" por código aqui pode acabar dizendo
    // que o espaço foi salvo quando não foi. Os apps já tratam conta não confirmada no login (pedem
    // o código e confirmam), então a orientação é uma só: entrar pelo app.
    const handleSignUpError = (error) => {
        const { kind, message } = mapAuthError(error)
        if (kind === 'exists' || kind === 'social') { setApiError(''); setStep('exists'); return }
        setApiError(message)
    }

    const handleConfirm = async (event) => {
        event.preventDefault()
        if (!/^\d{6}$/.test(code)) { setApiError('Digite os 6 dígitos do código.'); return }
        setLoading(true)
        setApiError('')
        try {
            await confirmSignUp({ clientId: COGNITO_WEB_CLIENT_ID, email, code }, clientOptions)
            trackPixel('CompleteRegistration', { content_name: 'cadastro-host' })
            await enterAfterConfirm()
        } catch (error) {
            const { kind, message } = mapAuthError(error)
            if (kind === 'alreadyConfirmed') await enterAfterConfirm(); else setApiError(message)
        } finally {
            setLoading(false)
        }
    }

    const handleResend = async () => {
        setApiError('')
        try {
            await resendConfirmationCode({ clientId: COGNITO_WEB_CLIENT_ID, email }, clientOptions)
            setNotice(`Reenviamos o código para ${email}.`)
            setCooldown(RESEND_COOLDOWN_SECONDS)
        } catch (error) {
            setApiError(mapAuthError(error).message)
        }
    }

    const stepIndex = step === 'setup' ? { reserva: 2, anuncio: 3, revisao: 4 }[setupStep] : { space: 0, account: 1, code: 1 }[step]
    const activities = (config?.activities || []).filter((a) => a.category === form.categoria)
    const heardDetail = HEARD_FROM.find((o) => o.value === form.heardFrom)?.detail

    // Barra única: marca e etapas (a navegação do site sai desta página).
    const now = setupStep === 'done' && step === 'setup' ? 'Cadastro enviado'
        : stepIndex === undefined ? '' : `${step === 'setup' ? '✓ Salvo · ' : ''}${stepIndex + 1} de ${STEPS.length}`

    return (
        <div className="hs-page">
            <Helmet><meta name="robots" content="noindex" /></Helmet>
            <div className="hs-shell">
                <header className="hs-bar">
                    <div className="hs-bar__top">
                        <Link to="/" className="hs-brand"><img src="/logo.jpg" alt="" width="36" height="36" />Hubros</Link>
                        <span className="hs-bar__now">{now}</span>
                    </div>
                    {stepIndex !== undefined && (
                        <ol className="hs-progress" aria-label="Etapas do cadastro">
                            {STEPS.map((label, index) => (
                                <li key={label} className={index < stepIndex ? 'is-complete' : undefined}
                                    aria-current={index === stepIndex ? 'step' : undefined}><span>{label}</span></li>
                            ))}
                        </ol>
                    )}
                </header>
                {step === 'exists' && (
                    <section className="hs-card">
                            <CardHead title="Esse e-mail já tem cadastro." sub="Para não misturar contas, o cadastro pelo site só cria e-mails novos." />
                            <h2 className="hs-card__title">Entre no app com {email}</h2>
                            <p className="hs-text">Entre do mesmo jeito que você criou a conta: com a senha, ou pelo botão do Google ou da Apple. Se você começou o cadastro aqui e não chegou a confirmar o e-mail, o app pede o código na hora e, depois de confirmar, o espaço que você preencheu aparece em Meus espaços.</p>
                            <p className="hs-text">Se o e-mail já estava confirmado, o espaço que você acabou de preencher não foi salvo: cadastre por lá, é rápido.</p>
                            <StoreBadges className="hs-stores" idPrefix="hs-exists" />
                            <div className="hs-actions hs-actions--start">
                                <button type="button" className="hs-link-button" onClick={() => { setApiError(''); setStep('account') }}>Usar outro e-mail</button>
                            </div>
                    </section>
                )}

                {step === 'setup' && session && (
                    <SpaceSetup session={session} onExpired={expired} onStep={setSetupStep} track={(...args) => track.current(...args)} />
                )}

                {step === 'login' && (
                    <>
                        <form className="hs-col" onSubmit={handleLogin} noValidate>
                            <div className="hs-card">
                            <CardHead title="Continue o seu cadastro." sub="Entre com o e-mail e a senha que você criou." />
                            <div className="hs-stack">
                                <Field id="loginEmail" label="E-mail">
                                    <input id="loginEmail" type="email" className="hs-input" autoComplete="email" value={login.email}
                                        onChange={(e) => setLogin((p) => ({ ...p, email: e.target.value }))} />
                                </Field>
                                <Field id="loginPassword" label="Senha">
                                    <input id="loginPassword" type="password" className="hs-input" autoComplete="current-password" value={login.password}
                                        onChange={(e) => setLogin((p) => ({ ...p, password: e.target.value }))} />
                                </Field>
                            </div>
                            {apiError && <p className="hs-form-error" role="alert">{apiError}</p>}
                            </div>
                            <div className="hs-actions hs-actions--stack">
                                <button type="submit" className="btn btn-primary hs-submit" disabled={loading || !login.email || !login.password}>
                                    {loading ? 'Entrando…' : 'Entrar'}
                                </button>
                                <button type="button" className="hs-link-button" onClick={() => { setApiError(''); setStep('space') }}>Começar um cadastro novo</button>
                            </div>
                        </form>
                    </>
                )}

                {step === 'space' && (
                    <>
                        <form className="hs-col" onSubmit={goToAccount} noValidate>
                            <div className="hs-card">
                            <CardHead title="Vamos cadastrar o seu espaço" sub="Só o essencial. O resto você completa no app." />
                            <fieldset className="hs-group">
                                <Field id="name" label="Nome do espaço" error={errors.name}>
                                    <input id="name" name="name" className="hs-input" value={form.name} onChange={onChange}
                                        maxLength={FIELD_LIMITS.name} placeholder="Ex.: Studio Equilíbrio, Consultório Vida" autoComplete="off" />
                                </Field>
                                <Chips className="hs-cat" label="Categoria" options={CATEGORIES.map((c) => ({ value: c, label: c }))} selected={[form.categoria]}
                                    onToggle={onCategoriaChange} error={errors.categoria} />
                                {form.categoria && !config && (
                                    <p className="hs-hint hs-center" role="status">
                                        {configFailed
                                            ? <button type="button" className="hs-link-button" onClick={loadConfig}>Não carregou. Tentar de novo</button>
                                            : 'Carregando atividades…'}
                                    </p>
                                )}
                                {form.categoria && config && (
                                    <Chips key={form.categoria} label="Atividade principal" options={activities.map((a) => ({ value: a.id, label: a.name }))}
                                        selected={[form.atividadePrincipal]} onToggle={(v) => update('atividadePrincipal', v)}
                                        common={ATIVIDADES_COMUNS[form.categoria]?.map((c) => activities.find((a) => a.id === c || a.name === c)?.id)}
                                        error={errors.atividadePrincipal} />
                                )}
                                <Segmented label="Este espaço tem" value={form.ambiente} onChange={(v) => update('ambiente', v)}
                                    options={AMBIENTES.map((a) => ({ value: a.value, label: a.label }))}
                                    hint={form.ambiente === 'multiplos' ? 'Ex.: coworking com várias salas, clínica com vários consultórios.' : 'Ex.: consultório, salão, sala única.'} />
                                {errors.ambiente && <p className="hs-field-error" role="alert">{errors.ambiente}</p>}
                            </fieldset>

                            <fieldset className="hs-group">
                                <div className="hs-row hs-row--cep">
                                    <Field id="zipCode" label="CEP" error={errors.zipCode}
                                        hint={cepStatus === 'loading' ? 'Buscando endereço…'
                                            : cepStatus === 'notfound' ? 'Não achamos esse CEP. Preencha o endereço à mão.'
                                                : 'Preenche o endereço.'}>
                                        <input id="zipCode" name="zipCode" className="hs-input" value={form.zipCode} onChange={onCepChange}
                                            inputMode="numeric" placeholder="00000-000" autoComplete="postal-code" />
                                    </Field>
                                    <Field id="number" label="Número" error={errors.number}>
                                        <input id="number" name="number" className="hs-input" value={form.number} onChange={onChange}
                                            maxLength={FIELD_LIMITS.number} autoComplete="off" />
                                    </Field>
                                </div>
                                {!showAddress && form.street && (
                                    <p className="hs-addr" aria-live="polite">{form.street} · {form.district} · {form.city}/{form.state}{' '}
                                        <button type="button" className="hs-link-button" onClick={() => setShowAddress(true)}>Corrigir</button>
                                    </p>
                                )}
                                {showAddress && (
                                    <>
                                <div className="hs-row hs-row--street">
                                    <Field id="street" label="Rua" error={errors.street}>
                                        <input id="street" name="street" className="hs-input" value={form.street} onChange={onChange}
                                            maxLength={FIELD_LIMITS.street} autoComplete="address-line1" />
                                    </Field>
                                    <Field id="district" label="Bairro" error={errors.district}>
                                        <input id="district" name="district" className="hs-input" value={form.district} onChange={onChange}
                                            maxLength={FIELD_LIMITS.district} />
                                    </Field>
                                </div>
                                <div className="hs-row hs-row--city">
                                    <Field id="city" label="Cidade" error={errors.city}>
                                        <input id="city" name="city" className="hs-input" value={form.city} onChange={onChange}
                                            maxLength={FIELD_LIMITS.city} autoComplete="address-level2" />
                                    </Field>
                                    <Field id="state" label="Estado" error={errors.state}>
                                        <select id="state" name="state" className="hs-input hs-select" value={form.state} onChange={onChange}>
                                            <option value="">UF</option>
                                            {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                                        </select>
                                    </Field>
                                </div>
                                    </>
                                )}
                                    <Field id="complement" label="Complemento" optional>
                                        <input id="complement" name="complement" className="hs-input" value={form.complement} onChange={onChange}
                                            maxLength={FIELD_LIMITS.complement} autoComplete="address-line2" />
                                    </Field>
                            </fieldset>

                            </div>
                            <div className="hs-actions">
                                <span />
                                <button type="submit" className="btn btn-primary hs-submit">Continuar</button>
                            </div>
                            <p className="hs-alt"><span>Já começou? <button type="button" className="hs-link-button" onClick={() => { setApiError(''); setStep('login') }}>Entrar</button></span>
                                {' '}<span>Prefere falar com a gente? <a href={WAITLIST_URL}>Fale com a equipe</a></span></p>
                        </form>
                        <Preview name={form.name} category={form.categoria} place={[form.district, form.city].filter(Boolean).join(', ')} />
                    </>
                )}

                {step === 'account' && (
                    <>
                        <form className="hs-col" onSubmit={handleSignUp} noValidate>
                            <div className="hs-card">
                            <CardHead title="Crie a sua conta" sub="A mesma conta vale no app." />
                            <fieldset className="hs-group">
                                <Field id="fullName" label="Nome completo" error={errors.fullName}>
                                    <input id="fullName" name="fullName" className="hs-input" value={form.fullName} onChange={onChange}
                                        autoComplete="name" />
                                </Field>
                                <div className="hs-row">
                                    <Field id="email" label="E-mail" error={errors.email}>
                                        <input id="email" name="email" type="email" className="hs-input" value={form.email} onChange={onChange}
                                            maxLength={FIELD_LIMITS.email} autoComplete="email" placeholder="seu@email.com" spellCheck={false} />
                                    </Field>
                                    <Field id="phone" label="WhatsApp" error={errors.phone}>
                                        <input id="phone" name="phone" type="tel" className="hs-input" value={form.phone}
                                            onChange={(e) => update('phone', maskPhone(e.target.value))} autoComplete="tel-national" placeholder="(11) 99999-9999" />
                                    </Field>
                                </div>
                                <Field id="password" label="Senha" error={errors.password}
                                    hint="Mínimo de 8 caracteres, com maiúscula, minúscula e número. Você vai usar essa senha para entrar no app.">
                                    <input id="password" name="password" type="password" className="hs-input" value={form.password} onChange={onChange}
                                        autoComplete="new-password" />
                                </Field>
                                <Dropdown id="heardFrom" label="Como você conheceu a Hubros?" value={form.heardFrom} options={HEARD_FROM}
                                    onChange={(v) => update('heardFrom', v)} error={errors.heardFrom} />
                                {heardDetail && (
                                    <Field id="heardDetail" label={heardDetail} optional>
                                        <input id="heardDetail" name="heardDetail" className="hs-input" value={form.heardDetail} onChange={onChange}
                                            maxLength={HEARD_DETAIL_MAX} autoComplete="off" />
                                    </Field>
                                )}
                                <label className="hs-consent">
                                    <input type="checkbox" name="acceptTerms" checked={form.acceptTerms} onChange={onChange}
                                        aria-invalid={errors.acceptTerms ? true : undefined} />
                                    <span>Li e aceito os <a href="/termos/" target="_blank" rel="noopener noreferrer">Termos de Uso</a> e a <a href="/privacidade/" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>. Vamos enviar e-mails sobre o cadastro do seu espaço, e você pode cancelar quando quiser.</span>
                                </label>
                                {errors.acceptTerms && <p className="hs-field-error" role="alert">{errors.acceptTerms}</p>}
                                {TURNSTILE_SITE_KEY && <div ref={turnstileRef} className="hs-turnstile" />}
                            </fieldset>
                            {apiError && <p className="hs-form-error" role="alert">{apiError}</p>}
                            </div>
                            <div className="hs-actions">
                                <button type="button" className="hs-link-button" onClick={() => { setApiError(''); setStep('space') }}>Voltar</button>
                                <button type="submit" className="btn btn-primary hs-submit" disabled={loading}>
                                    {loading ? 'Criando…' : 'Criar conta e receber código'}
                                </button>
                            </div>
                        </form>
                    </>
                )}

                {step === 'code' && (
                    <>
                        <form className="hs-col" onSubmit={handleConfirm} noValidate>
                            <div className="hs-card">
                            <CardHead title="Confira o seu e-mail" sub={notice} />
                            <Field id="code" label="Código de 6 dígitos">
                                <input id="code" name="code" className="hs-input hs-code-input" value={code}
                                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" />
                            </Field>
                            {apiError && <p className="hs-form-error" role="alert">{apiError}</p>}
                            </div>
                            <div className="hs-actions hs-actions--stack">
                                <button type="submit" className="btn btn-primary hs-submit" disabled={loading}>
                                    {loading ? 'Confirmando…' : 'Confirmar código'}
                                </button>
                                <button type="button" className="hs-link-button" onClick={handleResend} disabled={cooldown > 0}>
                                    {cooldown > 0 ? <span>Reenviar código em <span className="hs-tabular">{cooldown}</span>s</span> : 'Reenviar código'}
                                </button>
                                <button type="button" className="hs-link-button" onClick={() => { setApiError(''); setStep('account') }}>
                                    Corrigir e-mail
                                </button>
                            </div>
                        </form>
                    </>
                )}
            </div>
        </div>
    )
}

export default function HostSignup() {
    // Desligado (ou sem client configurado): a página só encaminha para a lista de espera.
    if (!HOST_SIGNUP_ENABLED || !COGNITO_WEB_CLIENT_ID) return <Navigate to={WAITLIST_URL} replace />
    return <HostSignupForm />
}
