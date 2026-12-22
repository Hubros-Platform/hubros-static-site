import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { readdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const PORT = 4178
const ORIGIN = `http://localhost:${PORT}`
const DIST = fileURLToPath(new URL('../dist', import.meta.url))
// Caminho do Chrome: configurável via CHROME_PATH (usado no CI/GitHub Actions),
// com fallback para o Chrome do macOS no ambiente local.
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BLOG_DIR = fileURLToPath(new URL('../src/data/blog', import.meta.url))

// Busca dinamicamente os posts do blog
let blogRoutes = []
if (existsSync(BLOG_DIR)) {
    const blogFiles = readdirSync(BLOG_DIR).filter(f => f.endsWith('.md'))
    blogRoutes = blogFiles.map(f => `/blog/${f.replace('.md', '')}`)
}

// Rotas a pré-renderizar (precisa espelhar as <Route> em src/App.jsx).
// Navegação com novas tentativas. Espera o "load" da página, não a rede ociosa: Termos e
// Privacidade embutem PDFs de um bucket S3 cujo carregamento às vezes fica pendurado, e com
// "networkidle0" isso estourava as três tentativas e derrubava o deploy inteiro.
// A rede ociosa vira uma espera curta e opcional depois que o React monta (ver main()).
async function gotoWithRetry(page, url, tries = 3) {
    for (let attempt = 1; ; attempt++) {
        try {
            return await page.goto(url, { waitUntil: 'load', timeout: 30000 })
        } catch (err) {
            if (attempt >= tries) throw err
            console.warn(`⚠ prerender ${url}: tentativa ${attempt}/${tries} falhou (${err.name}), tentando de novo`)
        }
    }
}

const ROUTES = ['/', '/ajuda', '/sobre', '/cookies', '/termos', '/privacidade', '/excluir-conta', '/trabalhe-conosco', '/lista-de-espera', '/seja-embaixador', '/blog', ...blogRoutes]

// /cadastrar-espaco não é pré-renderizado (o formulário só existe no navegador), mas precisa de um
// HTML próprio: quem monta a prévia do link no WhatsApp não roda JavaScript e veria a da home.
// data-rh deixa o react-helmet substituir estas tags em vez de duplicar.
function cadastroHtml(shell) {
    const title = 'Cadastre seu espaço | Hubros'
    const description = 'Seu espaço vazio pode virar renda. Cadastro gratuito, em poucos minutos.'
    const url = 'https://hubros.com.br/cadastrar-espaco/'
    const image = 'https://hubros.com.br/og/hubros-og-host.jpg'
    const meta = (attr, key, value) => `<meta data-rh="true" ${attr}="${key}" content="${value}">`
    const tags = [
        meta('name', 'description', description),
        meta('property', 'og:type', 'website'),
        meta('property', 'og:title', title),
        meta('property', 'og:description', description),
        meta('property', 'og:url', url),
        meta('property', 'og:image', image),
        meta('property', 'og:image:width', '1200'),
        meta('property', 'og:image:height', '630'),
        meta('name', 'twitter:title', title),
        meta('name', 'twitter:description', description),
        meta('name', 'twitter:image', image),
        `<link data-rh="true" rel="canonical" href="${url}">`,
    ].join('\n    ')
    return shell
        .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
        .replace('</head>', () => `    ${tags}\n  </head>`)
        .replace('<html lang="pt-BR">', '<html lang="pt-BR" class="rota-sem-html">')
}

async function waitForServer(url, timeoutMs = 20000) {
    const start = Date.now()
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch(url)
            if (res.ok) return
        } catch {
            // servidor ainda subindo
        }
        await new Promise((r) => setTimeout(r, 250))
    }
    throw new Error(`Servidor de preview não respondeu em ${timeoutMs}ms`)
}

