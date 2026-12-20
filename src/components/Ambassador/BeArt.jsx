// Ilustrações planas da página /seja-embaixador/, nas cores da marca (tinta, dourado, creme).
// Desenhadas em código para não depender de imagem gerada; cada categoria pode trocar por uma foto
// em public/embaixador/cat-<id>.jpg depois (ver CATEGORIES em BeAmbassador.jsx).
const INK = '#0B0B0C'
const GOLD = '#D6BB87'
const CREAM = '#F5F3ED'
const MUTED = '#9A9483'
const WHITE = '#FFFFFF'

const Frame = ({ children, label }) => (
    <svg viewBox="0 0 240 160" role="img" aria-label={label} className="be-art">
        <rect width="240" height="160" fill="#E7E3D8" />
        <rect y="122" width="240" height="38" fill="#DCD6C8" />
        {children}
    </svg>
)

export const CATEGORY_ART = {
    office: (l) => (
        <Frame label={l}>
            <rect x="150" y="26" width="60" height="44" rx="3" fill={WHITE} /><rect x="156" y="32" width="48" height="4" fill={GOLD} /><rect x="156" y="42" width="34" height="3" fill={MUTED} /><rect x="156" y="50" width="40" height="3" fill={MUTED} />
            <rect x="40" y="96" width="140" height="8" rx="2" fill={INK} /><rect x="50" y="104" width="6" height="30" fill={INK} /><rect x="164" y="104" width="6" height="30" fill={INK} />
            <rect x="78" y="58" width="56" height="36" rx="3" fill={INK} /><rect x="82" y="62" width="48" height="26" fill={GOLD} /><rect x="102" y="94" width="8" height="3" fill={INK} />
            <rect x="140" y="84" width="22" height="12" rx="2" fill={WHITE} /><circle cx="60" cy="88" r="7" fill={WHITE} /><rect x="58" y="78" width="4" height="4" fill={MUTED} />
        </Frame>
    ),
    beauty: (l) => (
        <Frame label={l}>
            <ellipse cx="120" cy="58" rx="34" ry="40" fill={WHITE} stroke={GOLD} strokeWidth="6" />
            <rect x="60" y="100" width="120" height="8" rx="2" fill={INK} />
            <rect x="74" y="86" width="8" height="14" rx="2" fill={GOLD} /><rect x="88" y="82" width="10" height="18" rx="3" fill={MUTED} /><rect x="150" y="88" width="16" height="12" rx="3" fill={GOLD} />
            <path d="M96 150v-30h48v30" fill={INK} /><rect x="90" y="116" width="60" height="10" rx="5" fill={INK} />
        </Frame>
    ),
    health: (l) => (
        <Frame label={l}>
            <rect x="34" y="84" width="92" height="30" rx="8" fill={GOLD} /><rect x="34" y="70" width="22" height="44" rx="8" fill={GOLD} /><rect x="40" y="114" width="6" height="14" fill={INK} /><rect x="114" y="114" width="6" height="14" fill={INK} />
            <rect x="150" y="76" width="26" height="40" rx="6" fill={INK} /><rect x="156" y="116" width="4" height="14" fill={INK} /><rect x="166" y="116" width="4" height="14" fill={INK} />
            <rect x="160" y="24" width="44" height="44" rx="22" fill={WHITE} /><rect x="178" y="34" width="8" height="24" fill={INK} /><rect x="170" y="42" width="24" height="8" fill={INK} />
            <path d="M200 120c0-14 10-14 10-28" stroke={MUTED} strokeWidth="4" fill="none" /><circle cx="210" cy="88" r="8" fill={MUTED} />
        </Frame>
    ),
    image: (l) => (
        <Frame label={l}>
            <path d="M150 20l50 0 0 100-50 0z" fill={WHITE} />
            <rect x="72" y="50" width="56" height="36" rx="6" fill={INK} /><circle cx="100" cy="68" r="12" fill={GOLD} /><circle cx="100" cy="68" r="6" fill={INK} /><rect x="80" y="44" width="16" height="8" rx="2" fill={INK} />
            <path d="M100 86l-24 46M100 86l24 46M100 86v46" stroke={INK} strokeWidth="4" />
            <rect x="30" y="24" width="10" height="70" fill={MUTED} /><path d="M18 22h34l-6 18H24z" fill={GOLD} />
        </Frame>
    ),
    education: (l) => (
        <Frame label={l}>
            <rect x="40" y="22" width="110" height="66" rx="3" fill={INK} /><path d="M52 66l16-18 14 12 18-22 20 28" stroke={GOLD} strokeWidth="4" fill="none" /><rect x="52" y="34" width="34" height="4" fill={WHITE} />
            <rect x="160" y="60" width="44" height="6" rx="2" fill={INK} /><rect x="168" y="66" width="4" height="40" fill={INK} /><rect x="192" y="66" width="4" height="40" fill={INK} />
            <rect x="166" y="40" width="14" height="20" rx="2" fill={GOLD} /><rect x="182" y="46" width="10" height="14" rx="2" fill={WHITE} />
            <rect x="50" y="104" width="30" height="20" rx="3" fill={MUTED} /><rect x="96" y="104" width="30" height="20" rx="3" fill={MUTED} />
        </Frame>
    ),
    events: (l) => (
        <Frame label={l}>
            <path d="M40 20h160v12H40z" fill={INK} /><path d="M60 32l-18 40h36zM120 32l-18 40h36zM180 32l-18 40h36z" fill={GOLD} opacity=".55" />
            <rect x="30" y="96" width="180" height="14" fill={INK} />
            <circle cx="76" cy="84" r="9" fill={WHITE} /><rect x="68" y="92" width="16" height="4" fill={WHITE} />
            <circle cx="120" cy="80" r="10" fill={GOLD} /><circle cx="164" cy="84" r="9" fill={WHITE} />
            <rect x="60" y="130" width="14" height="14" rx="7" fill={MUTED} /><rect x="96" y="130" width="14" height="14" rx="7" fill={MUTED} /><rect x="132" y="130" width="14" height="14" rx="7" fill={MUTED} /><rect x="168" y="130" width="14" height="14" rx="7" fill={MUTED} />
        </Frame>
    ),
    fashion: (l) => (
        <Frame label={l}>
            <rect x="30" y="24" width="120" height="5" fill={INK} /><rect x="38" y="29" width="4" height="96" fill={INK} />
            <path d="M70 30l-12 10 6 50h28l6-50-12-10z" fill={GOLD} /><path d="M108 30l-10 8 4 54h24l4-54-10-8z" fill={WHITE} />
            <path d="M176 44c0-10 16-10 16 0v12l10 30h-36l10-30z" fill={INK} /><rect x="182" y="86" width="4" height="40" fill={INK} /><rect x="170" y="124" width="28" height="4" fill={INK} />
        </Frame>
    ),
    tech: (l) => (
        <Frame label={l}>
            <rect x="60" y="40" width="120" height="70" rx="6" fill={INK} /><rect x="68" y="48" width="104" height="54" fill="#1E1E20" />
            <rect x="76" y="58" width="40" height="4" fill={GOLD} /><rect x="84" y="68" width="56" height="4" fill={WHITE} /><rect x="84" y="78" width="36" height="4" fill={MUTED} /><rect x="76" y="88" width="24" height="4" fill={GOLD} />
            <path d="M44 112h152l-10 12H54z" fill={INK} />
            <rect x="196" y="24" width="22" height="34" rx="4" fill={GOLD} /><circle cx="207" cy="50" r="2" fill={INK} />
        </Frame>
    ),
}

