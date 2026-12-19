import { useCallback, useEffect, useMemo, useState } from 'react'
import { buildLink, csvFromCommissions, describeApiError, formatBRL, formatInt, rate } from '../../lib/affiliates'
import Field from './Field'

const iso = (d) => d.toISOString().slice(0, 10)
const daysAgo = (n) => iso(new Date(Date.now() - 3 * 3600000 - n * 86400000))   // dia no fuso de Brasília
const PERIODS = [[7, '7 dias'], [30, '30 dias'], [90, '90 dias']]

function Stat({ value, label }) {
    return <div className="am-stat"><div className="am-stat__v">{value}</div><div className="am-stat__l">{label}</div></div>
}

// Resumo do período: funil, gráfico diário e desempenho por canal e espaço.
export function Summary({ call }) {
    const [days, setDays] = useState(30)
    const [state, setState] = useState({ loading: true })

    useEffect(() => {
        let alive = true
        setState({ loading: true })
        call('/affiliates/me/stats', { query: { from: daysAgo(days - 1), to: daysAgo(0) } })
            .then((data) => alive && setState({ data }))
            .catch((error) => alive && setState({ error: describeApiError(error) }))
        return () => { alive = false }
    }, [call, days])

    if (state.loading) return <p className="hs-text" role="status">Carregando os números…</p>
    if (state.error) return <p className="hs-form-error" role="alert">{state.error}</p>
    const { total, daily, byUtm, bySpace } = state.data
    const t = (k) => total[k] || 0
    const max = Math.max(1, ...daily.map((d) => d.clicks || 0))

    return (
        <div>
            <div className="am-inline" role="group" aria-label="Período">
                {PERIODS.map(([n, label]) => (
                    <button key={n} type="button" className={`am-tab`} aria-selected={days === n} role="tab" onClick={() => setDays(n)}>{label}</button>
                ))}
            </div>
            <div className="am-stats">
                <Stat value={formatInt(t('clicks'))} label="Cliques nos seus links" />
                <Stat value={formatInt(t('uniqueClicks'))} label="Visitantes únicos (por dia)" />
                <Stat value={formatInt(t('appOpens'))} label="Aberturas do app pelo link" />
                <Stat value={formatInt(t('binds'))} label="Clientes vinculados" />
                <Stat value={formatInt(t('paidCustomers'))} label="Clientes com reserva paga" />
                <Stat value={formatInt(t('paidReservations'))} label="Reservas pagas" />
                <Stat value={formatBRL(t('commissionAmount') - t('refundedCommission'))} label="Comissão do período (já sem estornos)" />
            </div>
            <p className="am-note">
                Visitante único → cliente vinculado: {rate(t('binds'), t('uniqueClicks'))} · Vinculado → 1ª reserva paga: {rate(t('paidCustomers'), t('binds'))}
            </p>
            {daily.length > 0 && (
                <div className="am-daily" role="img" aria-label="Cliques por dia no período">
                    {daily.map((d) => <div key={d.day} className="am-daily__bar" title={`${d.day}: ${d.clicks || 0} cliques`} style={{ height: `${Math.max(4, ((d.clicks || 0) / max) * 100)}%` }} />)}
                </div>
            )}
            {byUtm.length > 0 && (
                <div className="am-section">
                    <h2>Por canal</h2>
                    <div className="am-table-wrap"><table className="am-table">
                        <thead><tr><th>Canal</th><th>Campanha</th><th className="num">Cliques</th></tr></thead>
                        <tbody>{byUtm.map((r) => <tr key={`${r.source}${r.campaign}`}><td>{r.source === '-' ? 'sem canal' : r.source}</td><td>{r.campaign === '-' ? '—' : r.campaign}</td><td className="num">{formatInt(r.clicks)}</td></tr>)}</tbody>
                    </table></div>
                </div>
            )}
            {bySpace.length > 0 && (
                <div className="am-section">
                    <h2>Por espaço</h2>
                    <div className="am-table-wrap"><table className="am-table">
                        <thead><tr><th>Espaço</th><th className="num">Cliques</th><th className="num">Reservas pagas</th></tr></thead>
                        <tbody>{bySpace.map((r) => <tr key={r.spaceId}><td>{r.spaceId}</td><td className="num">{formatInt(r.clicks)}</td><td className="num">{formatInt(r.paidReservations)}</td></tr>)}</tbody>
                    </table></div>
                </div>
            )}
        </div>
    )
}

