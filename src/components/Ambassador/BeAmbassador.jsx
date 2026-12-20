import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, buildLink, formatBRL, normalizeCode, SIM_DEFAULTS, simulateSplit } from '../../lib/affiliates'
import './BeAmbassador.css'

// Página pública do Programa de Embaixadores (/seja-embaixador/), pré-renderizada.
// Direção: "o produto se apresenta". As peças são as do programa de verdade (o link com o código, a reserva com
// "indicado por", a divisão do pagamento, o painel), montadas em HTML e funcionando. Fotos: espaços no ar
// (public/spaces, mesmos dados de Spaces.jsx) e capas do blog. Cada .be-ui é um recorte de interface (data-ui).
//
// Números de exemplo: Travessia Espaço Analítico, R$ 98/h (dado real de Spaces.jsx), 2 horas = R$ 196.
// A taxa da Hubros (15%) e o percentual padrão (5%, SSM /hubros/prod/payments/affiliates) são os de hoje;
// o simulador usa a mesma conta da lambda-payments (simulateSplit em lib/affiliates.js).

const EXAMPLE = { space: 'Travessia Espaço Analítico', kind: 'Psicologia', place: 'Cerqueira César, São Paulo', perHour: 98, hours: 2 }
const EXAMPLE_TOTAL = EXAMPLE.perHour * EXAMPLE.hours

const RUN = [
    { name: 'Travessia', fact: 'R$ 98/h', photo: '/spaces/travessia.jpg', w: 720, h: 900, alt: 'Consultório de psicologia do Travessia Espaço Analítico, em Cerqueira César' },
    { name: 'NCEI Coffee Lounge', fact: 'R$ 80/h', photo: '/spaces/ncei.jpg', w: 720, h: 900, alt: 'Sala de reunião do NCEI Coffee Lounge, em São Bernardo do Campo' },
    { name: 'Salões', fact: 'por hora', photo: '/blog/salao_cover.jpg', w: 2400, h: 1260, alt: 'Bancada de salão de beleza pronta para atender' },
    { name: 'Recriando', fact: 'R$ 65/h', photo: '/spaces/recriando.jpg', w: 720, h: 900, alt: 'Consultório do Recriando Consultórios, em Sorocaba' },
    { name: 'Consultórios', fact: 'por hora', photo: '/blog/odonto_cover.jpg', w: 2400, h: 1260, alt: 'Consultório odontológico com a cadeira livre' },
    { name: 'Integrar', fact: 'R$ 50/h', photo: '/spaces/integrar.jpg', w: 720, h: 900, alt: 'Sala do Integrar · Comunicação é Bem-estar, em São Paulo' },
]

const FAQ = [
    ['Quanto eu recebo?', 'Hoje o percentual padrão é 5% do valor de cada reserva paga, sem teto por cliente. O seu percentual fica registrado no aceite dos Termos do programa e pode ser combinado com a equipe.'],
    ['Por quanto tempo um cliente conta para mim?', 'Por 90 dias a partir do momento em que ele usa o seu link ou digita o seu código. Toda reserva paga nesse período, em qualquer espaço da Hubros, gera comissão para você.'],
    ['Quem conta como cliente novo?', 'Quem ainda não fez nenhuma reserva paga na Hubros. O primeiro código usado vale pelos 90 dias e não pode ser trocado por outro nesse tempo.'],
    ['Como eu recebo o dinheiro?', 'Pela Stone. Depois de aprovado, você cadastra os seus dados de recebimento e a Stone faz a verificação. A comissão é separada no momento do pagamento da reserva e vai direto para a sua conta.'],
    ['E se a reserva for cancelada?', 'Se o cliente recebe o dinheiro de volta, a comissão daquela reserva também volta, na mesma proporção. Você vê o desconto no painel.'],
    ['Quem é host pode participar?', 'Não. Para não haver conflito entre divulgar e receber pelos próprios espaços, hosts não podem ser embaixadores.'],
    ['Quanto tempo leva a aprovação?', 'A equipe da Hubros lê cada pedido e responde por e-mail. A aprovação não é automática: olhamos onde você divulga e para quem.'],
    ['Onde eu acompanho os resultados?', 'No painel do embaixador, aqui no site: cliques no seu link, clientes ligados a você, reservas e comissões, por dia, por espaço e por campanha.'],
]

