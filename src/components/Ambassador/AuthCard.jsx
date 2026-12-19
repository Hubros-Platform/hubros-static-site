import { useState } from 'react'
import { COGNITO_REGION, COGNITO_WEB_CLIENT_ID } from '../../config/hostSignup'
import { confirmSignUp, resendConfirmationCode, signUp, CognitoError } from '../../lib/cognito'
import { isValidEmail, mapAuthError, normalizeEmail, passwordError } from '../../lib/hostSignup'
import { mapLoginError, signIn } from '../../lib/affiliates'
import Field from './Field'

const region = { region: COGNITO_REGION }

// Entrar, criar conta (conta comum da Hubros, a mesma dos apps) e confirmar o e-mail.
// Não cria espaço rascunho: o cadastro vai sem a marca do cadastro de host.
export default function AuthCard({ onSignedIn }) {
    const [mode, setMode] = useState('login')   // login | signup | confirm
    const [form, setForm] = useState({ name: '', email: '', password: '', code: '' })
    const [errors, setErrors] = useState({})
    const [formError, setFormError] = useState('')
    const [loading, setLoading] = useState(false)
    const [info, setInfo] = useState('')

    const onChange = (e) => { setForm((f) => ({ ...f, [e.target.name]: e.target.value })); setErrors((er) => ({ ...er, [e.target.name]: undefined })) }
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
            else setFormError(mapped.message)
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
        <div className="hs-card hs-card--narrow">
            {mode === 'login' && (
                <form onSubmit={submitLogin} noValidate>
                    <h2 className="hs-card__title">Entrar</h2>
                    <p className="hs-text">Use a mesma conta do app da Hubros.</p>
                    <div className="hs-group" style={{ marginTop: '1.25rem' }}>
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
                    <p className="am-note">Entrou no app com Google ou Apple? Ainda não dá para entrar por aqui com esses logins.</p>
                </form>
            )}
            {mode === 'signup' && (
                <form onSubmit={submitSignup} noValidate>
                    <h2 className="hs-card__title">Criar conta</h2>
                    <p className="hs-text">É a mesma conta que você usa no app. Se já tem conta, entre.</p>
                    <div className="hs-group" style={{ marginTop: '1.25rem' }}>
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
