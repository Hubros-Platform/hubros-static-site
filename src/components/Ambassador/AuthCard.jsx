import { useState, useEffect, useRef } from 'react'
import { entrar } from '../../lib/leitura'
import { COGNITO_REGION, COGNITO_WEB_CLIENT_ID } from '../../config/hostSignup'
import { confirmSignUp, resendConfirmationCode, signUp, CognitoError } from '../../lib/cognito'
import { isValidEmail, mapAuthError, normalizeEmail, passwordError } from '../../lib/hostSignup'
import { mapLoginError, signIn, SOCIAL_PROVIDERS, startSocialLogin } from '../../lib/affiliates'
import { COGNITO_AUTH_DOMAIN, COGNITO_WEB_LOGIN_CLIENT_ID, SOCIAL_REDIRECT_URI } from '../../config/affiliates'
import Field from './Field'

const region = { region: COGNITO_REGION }

// Entrar, criar conta (conta comum da Hubros, a mesma dos apps) e confirmar o e-mail.
// Não cria espaço rascunho: o cadastro vai sem a marca do cadastro de host.
export async function goSocial(provider, retried = false) {
    const url = await startSocialLogin(provider, {
        storage: window.sessionStorage, domain: COGNITO_AUTH_DOMAIN, clientId: COGNITO_WEB_LOGIN_CLIENT_ID,
        redirectUri: SOCIAL_REDIRECT_URI, retried,
    })
    window.location.assign(url)
}

function SocialButtons({ onError }) {
    const click = (provider) => goSocial(provider).catch(() => onError('Não foi possível abrir o login. Tente de novo.'))
    return (
        <div className="am-social">
            <button type="button" className="am-social__btn" onClick={() => click(SOCIAL_PROVIDERS.google)}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>
                Entrar com Google
            </button>
            <button type="button" className="am-social__btn" onClick={() => click(SOCIAL_PROVIDERS.apple)}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 0-2.2.7-3 1.5-.6.7-1.2 1.9-1 3.1 1.1.1 2.3-.6 3-1.4z"/></svg>
                Entrar com Apple
            </button>
            <p className="am-social__or"><span>ou com e-mail e senha</span></p>
        </div>
    )
}