const nf = new Intl.NumberFormat('pt-BR')
// formatBRL recebe centavos; aqui os valores estão em reais.
const brl = (reais) => formatBRL(Math.round(Number(reais) * 100))

/** Entrada das partes de cada seção (uma vez, ao aparecer). Sem script, tudo já está visível. */
function useReveal() {
    useEffect(() => {
        const root = document.querySelector('.be')
        if (!root || !('IntersectionObserver' in window)) return
        root.classList.add('be--motion')
        const io = new IntersectionObserver((entries) => {
            entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) } })
        }, { rootMargin: '0px 0px -12% 0px' })
        root.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el))
        return () => io.disconnect()
    }, [])
}

function LinkBuilder() {
    const [raw, setRaw] = useState('MARIA10')
    const [copied, setCopied] = useState(false)
    const code = normalizeCode(raw)
    const link = code ? buildLink({ code }) : null
    const copy = async () => {
        if (!link) return
        try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* sem permissão */ }
    }
    return (
        <div className="be-ui be-ui--link" data-ui>
            <label className="be-ui__label" htmlFor="be-code">Seu código</label>
            <input id="be-code" className="be-ui__input" value={raw} maxLength={20} autoComplete="off" spellCheck="false"
                onChange={(e) => { setRaw(e.target.value.toUpperCase()); setCopied(false) }} />
            <p className="be-ui__link" aria-live="polite">{link ? link.replace('https://', '') : 'De 3 a 20 letras ou números'}</p>
            <button type="button" className="be-ui__btn" onClick={copy} disabled={!link}>{copied ? 'Link copiado' : 'Copiar link'}</button>
        </div>
    )
}

function ReservationCard({ code = 'MARIA10' }) {
    return (
        <div className="be-ui be-ui--res" data-ui>
            <p className="be-ui__muted">Reserva confirmada</p>
            <p className="be-ui__title">{EXAMPLE.space}</p>
            <p className="be-ui__muted">{EXAMPLE.kind} · {EXAMPLE.place}</p>
            <dl className="be-ui__rows">
                <div><dt>Quando</dt><dd>Terça, 14h às 16h</dd></div>
                <div><dt>Total</dt><dd>{brl(EXAMPLE_TOTAL)}</dd></div>
                <div><dt>Indicado por</dt><dd><span className="be-ui__chip">{code}</span></dd></div>
            </dl>
        </div>
    )
}

function PayoutCard() {
    const s = simulateSplit({ amount: EXAMPLE_TOTAL })
    return (
        <div className="be-ui be-ui--pay" data-ui>
            <p className="be-ui__muted">Comissão separada no pagamento</p>
            <p className="be-ui__big">{brl(s.ambassador)}</p>
            <dl className="be-ui__rows">
                <div><dt>Reserva</dt><dd>{brl(s.total)}</dd></div>
                <div><dt>Percentual</dt><dd>{SIM_DEFAULTS.percent}%</dd></div>
                <div><dt>Repasse</dt><dd>Stone, na sua conta</dd></div>
            </dl>
        </div>
    )
}

function WalletCard() {
    return (
        <div className="be-ui be-ui--wallet" data-ui>
            <p className="be-ui__muted">Carteira de recebimentos</p>
            <p className="be-ui__title">Stone <span className="be-ui__ok">Ativa</span></p>
            <dl className="be-ui__rows">
                <div><dt>Verificação</dt><dd>Concluída</dd></div>
                <div><dt>Seu código</dt><dd><span className="be-ui__chip">MARIA10</span></dd></div>
                <div><dt>Link</dt><dd>Liberado</dd></div>
            </dl>
        </div>
    )
}