const SOURCES = [['', 'Sem canal'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['whatsapp', 'WhatsApp'], ['x', 'X'], ['outro', 'Outro']]

// "Meus links": link curto, código e gerador com canal, campanha e espaço.
export function LinksTab({ code }) {
    const [source, setSource] = useState('')
    const [campaign, setCampaign] = useState('')
    const [spaceUrl, setSpaceUrl] = useState('')
    const [copied, setCopied] = useState('')

    // Aceita o link de compartilhar do espaço (hubros.com.br/espaco/<id>/) e usa só o id.
    const spaceId = useMemo(() => (spaceUrl.match(/\/espaco\/([A-Za-z0-9_-]{1,80})/) || [])[1] || '', [spaceUrl])
    const short = buildLink({ code })
    const custom = buildLink({ code, spaceId, utmSource: source, utmCampaign: campaign })

    const copy = async (text, key) => {
        try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(''), 2500) } catch { /* sem permissão */ }
    }
    return (
        <div>
            <div className="am-section">
                <h2>Seu link e seu código</h2>
                <p className="hs-text">Use o link na bio e nos stories. Quem já tem o app abre direto nele; quem não tem vê esta página com o seu código.</p>
                <p className="am-inline" style={{ marginTop: '1rem' }}>
                    <span className="am-code"><strong>{code}</strong><button type="button" className="hs-link-button" onClick={() => copy(code, 'code')}>{copied === 'code' ? 'Copiado' : 'Copiar código'}</button></span>
                </p>
                <p className="am-inline" style={{ marginTop: '.75rem' }}>
                    <span className="am-link-out">{short}</span>
                    <button type="button" className="hs-link-button" onClick={() => copy(short, 'short')}>{copied === 'short' ? 'Copiado' : 'Copiar link'}</button>
                </p>
            </div>
            <div className="am-section">
                <h2>Gerar link por canal</h2>
                <p className="hs-text">Separe os resultados por rede e campanha. Se quiser levar para um espaço, cole o link de compartilhar dele.</p>
                <div className="hs-group" style={{ marginTop: '1rem' }}>
                    <div className="hs-row">
                        <Field id="gen-source" label="Canal"><select id="gen-source" className="hs-input hs-select" value={source} onChange={(e) => setSource(e.target.value)}>{SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
                        <Field id="gen-camp" label="Campanha" optional><input id="gen-camp" className="hs-input" maxLength={40} value={campaign} onChange={(e) => setCampaign(e.target.value)} placeholder="ex.: dezembro" /></Field>
                    </div>
                    <Field id="gen-space" label="Link de um espaço" optional hint="Ex.: hubros.com.br/espaco/…"><input id="gen-space" className="hs-input" value={spaceUrl} onChange={(e) => setSpaceUrl(e.target.value)} /></Field>
                </div>
                <p className="am-inline" style={{ marginTop: '1.25rem' }}>
                    <span className="am-link-out">{custom}</span>
                    <button type="button" className="hs-link-button" onClick={() => copy(custom, 'custom')}>{copied === 'custom' ? 'Copiado' : 'Copiar link'}</button>
                </p>
            </div>
        </div>
    )
}

const STATUS_LABEL = { PAID: 'Paga', AVAILABLE: 'Disponível', TRANSFERRED: 'Transferida', REFUNDED: 'Estornada' }

// Reservas que geraram comissão (cliente sempre abreviado), com "carregar mais" e exportação em CSV.
export function CommissionsTab({ call }) {
    const [items, setItems] = useState([])
    const [cursor, setCursor] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const load = useCallback(async (next) => {
        setLoading(true); setError('')
        try {
            const r = await call('/affiliates/me/commissions', { query: { cursor: next } })
            setItems((prev) => (next ? [...prev, ...r.items] : r.items))
            setCursor(r.cursor || null)
        } catch (e) { setError(describeApiError(e)) }
        setLoading(false)
    }, [call])
    useEffect(() => { load(null) }, [load])

    const exportCsv = () => {
        const blob = new Blob(['﻿' + csvFromCommissions(items)], { type: 'text/csv;charset=utf-8' })
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob); a.download = 'comissoes-hubros.csv'; a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    }

    if (error) return <p className="hs-form-error" role="alert">{error}</p>
    if (!loading && items.length === 0) return <p className="hs-text">Ainda não há reservas com comissão. Elas aparecem aqui assim que o primeiro cliente vinculado pagar.</p>
    return (
        <div>
            <div className="am-table-wrap"><table className="am-table">
                <thead><tr><th>Data</th><th>Espaço</th><th>Cliente</th><th className="num">Reserva</th><th className="num">Comissão</th><th>Situação</th></tr></thead>
                <tbody>{items.map((i) => (
                    <tr key={i.paymentId}>
                        <td>{String(i.createdAt || '').slice(0, 10).split('-').reverse().join('/')}</td><td>{i.spaceName || '—'}</td><td>{i.customer}</td>
                        <td className="num">{formatBRL(i.reservationAmountCents)}</td><td className="num">{formatBRL(i.commissionCents)}</td><td>{STATUS_LABEL[i.status] || i.status}</td>
                    </tr>))}</tbody>
            </table></div>
            <div className="am-cta">
                {cursor && <button type="button" className="hs-link-button" onClick={() => load(cursor)} disabled={loading}>{loading ? 'Carregando…' : 'Carregar mais'}</button>}
                {items.length > 0 && <button type="button" className="hs-link-button" onClick={exportCsv}>Exportar CSV</button>}
            </div>
        </div>
    )
}
