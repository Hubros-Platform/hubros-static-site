import { Link } from 'react-router-dom'
import './AmbassadorBand.css'

// Chamada da home para o Programa de Embaixadores (/seja-embaixador/).
// Números do recorte: Travessia, R$ 98/h × 2h = R$ 196; 5% padrão = R$ 9,80 (mesma conta de simulateSplit).
export default function AmbassadorBand() {
    return (
        <section className="amb-band" id="embaixadores" aria-labelledby="amb-band-t">
            <div className="container amb-band__grid">
                <div className="amb-band__text">
                    <p className="home-label">Programa de embaixadores</p>
                    <h2 className="home-h2 amb-band__title" id="amb-band-t">Indique a Hubros e receba por reserva.</h2>
                    <p className="home-lead">
                        Divulgue os espaços da Hubros com o seu link. Quem chega por ele fica ligado a você por 90 dias,
                        e cada reserva paga nesse tempo gera uma comissão, depositada pela Stone na sua conta.
                    </p>
                    <div className="amb-band__cta">
                        <Link to="/seja-embaixador" className="btn btn-primary amb-band__btn">Seja embaixador</Link>
                        <Link to="/embaixador" className="amb-band__link">Já sou embaixador</Link>
                    </div>
                </div>

                <div className="amb-band__visual">
                    <img src="/spaces/travessia.jpg" width="720" height="900" loading="lazy"
                        alt="Consultório do Travessia Espaço Analítico, em Cerqueira César" />
                    <div className="amb-band__card" aria-hidden="true">
                        <p className="amb-band__muted">Reserva de R$ 196,00</p>
                        <p className="amb-band__who">Indicado por <span>MARIA10</span></p>
                        <p className="amb-band__big">+ R$ 9,80</p>
                    </div>
                </div>
            </div>
        </section>
    )
}