function Simulator() {
    const [amount, setAmount] = useState(EXAMPLE_TOTAL)
    const [perMonth, setPerMonth] = useState(10)
    const s = simulateSplit({ amount, perMonth })
    const pct = (v) => `${s.total ? (v / s.total) * 100 : 0}%`
    return (
        <div className="be-ui be-ui--sim" data-ui>
            <div className="be-sim__field">
                <label htmlFor="be-amount">Valor da reserva</label>
                <output htmlFor="be-amount">{brl(amount)}</output>
                <input id="be-amount" type="range" min="40" max="600" step="2" value={amount} onChange={(e) => setAmount(+e.target.value)} />
            </div>
            <div className="be-sim__field">
                <label htmlFor="be-count">Reservas por mês dos seus clientes</label>
                <output htmlFor="be-count">{nf.format(perMonth)}</output>
                <input id="be-count" type="range" min="1" max="60" step="1" value={perMonth} onChange={(e) => setPerMonth(+e.target.value)} />
            </div>
            <div className="be-sim__bar" role="img" aria-label={`Host ${brl(s.host)}, Hubros ${brl(s.hubros)}, você ${brl(s.ambassador)}`}>
                <span className="be-sim__host" style={{ width: pct(s.host) }} />
                <span className="be-sim__hub" style={{ width: pct(s.hubros) }} />
                <span className="be-sim__you" style={{ width: pct(s.ambassador) }} />
            </div>
            <dl className="be-sim__legend">
                <div><dt><i className="be-dot be-dot--host" />Host</dt><dd>{brl(s.host)}</dd></div>
                <div><dt><i className="be-dot be-dot--hub" />Hubros</dt><dd>{brl(s.hubros)}</dd></div>
                <div><dt><i className="be-dot be-dot--you" />Você</dt><dd>{brl(s.ambassador)}</dd></div>
            </dl>
            <p className="be-sim__total">Você recebe <strong>{brl(s.monthly)}</strong> por mês</p>
        </div>
    )
}

function PanelFragment() {
    const rows = [
        ['18/12', 'Travessia', brl(9.8)],
        ['17/12', 'NCEI Coffee Lounge', brl(8)],
        ['15/12', 'Recriando', brl(6.5)],
    ]
    return (
        <div className="be-ui be-ui--panel" data-ui>
            <div className="be-panel__tiles">
                <div><p>Cliques</p><strong>{nf.format(412)}</strong></div>
                <div><p>Clientes</p><strong>{nf.format(23)}</strong></div>
                <div><p>Reservas</p><strong>{nf.format(31)}</strong></div>
                <div><p>Comissões</p><strong>{brl(274.4)}</strong></div>
            </div>
            <table className="be-panel__table">
                <thead><tr><th>Dia</th><th>Espaço</th><th>Comissão</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
            </table>
            <p className="be-ui__muted">Exemplo com números fictícios</p>
        </div>
    )
}

const STEPS = [
    {
        title: 'Peça o seu código',
        text: 'Crie a sua conta aqui no site, escolha um código com 3 a 20 letras ou números e conte onde você divulga. A equipe da Hubros lê cada pedido e responde por e-mail.',
        photo: '/blog/productivity_desk.jpg', alt: 'Mesa de trabalho com notebook, caderno e café',
        ui: <LinkBuilder />,
    },
    {
        title: 'Ative a sua carteira',
        text: 'Aprovado, você cadastra os seus dados de recebimento na Stone, que faz a verificação e paga a comissão. Quando ela confirma, o seu link e o seu código passam a valer.',
        photo: '/spaces/ncei.jpg', alt: 'Sala de reunião do NCEI Coffee Lounge',
        ui: <WalletCard />,
    },
    {
        title: 'Receba a cada reserva',
        text: 'Quem chega pelo seu link, ou digita o seu código no app, fica ligado a você por 90 dias. Toda reserva paga nesse tempo, em qualquer espaço, gera a sua comissão.',
        photo: '/blog/coworking_backstage.jpg', alt: 'Duas pessoas conversando numa mesa de coworking',
        ui: <PayoutCard />,
    },
]

