import { Helmet } from 'react-helmet-async'

const SITE_URL = 'https://hubros.com.br'
// Card 1200x630 (proporção de prévia de link). Antes era o favicon quadrado, que o
// WhatsApp mostrava como um ícone gigante. Fonte: scripts/og-card/card.html.
// O WhatsApp guarda a imagem por endereço: ao mudar o card, mude também o nome do arquivo.
const DEFAULT_IMAGE = `${SITE_URL}/og/hubros-og-2.jpg`
const DEFAULT_IMAGE_ALT = 'Hubros: o lugar certo para quem você está se tornando. Escritórios, consultórios, salas e estúdios para reservar pelo app.'

/**
 * Define título, descrição, canonical e Open Graph por rota.
 * Renderizado dentro de cada rota; o prerender captura o <head> resultante.
 *
 * @param {string} [image] - caminho da imagem social (absoluto ou começando com "/").
 *                           Usado em og:image/twitter:image. Sem ela, vale o card padrão da Hubros.
 * @param {string} [type]  - og:type ("website" para páginas, "article" para posts).
 * @param {object|object[]} [schema] - dado(s) structured data JSON-LD (schema.org).
 */
export default function Seo({ title, description, path = '/', image, type = 'website', schema }) {
    const url = `${SITE_URL}${path}`
    const imageUrl = image
        ? (image.startsWith('http') ? image : `${SITE_URL}${image}`)
        : DEFAULT_IMAGE

    return (
        <Helmet>
            <title>{title}</title>
            <meta name="description" content={description} />
            <link rel="canonical" href={url} />
            <meta property="og:type" content={type} />
            <meta property="og:title" content={title} />
            <meta property="og:description" content={description} />
            <meta property="og:url" content={url} />
            <meta property="og:image" content={imageUrl} />
            {!image && <meta property="og:image:width" content="1200" />}
            {!image && <meta property="og:image:height" content="630" />}
            {!image && <meta property="og:image:alt" content={DEFAULT_IMAGE_ALT} />}
            <meta name="twitter:title" content={title} />
            <meta name="twitter:description" content={description} />
            <meta name="twitter:image" content={imageUrl} />
            {schema && (
                <script type="application/ld+json">{JSON.stringify(schema)}</script>
            )}
        </Helmet>
    )
}
