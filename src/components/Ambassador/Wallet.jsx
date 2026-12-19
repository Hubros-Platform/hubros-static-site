import { useCallback, useEffect, useState } from 'react'
import { ACCOUNT_TYPES, buildWalletBody, describeApiError, validateWallet, walletState } from '../../lib/affiliates'
import { UFS, lookupCep, maskCep, maskPhone, onlyDigits } from '../../lib/hostSignup'
import Field from './Field'

const EMPTY = {
    document: '', birthdate: '', motherName: '', phone: '', monthlyIncome: '', occupation: '',
    zipCode: '', street: '', number: '', complement: '', district: '', city: '', state: '',
    bank: '', branch: '', branchDigit: '', account: '', accountDigit: '', accountType: 'checking',
}

const KYC_HINT = {
    additional_documents_required: 'A Stone pediu documentos adicionais. Abra a ativação para enviá-los.',
    partially_denied: 'A Stone pediu ajustes no cadastro. Abra a ativação para ver o que falta.',
    denied: 'A Stone não aprovou a verificação.',
}

// Carteira do embaixador na Stone (pessoa física): cria o recebedor e abre a ativação (KYC). O código só passa
// a valer com a carteira ATIVA. CPF e dados bancários vão direto para a Stone; a Hubros não os guarda.
export default function Wallet({ call, onStatus }) {
    const [view, setView] = useState({ loading: true, data: null })
    const [form, setForm] = useState(EMPTY)
    const [errors, setErrors] = useState({})
    const [formError, setFormError] = useState('')
    const [busy, setBusy] = useState(false)
    const [cepNote, setCepNote] = useState('')

    const load = useCallback(async () => {
        try {
            const data = await call('/payments/affiliate/recipient')
            setView({ loading: false, data })
            onStatus?.(data.status)
        } catch (error) {
            if (error.status === 404) setView({ loading: false, data: null })
            else setView({ loading: false, data: null, error: describeApiError(error) })
        }
    }, [call, onStatus])
    useEffect(() => { load() }, [load])

    const set = (e) => { setForm((f) => ({ ...f, [e.target.name]: e.target.value })); setErrors((er) => ({ ...er, [e.target.name]: undefined })) }
    const patch = (obj) => setForm((f) => ({ ...f, ...obj }))

    const onCep = async (e) => {
        const zipCode = maskCep(e.target.value)
        patch({ zipCode })
        if (onlyDigits(zipCode).length === 8) {
            setCepNote('Buscando endereço…')
            const found = await lookupCep(zipCode)
            if (found) { patch(found); setCepNote('') } else setCepNote('Não achamos esse CEP. Preencha o endereço à mão.')
        }
    }

    const submit = async (e) => {
        e.preventDefault()
        const next = validateWallet(form)
        setErrors(next); setFormError('')
        if (Object.keys(next).length) return
        setBusy(true)
        try {
            await call('/payments/affiliate/recipient', { method: 'POST', body: buildWalletBody(form) })
            await load()
        } catch (error) {
            const detail = error.body?.detail
            setFormError(error.body?.error === 'Dados da empresa incompletos' || !detail
                ? describeApiError(error)
                : `${describeApiError(error)} ${typeof detail === 'string' ? detail : ''}`.trim())
        }
        setBusy(false)
    }

    const openKyc = async () => {
        setBusy(true); setFormError('')
        try {
            const { kyc_url: url } = await call('/payments/affiliate/recipient/kyc-link', { method: 'POST' })
            window.open(url, '_blank', 'noopener')
        } catch (error) { setFormError(describeApiError(error)) }
        setBusy(false)
    }

    if (view.loading) return <p className="hs-text" role="status">Carregando a carteira…</p>
    if (view.error) return <p className="hs-form-error" role="alert">{view.error}</p>

    if (view.data) {
        const d = view.data
        const state = walletState(d.status)
        return (
            <div>
                <p><span className={`am-badge ${state.tone === 'ok' ? 'am-badge--ok' : state.tone === 'bad' ? 'am-badge--bad' : ''}`}>{state.label}</span></p>
                {state.key === 'active' && <p className="hs-text" style={{ marginTop: '1rem' }}>Tudo certo. A comissão é transferida para a sua conta assim que a Stone liberar o saldo.</p>}
                {state.key === 'review' && <p className="hs-text" style={{ marginTop: '1rem' }}>{KYC_HINT[d.kyc_status_reason] || KYC_HINT[d.kyc_status] || 'A verificação da Stone é rápida. Se ainda não enviou os documentos, abra a ativação.'} O seu código só passa a valer com a carteira ativa.</p>}
                {state.key === 'refused' && <p className="hs-text" style={{ marginTop: '1rem' }}>Escreva para a equipe da Hubros pelo suporte do app para entendermos o que houve.</p>}
                <ul className="am-rules" style={{ marginTop: '1.25rem' }}>
                    <li><strong>CPF:</strong> {d.document}</li>
                    <li><strong>Conta:</strong> banco {d.bank}, agência {d.branch_number}, conta {d.account_number}-{d.account_check_digit}</li>
                </ul>
                {formError && <p className="hs-form-error" role="alert">{formError}</p>}
                {state.key !== 'active' && state.key !== 'refused' && (
                    <div className="am-cta">
                        <button type="button" className="btn btn-primary hs-submit" onClick={openKyc} disabled={busy}>{busy ? 'Abrindo…' : 'Ativar na Stone'}</button>
                        <button type="button" className="hs-link-button" onClick={load}>Já enviei, atualizar situação</button>
                    </div>
                )}
                {state.key !== 'refused' && <p className="am-note">Para trocar a conta bancária depois de criada, fale com o suporte pelo app: a Stone exige uma confirmação extra.</p>}
            </div>
        )
    }

    return (
        <form onSubmit={submit} noValidate>
            <p className="hs-text">Quem paga a comissão é a Stone. Preencha os dados abaixo (pessoa física) para criar a sua conta de recebimentos. Depois, você abre a ativação e envia os documentos que a Stone pedir.</p>
            <fieldset className="hs-group">
                <legend>Seus dados</legend>
                <div className="hs-row">
                    <Field id="document" label="CPF" error={errors.document}><input id="document" name="document" className="hs-input" inputMode="numeric" value={form.document} onChange={set} autoComplete="off" /></Field>
                    <Field id="birthdate" label="Data de nascimento" error={errors.birthdate}><input id="birthdate" name="birthdate" type="date" className="hs-input" value={form.birthdate} onChange={set} autoComplete="bday" /></Field>
                </div>
                <div className="hs-row">
                    <Field id="motherName" label="Nome da mãe" error={errors.motherName}><input id="motherName" name="motherName" className="hs-input" value={form.motherName} onChange={set} autoComplete="off" /></Field>
                    <Field id="phone" label="Celular com DDD" error={errors.phone}><input id="phone" name="phone" className="hs-input" inputMode="tel" value={form.phone} onChange={(e) => patch({ phone: maskPhone(e.target.value) })} autoComplete="tel" /></Field>
                </div>
                <div className="hs-row">
                    <Field id="occupation" label="Ocupação" error={errors.occupation}><input id="occupation" name="occupation" className="hs-input" value={form.occupation} onChange={set} /></Field>
                    <Field id="monthlyIncome" label="Renda mensal aproximada (R$)" error={errors.monthlyIncome}><input id="monthlyIncome" name="monthlyIncome" className="hs-input" inputMode="decimal" value={form.monthlyIncome} onChange={(e) => patch({ monthlyIncome: e.target.value.replace(/[^\d.,]/g, '').replace(',', '.') })} /></Field>
                </div>
            </fieldset>
            <fieldset className="hs-group">
                <legend>Endereço</legend>
                <div className="hs-row hs-row--cep">
                    <Field id="zipCode" label="CEP" error={errors.zipCode} hint={cepNote}><input id="zipCode" name="zipCode" className="hs-input" inputMode="numeric" value={form.zipCode} onChange={onCep} autoComplete="postal-code" /></Field>
                    <Field id="number" label="Número" error={errors.number}><input id="number" name="number" className="hs-input" value={form.number} onChange={set} /></Field>
                    <Field id="complement" label="Complemento" optional><input id="complement" name="complement" className="hs-input" value={form.complement} onChange={set} /></Field>
                </div>
                <div className="hs-row hs-row--street">
                    <Field id="street" label="Rua" error={errors.street}><input id="street" name="street" className="hs-input" value={form.street} onChange={set} /></Field>
                    <Field id="district" label="Bairro" error={errors.district}><input id="district" name="district" className="hs-input" value={form.district} onChange={set} /></Field>
                </div>
                <div className="hs-row hs-row--city">
                    <Field id="city" label="Cidade" error={errors.city}><input id="city" name="city" className="hs-input" value={form.city} onChange={set} /></Field>
                    <Field id="state" label="UF" error={errors.state}>
                        <select id="state" name="state" className="hs-input hs-select" value={form.state} onChange={set}>
                            <option value="">UF</option>{UFS.map((u) => <option key={u} value={u}>{u}</option>)}
                        </select>
                    </Field>
                </div>
            </fieldset>
            <fieldset className="hs-group">
                <legend>Conta para receber</legend>
                <div className="hs-row">
                    <Field id="bank" label="Código do banco" error={errors.bank} hint="3 números. Ex.: 001, 260, 341."><input id="bank" name="bank" className="hs-input" inputMode="numeric" maxLength={3} value={form.bank} onChange={(e) => patch({ bank: onlyDigits(e.target.value) })} /></Field>
                    <Field id="accountType" label="Tipo de conta">
                        <select id="accountType" name="accountType" className="hs-input hs-select" value={form.accountType} onChange={set}>
                            {ACCOUNT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </select>
                    </Field>
                </div>
                <div className="hs-row">
                    <Field id="branch" label="Agência" error={errors.branch}><input id="branch" name="branch" className="hs-input" inputMode="numeric" value={form.branch} onChange={(e) => patch({ branch: onlyDigits(e.target.value) })} /></Field>
                    <Field id="branchDigit" label="Dígito da agência" optional><input id="branchDigit" name="branchDigit" className="hs-input" maxLength={2} value={form.branchDigit} onChange={set} /></Field>
                </div>
                <div className="hs-row">
                    <Field id="account" label="Conta" error={errors.account}><input id="account" name="account" className="hs-input" inputMode="numeric" value={form.account} onChange={(e) => patch({ account: onlyDigits(e.target.value) })} /></Field>
                    <Field id="accountDigit" label="Dígito da conta" error={errors.accountDigit}><input id="accountDigit" name="accountDigit" className="hs-input" maxLength={2} value={form.accountDigit} onChange={set} /></Field>
                </div>
            </fieldset>
            {formError && <p className="hs-form-error" role="alert">{formError}</p>}
            <div className="hs-actions">
                <span className="hs-alt">A conta precisa estar no seu CPF.</span>
                <button type="submit" className="btn btn-primary hs-submit" disabled={busy}>{busy ? 'Criando…' : 'Criar minha carteira'}</button>
            </div>
        </form>
    )
}
