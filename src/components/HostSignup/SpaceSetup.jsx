// Etapas depois da conta: Reserva, Anúncio, Revisão e "falta o app". O host já está logado e grava no
// próprio rascunho, pelas mesmas rotas dos apps.
import { useEffect, useMemo, useState } from 'react'
import StoreBadges from '../StoreBadges/StoreBadges'
import { AFFILIATES_API_URL as API_URL } from '../../config/affiliates'
import {
    DIAS, FACILIDADES_COMUNS, HORAS, MAX_FOTOS, MODOS, SessionExpired, TIPOS,
    askDay, askHour, buildAnuncioBody, buildReservaBody, createApi, findDraft, isMultiple, maskMoney, onlyInt,
    setupFromDraft, submitSpace, validateAnuncio, validateReserva,
} from '../../lib/spaceSetup'
import { Chips, Dropdown, Field, Segmented } from './widgets'
import qrApp from './qr-app.svg'

const REGRAS_SUGERIDAS = 'Chegue e saia no horário reservado. Deixe a sala organizada ao sair.'
const HOUR_OPTIONS = HORAS.map((h) => ({ value: h, label: h }))

// "Como vai aparecer": o card do app com o que já foi preenchido. Só no computador, onde sobra espaço.
function Preview({ space, setup, cover }) {
    const price = setup.modo === 'daily' ? `R$ ${setup.precoDia || '—'} /dia` : `R$ ${setup.precoHora || '—'} /hora`
    return (
        <aside className="hs-preview" aria-hidden="true">
            <p className="hs-preview__title">Como vai aparecer</p>
            <div className="hs-preview__card">
                {cover ? <img src={cover} alt="" /> : <div className="hs-preview__empty">Sua foto de capa</div>}
                <div className="hs-preview__body">
                    <strong>{space.spaceName}</strong>
                    <span>{space.categoria}</span>
                    <span>{space.draft.district}, {space.draft.city}</span>
                    <b>{price}</b>
                </div>
            </div>
        </aside>
    )
}