export default function BeAmbassador() {
    const [terms, setTerms] = useState(null)
    useEffect(() => { api('/affiliates/terms').then(setTerms).catch(() => setTerms(null)) }, [])
    useReveal()

    return (
        <div className="be">
            {/* ─── Hero: texto à esquerda, a reserva indicada à direita ─── */}
            <section className="be-hero" aria-labelledby="be-title">
                <div className="be-hero__text">
                    <p className="home-label">Programa de embaixadores</p>
                    <h1 className="be-hero__title" id="be-title"><span>Indique a Hubros.</span> <span>Receba por reserva.</span></h1>
                    <p className="be-hero__lead">Você divulga espaços de trabalho por hora e recebe uma parte de cada reserva paga por quem chegou pelo seu link.</p>
                    <div className="be-hero__cta">
                        <Link to="/embaixador" className="btn btn-primary be-btn-lg">Quero ser embaixador</Link>
                        <a href="#como-funciona" className="be-textlink">Como funciona</a>
                    </div>
                </div>
                <div className="be-hero__visual">
                    <img className="be-hero__photo" src="/spaces/travessia.jpg" width="720" height="900" alt="Consultório do Travessia Espaço Analítico, em Cerqueira César" />
                    <div className="be-hero__card"><ReservationCard /></div>
                    <p className="be-hero__gain" aria-hidden="true">+ {brl(simulateSplit({ amount: EXAMPLE_TOTAL }).ambassador)} para você</p>
                </div>
            </section>

            {/* ─── Como funciona: três passos ─── */}
            <section className="be-journey" id="como-funciona" aria-labelledby="be-journey-t">
                <div className="be-journey__head" data-reveal>
                    <h2 className="be-h2" id="be-journey-t">Do pedido à comissão</h2>
                    <p className="be-lead">Três passos, todos pelo site e pelo app. Você só começa a receber depois de aprovado e com a carteira ativa.</p>
                </div>
                <ol className="be-steps">
                    {STEPS.map((st, i) => (
                        <li className={`be-step${i % 2 ? ' be-step--flip' : ''}`} key={st.title}>
                            <div className="be-step__media" data-reveal>
                                <img src={st.photo} width="1024" height="1024" loading="lazy" alt={st.alt} />
                                <div className="be-step__ui">{st.ui}</div>
                            </div>
                            <div className="be-step__text" data-reveal>
                                <span className="be-step__n" aria-hidden="true">{i + 1}</span>
                                <h3 className="be-h3">{st.title}</h3>
                                <p>{st.text}</p>
                            </div>
                        </li>
                    ))}
                </ol>
            </section>

            {/* ─── Divisão do pagamento + simulador ─── */}
            <section className="be-split" aria-labelledby="be-split-t">
                <div className="be-split__text" data-reveal>
                    <h2 className="be-h2" id="be-split-t">Uma reserva, três partes</h2>
                    <p className="be-lead">A sua comissão sai da parte da Hubros. O host recebe o mesmo valor de sempre e o cliente não paga nada a mais.</p>
                    <p className="be-note">Exemplo com a taxa de 15% da Hubros e o percentual padrão do programa, {SIM_DEFAULTS.percent}% do valor da reserva. A taxa muda conforme o plano do host; o seu percentual fica no aceite dos Termos.</p>
                </div>
                <div data-reveal><Simulator /></div>
            </section>

            {/* ─── O que você indica: fita de espaços ─── */}
            <section className="be-run" aria-labelledby="be-run-t">
                <div className="be-run__side" data-reveal>
                    <h2 className="be-h2" id="be-run-t">O que você indica</h2>
                    <p className="be-lead">Espaços que estão no ar hoje. O seu link leva para o app, onde o cliente escolhe qualquer um deles, por hora.</p>
                    <a className="be-textlink" href="/#spaces">Ver todos os espaços</a>
                </div>
                <div className="be-run__strip" data-reveal>
                    {RUN.map((f) => (
                        <figure className="be-run__frame" key={f.name}>
                            <img src={f.photo} width={f.w} height={f.h} loading="lazy" alt={f.alt} />
                            <figcaption><span>{f.name}</span><span>{f.fact}</span></figcaption>
                        </figure>
                    ))}
                </div>
            </section>

            {/* ─── Regras num parágrafo com imagens ─── */}
            <section className="be-rules" aria-labelledby="be-rules-t">
                <h2 className="be-sr" id="be-rules-t">Regras do programa</h2>
                <p className="be-rules__p" data-reveal>
                    Vale para clientes novos <span className="be-slot"><img src="/blog/hybrid_work.jpg" alt="" loading="lazy" /></span>,
                    por 90 dias <span className="be-slot be-slot--ui" aria-hidden="true">90 dias</span> a partir do link ou do código,
                    em qualquer espaço <span className="be-slot"><img src="/spaces/integrar.jpg" alt="" loading="lazy" /></span>.
                    Host não participa, e a Stone <span className="be-slot be-slot--ui" aria-hidden="true">Stone</span> deposita a comissão na sua conta.
                </p>
                <div className="be-rules__act" data-reveal>
                    <p>A aprovação é feita pela equipe da Hubros e não é automática.</p>
                    {terms?.url
                        ? <a className="be-textlink" href={terms.url} target="_blank" rel="noopener noreferrer">Ler os Termos do programa (PDF)</a>
                        : <span className="be-note">Os Termos do programa aparecem no pedido.</span>}
                </div>
            </section>

            {/* ─── Painel ─── */}
            <section className="be-panel" aria-labelledby="be-panel-t">
                <div data-reveal><PanelFragment /></div>
                <div className="be-panel__text" data-reveal>
                    <h2 className="be-h2" id="be-panel-t">Cada clique, cada centavo</h2>
                    <p className="be-lead">O painel do embaixador mostra os cliques no seu link, os clientes ligados a você, as reservas e as comissões, por dia, por espaço e por campanha.</p>
                    <Link to="/embaixador" className="be-textlink">Entrar no painel</Link>
                </div>
            </section>

            {/* ─── Perguntas ─── */}
            <section className="be-faq" aria-labelledby="be-faq-t">
                <h2 className="be-h2 be-faq__h" id="be-faq-t" data-reveal>Perguntas</h2>
                <div className="be-faq__list" data-reveal>
                    {FAQ.map(([q, a], i) => (
                        <details className="be-faq__item" name="be-faq" key={q} open={i === 0}>
                            <summary>{q}<i aria-hidden="true" /></summary>
                            <p>{a}</p>
                        </details>
                    ))}
                </div>
            </section>

            {/* ─── Fecho em fundo escuro, como a seção de hosts da home ─── */}
            <section className="be-close on-ink" aria-labelledby="be-close-t">
                <div className="be-close__text" data-reveal>
                    <h2 className="be-h2" id="be-close-t">Comece pelo seu código</h2>
                    <p>Conta, código e onde você divulga. Leva poucos minutos, e a resposta chega por e-mail.</p>
                    <Link to="/embaixador" className="btn be-btn-gold be-btn-lg">Quero ser embaixador</Link>
                </div>
                <img className="be-close__photo" src="/blog/host_room.jpg" width="1024" height="1024" loading="lazy" alt="" data-reveal />
            </section>
        </div>
    )
}