export default function AuthCard({ onSignedIn, initialError = '' }) {
    const [mode, setMode] = useState('login')   // login | signup | confirm
    const [form, setForm] = useState({ name: '', email: '', password: '', code: '' })
    const [errors, setErrors] = useState({})
    const [formError, setFormError] = useState(initialError)
    const [loading, setLoading] = useState(false)
    const [info, setInfo] = useState('')

    const onChange = (e) => { setForm((f) => ({ ...f, [e.target.name]: e.target.value })); setErrors((er) => ({ ...er, [e.target.name]: undefined })) }
    // ao alternar entre entrar, criar conta e confirmar, o começo do cartão fica à vista
    const card = useRef(null)
    const first = useRef(true)
    useEffect(() => {
        if (first.current) { first.current = false; return }
        entrar('.am-page .hs-card')
        const top = card.current?.getBoundingClientRect().top
        if (top < 90 || top > window.innerHeight / 2) card.current.scrollIntoView({ behavior: 'smooth' })
    }, [mode])
    const go = (next) => { setMode(next); setErrors({}); setFormError(''); setInfo('') }

    const login = async (email, password) => {
        try {
            await signIn(window.sessionStorage, { email, password })
            onSignedIn()
        } catch (error) {
            setFormError(error instanceof CognitoError ? mapLoginError(error) : (error.message || mapLoginError(error)))
            if (error instanceof CognitoError && error.code === 'UserNotConfirmedException') setMode('confirm')
        }
    }

    const submitLogin = async (e) => {
        e.preventDefault()
        const email = normalizeEmail(form.email)
        const next = {}
        if (!isValidEmail(email)) next.email = 'Informe um e-mail válido.'
        if (!form.password) next.password = 'Informe a senha.'
        setErrors(next); setFormError('')
        if (Object.keys(next).length) return
        setLoading(true)
        await login(email, form.password)
        setLoading(false)
    }

    const submitSignup = async (e) => {
        e.preventDefault()
        const email = normalizeEmail(form.email)
        const next = {}
        if (form.name.trim().length < 3) next.name = 'Informe o seu nome completo.'
        if (!isValidEmail(email)) next.email = 'Informe um e-mail válido.'
        const pwd = passwordError(form.password)
        if (pwd) next.password = pwd
        setErrors(next); setFormError('')
        if (Object.keys(next).length) return
        setLoading(true)
        try {
            await signUp({
                ClientId: COGNITO_WEB_CLIENT_ID, Username: email, Password: form.password,
                UserAttributes: [{ Name: 'email', Value: email }, { Name: 'name', Value: form.name.trim() }],
            }, region)
            setInfo(`Enviamos um código de 6 dígitos para ${email}.`)
            setMode('confirm')
        } catch (error) {
            const mapped = mapAuthError(error)
            if (mapped.kind === 'exists') { setFormError('Esse e-mail já tem conta na Hubros. Entre com ele.'); setMode('login') }
            else { setFormError(mapped.message); if (mapped.kind === 'social') setMode('login') }
        }
        setLoading(false)
    }

    const submitConfirm = async (e) => {
        e.preventDefault()
        const email = normalizeEmail(form.email)
        if (!/^\d{6}$/.test(form.code.trim())) { setErrors({ code: 'Digite os 6 números do código.' }); return }
        setLoading(true); setFormError('')
        try {
            await confirmSignUp({ clientId: COGNITO_WEB_CLIENT_ID, email, code: form.code.trim() }, region)
            if (form.password) await login(email, form.password)
            else { setInfo('E-mail confirmado. Entre com a sua senha.'); setMode('login') }
        } catch (error) {
            setFormError(mapAuthError(error).message)
        }
        setLoading(false)
    }

    const resend = async () => {
        try { await resendConfirmationCode({ clientId: COGNITO_WEB_CLIENT_ID, email: normalizeEmail(form.email) }, region); setInfo('Enviamos um novo código.') }
        catch (error) { setFormError(mapAuthError(error).message) }
    }

    return (
        <div className="hs-card hs-card--narrow am-auth" ref={card}>
            {mode === 'login' && (
                <form onSubmit={submitLogin} noValidate>
                    <h2 className="hs-card__title">Entrar</h2>
                    <p className="hs-text">Use a mesma conta do app da Hubros, do jeito que você entra nele.</p>
                    <SocialButtons onError={setFormError} />
                    <div className="hs-group">
                        <Field id="email" label="E-mail" error={errors.email}>
                            <input id="email" name="email" type="email" className="hs-input" value={form.email} onChange={onChange} autoComplete="email" />
                        </Field>
                        <Field id="password" label="Senha" error={errors.password}>
                            <input id="password" name="password" type="password" className="hs-input" value={form.password} onChange={onChange} autoComplete="current-password" />
                        </Field>
                    </div>
                    {info && <p className="hs-hint" role="status" style={{ marginTop: '1rem' }}>{info}</p>}
                    {formError && <p className="hs-form-error" role="alert">{formError}</p>}
                    <div className="hs-actions">
                        <button type="button" className="hs-link-button" onClick={() => go('signup')}>Criar conta</button>
                        <button type="submit" className="btn btn-primary hs-submit" disabled={loading}>{loading ? 'Entrando…' : 'Entrar'}</button>
                    </div>
                </form>
            )}
            {mode === 'signup' && (
                <form onSubmit={submitSignup} noValidate>
                    <h2 className="hs-card__title">Criar conta</h2>
                    <p className="hs-text">É a mesma conta que você usa no app. Se já tem conta, entre.</p>
                    <SocialButtons onError={setFormError} />
                    <div className="hs-group">
                        <Field id="name" label="Nome completo" error={errors.name}>
                            <input id="name" name="name" className="hs-input" value={form.name} onChange={onChange} autoComplete="name" />
                        </Field>
                        <Field id="email" label="E-mail" error={errors.email}>
                            <input id="email" name="email" type="email" className="hs-input" value={form.email} onChange={onChange} autoComplete="email" />
                        </Field>
                        <Field id="password" label="Senha" error={errors.password} hint="8 ou mais caracteres, com maiúscula, minúscula e número.">
                            <input id="password" name="password" type="password" className="hs-input" value={form.password} onChange={onChange} autoComplete="new-password" />
                        </Field>
                    </div>
                    {formError && <p className="hs-form-error" role="alert">{formError}</p>}
                    <div className="hs-actions">
                        <button type="button" className="hs-link-button" onClick={() => go('login')}>Já tenho conta</button>
                        <button type="submit" className="btn btn-primary hs-submit" disabled={loading}>{loading ? 'Criando…' : 'Criar conta'}</button>
                    </div>
                </form>
            )}
            {mode === 'confirm' && (
                <form onSubmit={submitConfirm} noValidate>
                    <h2 className="hs-card__title">Confirme o seu e-mail</h2>
                    {info && <p className="hs-text" role="status">{info}</p>}
                    <div className="hs-group" style={{ marginTop: '1.25rem' }}>
                        <Field id="code" label="Código de 6 dígitos" error={errors.code}>
                            <input id="code" name="code" inputMode="numeric" maxLength={6} className="hs-input hs-code-input" value={form.code} onChange={onChange} autoComplete="one-time-code" />
                        </Field>
                    </div>
                    {formError && <p className="hs-form-error" role="alert">{formError}</p>}
                    <div className="hs-actions">
                        <button type="button" className="hs-link-button" onClick={resend}>Reenviar código</button>
                        <button type="submit" className="btn btn-primary hs-submit" disabled={loading}>{loading ? 'Confirmando…' : 'Confirmar'}</button>
                    </div>
                </form>
            )}
        </div>
    )
}