/** Linha do tempo dos 90 dias (seção de regras): horizontal no desktop, vertical no celular. */
export function WindowTimeline() {
    return (
        <ol className="be-tl">
            <li className="be-tl__stop be-tl__stop--start">
                <span className="be-tl__dot" aria-hidden="true"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M4 10.5l4 4 8-9" stroke={GOLD} strokeWidth="3" fill="none" strokeLinecap="round" /></svg></span>
                <strong>Dia 0</strong><span>O cliente abre o seu link ou digita o seu código</span>
            </li>
            <li className="be-tl__stop be-tl__stop--window">
                <span className="be-tl__track" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i}>R$</i>)}</span>
                <strong>Por 90 dias</strong><span>Cada reserva paga, em qualquer espaço, gera a sua comissão</span>
            </li>
            <li className="be-tl__stop be-tl__stop--end">
                <span className="be-tl__dot be-tl__dot--end" aria-hidden="true" />
                <strong>Dia 91</strong><span>O vínculo termina</span>
            </li>
        </ol>
    )
}

/** Documento do Termo (seção de regras). */
export function TermsArt() {
    return (
        <svg viewBox="0 0 200 200" className="be-terms-art" aria-hidden="true">
            <rect x="34" y="18" width="120" height="156" rx="8" fill={WHITE} />
            <rect x="52" y="40" width="70" height="8" rx="2" fill={INK} />
            {[64, 78, 92, 106, 120].map((y, i) => <rect key={y} x="52" y={y} width={i % 2 ? 66 : 84} height="5" rx="2" fill="#DCD6C8" />)}
            <rect x="52" y="140" width="40" height="4" rx="2" fill={MUTED} />
            <circle cx="148" cy="148" r="30" fill={GOLD} /><path d="M134 148l10 10 18-20" stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="0" y="186" width="200" height="0" fill={CREAM} />
        </svg>
    )
}

/** Host + espaço novo (seção "Traga espaços novos"). */
export function NewSpaceArt() {
    return (
        <svg viewBox="0 0 320 220" className="be-newspace-art" role="img" aria-label="Ilustração de uma porta de espaço com a placa Hubros e um convite">
            <rect width="320" height="220" rx="16" fill="#E7E3D8" />
            <rect x="40" y="50" width="130" height="150" fill={WHITE} /><rect x="62" y="80" width="86" height="120" fill={INK} /><circle cx="134" cy="142" r="4" fill={GOLD} />
            <rect x="72" y="58" width="66" height="16" rx="3" fill={GOLD} /><text x="105" y="70" textAnchor="middle" fontSize="11" fontWeight="800" fill={INK}>HUBROS</text>
            <rect x="190" y="60" width="100" height="70" rx="10" fill={WHITE} /><path d="M206 116l-10 18 22-10" fill={WHITE} />
            <rect x="204" y="76" width="50" height="7" rx="3" fill={INK} /><rect x="204" y="90" width="72" height="5" rx="2" fill="#DCD6C8" /><rect x="204" y="101" width="60" height="5" rx="2" fill="#DCD6C8" />
            <circle cx="262" cy="170" r="22" fill={GOLD} /><path d="M262 158v24M250 170h24" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        </svg>
    )
}
