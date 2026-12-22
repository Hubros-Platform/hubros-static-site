// "Como vai aparecer": o card do app com o que já foi preenchido. Só no computador, onde há espaço.
export default function Preview({ name, category, place, price, cover }) {
    return (
        <aside className="hs-preview" aria-hidden="true">
            <p className="hs-preview__title">Como vai aparecer</p>
            <div className="hs-preview__card">
                {cover ? <img src={cover} alt="" /> : <div className="hs-preview__empty">Sua foto de capa</div>}
                <div className="hs-preview__body">
                    <strong>{name || 'Nome do espaço'}</strong>
                    <span>{category || 'Categoria'}</span>
                    <span>{place || 'Cidade'}</span>
                    <b>{price || 'R$ — /hora'}</b>
                </div>
            </div>
        </aside>
    )
}
