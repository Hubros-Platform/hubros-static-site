import { useEffect, useState } from 'react'
import { MAX_SOCIALS, NETWORKS, api, buildRequestBody, describeApiError, validateRequest } from '../../lib/affiliates'
import { maskPhone } from '../../lib/hostSignup'
import Field from './Field'

const EMPTY_SOCIAL = { network: 'instagram', handle: '', followers: '' }

// Pedido para ser embaixador. A conta já existe (o login vem antes); aqui vão código, celular, redes e o aceite do termo.
export default function RequestForm({ call, onSent, onHost }) {
    const [terms, setTerms] = useState(undefined)   // undefined = carregando; null = ainda não publicado
    const [form, setForm] = useState({ code: '', phone: '', howToPromote: '', socials: [{ ...EMPTY_SOCIAL }], acceptedTerms: false })
    const [errors, setErrors] = useState({})
    const [formError, setFormError] = useState('')
    const [loading, setLoading] = useState(false)

    useEffect(() => { api('/affiliates/terms').then(setTerms).catch(() => setTerms(null)) }, [])

    const set = (patch) => setForm((f) => ({ ...f, ...patch }))
    const setSocial = (i, patch) => set({ socials: form.socials.map((s, n) => (n === i ? { ...s, ...patch } : s)) })

    const submit = async (e) => {
        e.preventDefault()
        const next = validateRequest(form)
        setErrors(next); setFormError('')
        if (Object.keys(next).length) return
        setLoading(true)
        try {
            await call('/affiliates', { method: 'POST', body: buildRequestBody(form, terms.version) })
            onSent()
        } catch (error) {
            if (error.body?.code === 'host_cannot_affiliate' && onHost) { onHost(); return }
            if (error.body?.code === 'code_taken') setErrors({ code: describeApiError(error) })
            else setFormError(describeApiError(error))
            if (error.body?.code === 'terms_outdated') api('/affiliates/terms').then(setTerms).catch(() => {})
        }
        setLoading(false)
    }

    return (
        <form className="hs-card" onSubmit={submit} noValidate>
            <fieldset className="hs-group">
                <legend>Seu pedido</legend>
                <div className="hs-row">
                    <Field id="code" label="Código que você quer usar" error={errors.code} hint="De 3 a 20 letras ou números. É o que as pessoas digitam no app. Ex.: MARIA10.">
                        <input id="code" className="hs-input" value={form.code} maxLength={20} autoComplete="off" onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} />
                    </Field>
                    <Field id="phone" label="Celular com DDD" error={errors.phone}>
                        <input id="phone" className="hs-input" inputMode="tel" value={form.phone} autoComplete="tel" onChange={(e) => set({ phone: maskPhone(e.target.value) })} />
                    </Field>
                </div>
                <Field id="how" label="Como pretende divulgar a Hubros?" error={errors.howToPromote}>
                    <textarea id="how" className="hs-input" rows={3} maxLength={500} style={{ padding: '.75rem 1rem', minHeight: 96 }}
                        value={form.howToPromote} onChange={(e) => set({ howToPromote: e.target.value })} />
                </Field>
            </fieldset>

            <fieldset className="hs-group">
                <legend>Suas redes e canais</legend>
                {form.socials.map((s, i) => (
                    <div className="am-socials" key={i}>
                        <Field id={`net-${i}`} label="Rede">
                            <select id={`net-${i}`} className="hs-input hs-select" value={s.network} onChange={(e) => setSocial(i, { network: e.target.value })}>
                                {NETWORKS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                        </Field>
                        <Field id={`handle-${i}`} label="Perfil ou endereço">
                            <input id={`handle-${i}`} className="hs-input" maxLength={80} value={s.handle} onChange={(e) => setSocial(i, { handle: e.target.value })} placeholder="@seuperfil" />
                        </Field>
                        <Field id={`fol-${i}`} label="Seguidores">
                            <input id={`fol-${i}`} className="hs-input" inputMode="numeric" value={s.followers} onChange={(e) => setSocial(i, { followers: e.target.value.replace(/\D/g, '') })} />
                        </Field>
                        {form.socials.length > 1
                            ? <button type="button" className="hs-link-button" onClick={() => set({ socials: form.socials.filter((_, n) => n !== i) })}>Remover</button>
                            : <span />}
                    </div>
                ))}
                {errors.socials && <p className="hs-field-error" role="alert">{errors.socials}</p>}
                {form.socials.length < MAX_SOCIALS && (
                    <button type="button" className="hs-link-button" onClick={() => set({ socials: [...form.socials, { ...EMPTY_SOCIAL }] })}>+ Adicionar outra rede</button>
                )}
            </fieldset>

            <fieldset className="hs-group">
                <legend>Termos do programa</legend>
                {terms === undefined && <p className="hs-text" role="status">Carregando os termos…</p>}
                {terms === null && <p className="hs-form-error" role="alert" style={{ marginTop: 0 }}>Os termos do programa ainda não foram publicados. Volte em breve.</p>}
                {terms && (
                    <label className="hs-consent">
                        <input type="checkbox" checked={form.acceptedTerms} onChange={(e) => set({ acceptedTerms: e.target.checked })} />
                        <span>Li e aceito os <a href={terms.url} target="_blank" rel="noopener noreferrer">Termos do Programa de Embaixadores</a> (versão {terms.version}). Eles complementam os Termos de Uso e a Política de Privacidade da Hubros.</span>
                    </label>
                )}
                {errors.acceptedTerms && <p className="hs-field-error" role="alert">{errors.acceptedTerms}</p>}
            </fieldset>

            {formError && <p className="hs-form-error" role="alert">{formError}</p>}
            <div className="hs-actions">
                <span className="hs-alt">Não pedimos CPF agora: ele só é necessário depois, para a sua carteira.</span>
                <button type="submit" className="btn btn-primary hs-submit" disabled={loading || !terms}>{loading ? 'Enviando…' : 'Enviar pedido'}</button>
            </div>
        </form>
    )
}