async function main() {
    const server = spawn(
        'npx',
        ['vite', 'preview', '--port', String(PORT), '--strictPort'],
        { stdio: 'ignore', cwd: fileURLToPath(new URL('..', import.meta.url)) }
    )

    try {
        await waitForServer(ORIGIN)
        // o HTML cru do Vite, antes de a home pré-renderizada o sobrescrever
        const shell = await readFile(join(DIST, 'index.html'), 'utf8')

        const browser = await puppeteer.launch({
            executablePath: CHROME,
            headless: true,
            // O Chrome do CI não tem GPU. Sem o renderizador de software liberado, as versões
            // recentes não criam WebGL e o hero 3D (Three.js) cai no fallback estático.
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
        })
        for (const route of ROUTES) {
            // Aba nova por rota: o PDF embutido em Termos e Privacidade deixa conexão pendurada,
            // e numa aba reaproveitada isso contaminava todas as páginas seguintes.
            const page = await browser.newPage()
            // Sem isto o aviso de cookies entra aberto no HTML publicado e pisca para quem já respondeu.
            await page.evaluateOnNewDocument(() => localStorage.setItem('hubros_cookie_consent', 'essential'))
            await gotoWithRetry(page, ORIGIN + route)
            // Garante que o React montou e o Helmet definiu o <title>.
            await page.waitForFunction(
                () => document.querySelector('#root')?.childElementCount > 0 && !!document.title,
                { timeout: 15000 }
            )
            // Dá tempo pra fontes e imagens terminarem, sem travar em requisição pendurada.
            await page.waitForNetworkIdle({ idleTime: 500, timeout: 8000 }).catch(() => {
                console.warn(`⚠ prerender ${route}: rede não ficou ociosa em 8s, seguindo com o HTML já montado`)
            })
            let html = await page.evaluate(
                () => '<!doctype html>\n' + document.documentElement.outerHTML
            )
            // O HTML da home também é o que o servidor entrega para as rotas sem arquivo próprio
            // (/cadastrar-espaco, /embaixador, /a/<código>): nelas, esvazia antes de a home aparecer.
            if (route === '/') {
                html = html.replace('</body>', () => `<script>if(!/^\\/(index\\.html)?$/.test(location.pathname)){document.getElementById('root').innerHTML='';document.documentElement.classList.add('rota-sem-html')}</script></body>`)
            }
            const outPath =
                route === '/' ? join(DIST, 'index.html') : join(DIST, route, 'index.html')
            await mkdir(dirname(outPath), { recursive: true })
            await writeFile(outPath, html, 'utf8')
            await page.close().catch(() => {})
            console.log(`✓ prerender ${route} → ${outPath.replace(DIST, 'dist')}`)
        }

        await mkdir(join(DIST, 'cadastrar-espaco'), { recursive: true })
        await writeFile(join(DIST, 'cadastrar-espaco', 'index.html'), cadastroHtml(shell), 'utf8')
        console.log('✓ cadastrar-espaco (só cabeçalho)')

        // Gera o sitemap.xml automaticamente.
        // ROUTES são as rotas do React (pré-renderizadas acima). STATIC_PAGES são
        // páginas HTML avulsas servidas direto de public/ — não passam pelo
        // prerender, mas precisam entrar no sitemap para o Google achá-las, já
        // que nenhum link do site aponta para elas.
        const STATIC_PAGES = ['/espacos', '/estudos/hora-vazia', '/estudos/hora-vazia-saude', '/estudos/hora-vazia-escritorio']
        const allUrls = [...ROUTES, ...STATIC_PAGES]
        const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map(route => `  <url>
    <loc>https://hubros.com.br${route === '/' ? '' : route}/</loc>
    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>
    <changefreq>${route.startsWith('/blog') ? 'weekly' : 'monthly'}</changefreq>
    <priority>${route === '/' ? '1.0' : route.startsWith('/blog') ? '0.8' : '0.6'}</priority>
  </url>`).join('\n')}
</urlset>`
        await writeFile(join(DIST, 'sitemap.xml'), sitemap, 'utf8')
        console.log(`✓ sitemap.xml gerado com sucesso com ${allUrls.length} rotas`)

        await browser.close()
    } finally {
        server.kill('SIGTERM')
    }
}

main().catch((err) => {
    console.error('Falha no prerender:', err)
    process.exit(1)
})