export default function SpaceSetup({ session, onExpired, onStep, track }) {
    const api = useMemo(() => createApi({ baseUrl: API_URL, token: session.idToken }), [session.idToken])
    const [step, setStep] = useState('loading') // loading | reserva | anuncio | revisao | done | none | failed
    const [space, setSpace] = useState(null) // { spaceId, spaceName, multiplo, categoria, draft }
    const [setup, setSetup] = useState(null)
    const [fotos, setFotos] = useState([])
    const [sent] = useState(() => new Map())
    const [facilities, setFacilities] = useState([])
    const [errors, setErrors] = useState({})
    const [apiError, setApiError] = useState('')
    const [busy, setBusy] = useState('')

    const go = (next) => { setApiError(''); setErrors({}); setStep(next) }
    useEffect(() => { onStep(step); window.scrollTo(0, 0); if (step !== 'loading') track('cadastro_etapa_vista', { etapa: step }) }, [step])

    const fail = (error) => {
        if (error instanceof SessionExpired) { onExpired(); return }
        setApiError(error.message === 'Failed to fetch' ? 'Sem conexão. Verifique a internet e tente de novo.' : error.message)
    }

    const load = async () => {
        setStep('loading')
        setApiError('')
        try {
            const draft = await findDraft(api, session.sub)
            if (!draft) { setStep('none'); return }
            setSpace({ spaceId: draft.spaceId, spaceName: draft.name, categoria: draft.categoria, multiplo: isMultiple(draft), draft })
            const restored = setupFromDraft(draft)
            const types = TIPOS[draft.categoria] || []
            setSetup(types.length === 1 && !restored.tipo ? { ...restored, tipo: types[0].value } : restored)
            setStep({ anuncio: 'anuncio', revisao: 'anuncio' }[draft.signupStep] || 'reserva')
            api('/facilities').then((list) => {
                const group = (list || []).find((c) => c.id === draft.categoria)
                setFacilities((group?.facilities || []).filter((f) => f.scope === 'space').map((f) => ({ value: f.id, label: f.name })))
            }).catch(() => {}) // opcionais: sem a lista, o cadastro segue
        } catch (error) {
            fail(error)
            setStep('failed')
        }
    }
    useEffect(() => { load() }, [])

    const previews = useMemo(() => fotos.map((f) => URL.createObjectURL(f)), [fotos])
    useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews])

    const set = (name, value) => {
        setSetup((prev) => ({ ...prev, [name]: value }))
        setErrors((prev) => ({ ...prev, [name]: undefined }))
    }
    const toggle = (name, value) => set(name, setup[name].includes(value) ? setup[name].filter((v) => v !== value) : [...setup[name], value])

    const save = async (event, found, body, next) => {
        event.preventDefault()
        setErrors(found)
        if (Object.values(found).some(Boolean)) return
        setBusy('Salvando…')
        setApiError('')
        try {
            await api('/spaces/full', { method: 'PUT', body: body() })
            go(next)
        } catch (error) { fail(error) } finally { setBusy('') }
    }

    const send = async () => {
        const pending = { ...validateReserva(setup, space), ...validateAnuncio(setup, fotos) }
        if (Object.keys(pending).length) {
            const back = Object.keys(validateReserva(setup, space)).length ? 'reserva' : 'anuncio'
            go(back)
            setErrors(pending)
            return
        }
        setApiError('')
        setBusy('Enviando…')
        try {
            await submitSpace({ api, space, setup, fotos, sent, onProgress: setBusy })
            track('cadastro_enviado', { categoria: space.categoria, fotos: fotos.length })
            go('done')
        } catch (error) { fail(error) } finally { setBusy('') }
    }

    const errorBox = apiError && <p className="hs-form-error" role="alert">{apiError}</p>
    const actions = (label, back) => (
        <>
            {errorBox}
            <div className="hs-actions">
                {back ? <button type="button" className="hs-link-button" onClick={() => go(back)} disabled={!!busy}>Voltar</button> : <span />}
                <button type="submit" className="btn btn-primary hs-submit" disabled={!!busy}>{busy || label}</button>
            </div>
        </>
    )

    if (step === 'loading') return <section className="hs-card hs-card--narrow"><p className="hs-text" role="status">Preparando o seu cadastro…</p></section>
    if (step === 'failed' || step === 'none') {
        return (
            <section className="hs-card hs-card--narrow">
                <h1 className="hs-card__title">{step === 'none' ? 'Não há cadastro para terminar aqui.' : 'Não conseguimos abrir o seu cadastro.'}</h1>
                <p className="hs-text">{step === 'none' ? 'Os seus espaços são gerenciados pelo app, em Meus espaços.' : apiError}</p>
                {step === 'failed' && <button type="button" className="btn btn-primary hs-submit hs-gap" onClick={load}>Tentar de novo</button>}
                <StoreBadges className="hs-stores" idPrefix="hs-none" />
            </section>
        )
    }

    if (step === 'done') {
        return (
            <section className="hs-card">
                <h1 className="hs-title hs-title--left">Falta um passo, e ele é no app</h1>
                <p className="hs-sub hs-sub--left"><strong>Sem ativar a carteira no app, o seu espaço não recebe reservas.</strong> Lá você também adiciona salas e outras atividades.</p>
                <div className="hs-app">
                    <div>
                        <StoreBadges className="hs-stores" idPrefix="hs-done" />
                        <p className="hs-hint hs-gap">Entre com o mesmo e-mail e a senha que você acabou de cadastrar.</p>
                    </div>
                    <figure className="hs-qr">
                        <img src={qrApp} alt="QR code para baixar o app Hubros" width="148" height="148" />
                        <figcaption className="hs-hint">Aponte a câmera do celular</figcaption>
                    </figure>
                </div>
                <ol className="hs-next">
                    <li><span className="hs-next__n">✓</span>Espaço cadastrado</li>
                    <li><span className="hs-next__n">2</span>Análise da Hubros: você recebe um e-mail com o resultado</li>
                    <li><span className="hs-next__n">3</span>Ativar a carteira no app: seus dados bancários vão direto para a Stone</li>
                </ol>
            </section>
        )
    }

    const types = TIPOS[space.categoria] || []
    const type = types.find((t) => t.value === setup.tipo)

    if (step === 'reserva') {
        return (
            <div className="hs-setup">
            <form className="hs-card" noValidate
                onSubmit={(e) => save(e, validateReserva(setup, space), () => buildReservaBody(setup, space), 'anuncio')}>
                <h1 className="hs-card__title">{space.multiplo ? 'Sua primeira sala' : 'Preço e horários'}</h1>
                <p className="hs-text">{space.multiplo ? 'Só uma por agora. Você adiciona as outras no app.' : 'Dá para mudar quando quiser.'}</p>
                <div className="hs-stack">
                    {space.multiplo && (
                        <>
                            {types.length > 1 && <Chips label="Tipo" options={types} selected={[setup.tipo]} onToggle={(v) => set('tipo', v)} error={errors.tipo} />}
                            <Field id="sala" label="Nome da sala" error={errors.sala}>
                                <input id="sala" className="hs-input" value={setup.sala} maxLength={80} placeholder={type?.hint || 'Escolha o tipo acima'}
                                    onChange={(e) => set('sala', e.target.value)} />
                            </Field>
                        </>
                    )}
                    <Segmented label="Como você aluga" options={MODOS} value={setup.modo} onChange={(v) => set('modo', v)} />
                    <div className={setup.modo === 'both' ? 'hs-row' : undefined}>
                        {askHour(setup.modo) && (
                            <Field id="precoHora" label="Preço por hora (R$)" error={errors.precoHora}>
                                <input id="precoHora" className="hs-input" inputMode="numeric" placeholder="50,00" value={setup.precoHora}
                                    onChange={(e) => set('precoHora', maskMoney(e.target.value))} />
                            </Field>
                        )}
                        {askDay(setup.modo) && (
                            <Field id="precoDia" label="Preço por dia (R$)" error={errors.precoDia}>
                                <input id="precoDia" className="hs-input" inputMode="numeric" placeholder="300,00" value={setup.precoDia}
                                    onChange={(e) => set('precoDia', maskMoney(e.target.value))} />
                            </Field>
                        )}
                    </div>
                    <p className="hs-hint">A taxa de serviço da Hubros é descontada das reservas; o percentual aparece no app.</p>
                    <div className={setup.tipo === 'deskPosition' && space.multiplo ? 'hs-row' : undefined}>
                        <Field id="capacidade" label="Quantas pessoas cabem" error={errors.capacidade}>
                            <input id="capacidade" className="hs-input" inputMode="numeric" placeholder="4" value={setup.capacidade}
                                onChange={(e) => set('capacidade', onlyInt(e.target.value))} />
                        </Field>
                        {space.multiplo && setup.tipo === 'deskPosition' && (
                            <Field id="quantidade" label="Quantas posições iguais" error={errors.quantidade}>
                                <input id="quantidade" className="hs-input" inputMode="numeric" placeholder="5" value={setup.quantidade}
                                    onChange={(e) => set('quantidade', onlyInt(e.target.value, 3))} />
                            </Field>
                        )}
                    </div>
                    <Chips className="hs-days" label="Dias de funcionamento" options={DIAS.map((d) => ({ value: d, label: d }))}
                        selected={setup.dias} onToggle={(v) => toggle('dias', v)} error={errors.dias} />
                    <div className="hs-row hs-row--pair">
                        <Dropdown id="abre" label="Abre às" value={setup.abre} options={HOUR_OPTIONS} onChange={(v) => set('abre', v)} />
                        <Dropdown id="fecha" label="Fecha às" value={setup.fecha} options={HOUR_OPTIONS} onChange={(v) => set('fecha', v)} error={errors.fecha} />
                    </div>
                </div>
                {actions('Continuar')}
            </form>
            <Preview space={space} setup={setup} cover={previews[0]} />
            </div>
        )
    }

    const counter = (value, min) => (value.trim().length >= min ? '✓ Ótimo' : `Faltam ${min - value.trim().length} caracteres`)

    if (step === 'anuncio') {
        // Sem foto aqui o rascunho não vai ao ar: textos salvos agora, fotos só no envio.
        return (
            <div className="hs-setup">
            <form className="hs-card" noValidate
                onSubmit={(e) => save(e, validateAnuncio(setup, fotos), () => buildAnuncioBody(setup, space.spaceId), 'revisao')}>
                <h1 className="hs-card__title">Monte o anúncio</h1>
                <p className="hs-text">Fotos e duas frases.</p>
                <div className="hs-stack">
                    <div>
                        <label className="hs-drop">
                            <input type="file" accept="image/jpeg,image/png" multiple aria-invalid={errors.fotos ? true : undefined}
                                onChange={(e) => {
                                    const added = [...e.target.files]
                                    setFotos((prev) => [...prev, ...added].slice(0, MAX_FOTOS))
                                    setErrors((prev) => ({ ...prev, fotos: undefined }))
                                    e.target.value = ''
                                }} />
                            <strong>Escolher fotos</strong>
                            <span className="hs-hint">Pelo menos uma. A primeira vira a capa.</span>
                        </label>
                        {errors.fotos && <p className="hs-field-error" role="alert">{errors.fotos}</p>}
                        {previews.length > 0 && (
                            <ul className="hs-thumbs">
                                {previews.map((url, n) => (
                                    <li key={url}>
                                        <img src={url} alt={`Foto ${n + 1}`} />
                                        <button type="button" aria-label={`Remover foto ${n + 1}`} onClick={() => setFotos((prev) => prev.filter((_, i) => i !== n))}>×</button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                    <Field id="descricao" label="Descrição" error={errors.descricao} hint={counter(setup.descricao, 50)}>
                        <textarea id="descricao" className="hs-input" maxLength={1500} value={setup.descricao}
                            placeholder="O que tem, para quem é, o que fica perto." onChange={(e) => set('descricao', e.target.value)} />
                    </Field>
                    <Field id="regras" label="Regras de uso" error={errors.regras} hint={counter(setup.regras, 20)}>
                        <textarea id="regras" className="hs-input" maxLength={1000} value={setup.regras}
                            placeholder="Ex.: deixar a sala organizada ao sair." onChange={(e) => set('regras', e.target.value)} />
                    </Field>
                    {!setup.regras && <button type="button" className="hs-link-button" onClick={() => set('regras', REGRAS_SUGERIDAS)}>Usar um texto sugerido</button>}
                    {facilities.length > 0 && (
                        <details className="hs-details">
                            <summary>Adicionar facilidades (opcional)</summary>
                            <Chips label="Do espaço" options={facilities} selected={setup.facilidades} onToggle={(v) => toggle('facilidades', v)}
                                common={facilities.filter((f) => (FACILIDADES_COMUNS[space.categoria] || []).includes(f.label)).map((f) => f.value)} />
                        </details>
                    )}
                </div>
                {actions('Continuar', 'reserva')}
            </form>
            <Preview space={space} setup={setup} cover={previews[0]} />
            </div>
        )
    }

    const money = [askHour(setup.modo) && `R$ ${setup.precoHora} /hora`, askDay(setup.modo) && `R$ ${setup.precoDia} /dia`].filter(Boolean)
    const rows = [
        ['Espaço', space.spaceName],
        ['Endereço', `${space.draft.street}, ${space.draft.number} · ${space.draft.district} · ${space.draft.city}/${space.draft.state}`],
        space.multiplo && ['Sala', `${setup.sala} (${type?.label || ''})`],
        ['Capacidade', `${setup.capacidade} pessoa(s)`],
        ['Preço', money.join(' · ')],
        ['Funcionamento', `${setup.dias.join(', ')} · ${setup.abre} às ${setup.fecha}`],
        ['Fotos', String(fotos.length)],
    ].filter(Boolean)
    return (
        <form className="hs-card" noValidate onSubmit={(e) => { e.preventDefault(); send() }}>
            <h1 className="hs-card__title">Confira e envie</h1>
            <p className="hs-text">A nossa equipe olha o anúncio antes de ele aparecer. Avisamos por e-mail.</p>
            {previews[0] && <img className="hs-cover" src={previews[0]} alt="Foto de capa" />}
            <dl className="hs-summary">
                {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            {actions('Enviar para aprovação', 'anuncio')}
        </form>
    )
}
