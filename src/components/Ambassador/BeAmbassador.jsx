import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/affiliates'
import './Ambassador.css'

const STEPS = [
    ['Peça para entrar', 'Crie a sua conta, escolha o seu código e conte como pretende divulgar. A equipe da Hubros analisa cada pedido.'],
    ['Ative a sua carteira', 'Depois de aprovado, você cadastra os dados de recebimento na Stone, que paga a comissão. É uma verificação rápida, feita por você.'],
    ['Divulgue e acompanhe', 'Compartilhe o seu link ou o seu código. Pelo painel você vê cliques, clientes, reservas e comissões.'],
]

// Página pública (/seja-embaixador/). Não cita percentual: ele é definido por embaixador e consta nos Termos.
export default function BeAmbassador() {
    const [terms, setTerms] = useState(null)
    useEffect(() => { api('/affiliates/terms').then(setTerms).catch(() => setTerms(null)) }, [])

    return (
        <section className="am-page">
            <div className="am-wrap">
                <header className="hs-head">
                    <p className="home-label hs-head__label">Programa de Embaixadores</p>
                    <h1 className="hs-title">Indique a Hubros e receba por cada reserva.</h1>
                    <p className="hs-sub">
                        Se você tem uma audiência que usa espaços de trabalho, a Hubros paga uma comissão sobre as reservas
                        feitas pelos clientes que você trouxer. Sem custo para o cliente e sem mudar o que o host recebe.
                    </p>
                </header>

                <div className="am-steps">
                    {STEPS.map(([title, text], i) => (
                        <div className="am-step" key={title}>
                            <span className="am-step__n">0{i + 1}</span>
                            <h3>{title}</h3>
                            <p>{text}</p>
                        </div>
                    ))}
                </div>

                <ul className="am-rules" aria-label="Regras do programa">
                    <li><strong>Comissão sobre reservas pagas.</strong> Vale para qualquer espaço, por 90 dias a partir do momento em que o cliente usa o seu código ou link. O percentual está nos Termos do programa.</li>
                    <li><strong>Só para clientes novos.</strong> O código vale para quem ainda não fez uma reserva paga na Hubros e não pode ser trocado durante os 90 dias.</li>
                    <li><strong>Quem é host não participa.</strong> Para não haver conflito entre divulgar e receber, hosts não podem ser embaixadores.</li>
                    <li><strong>Pagamento pela Stone.</strong> A comissão cai na sua conta de recebimentos, sem você precisar cobrar ninguém.</li>
                </ul>

                <div className="am-cta">
                    <Link to="/embaixador" className="btn btn-primary hs-submit">Quero ser embaixador</Link>
                    {terms?.url && (
                        <a className="hs-link-button" href={terms.url} target="_blank" rel="noopener noreferrer">Ler os Termos do programa (PDF)</a>
                    )}
                </div>
                <p className="am-note">A aprovação é feita pela equipe da Hubros e não é automática.</p>
            </div>
        </section>
    )
}
