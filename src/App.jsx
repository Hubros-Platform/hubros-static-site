import { useEffect, useLayoutEffect, useRef } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { trackPixel } from './lib/metaPixel'
import Seo from './components/Seo'
import ScrollToTop from './components/ScrollToTop'
import Navbar from './components/Navbar/Navbar'
import Hero from './components/Hero/Hero'
import Spaces from './components/Spaces/Spaces'
import Features from './components/Features/Features'
import HowItWorks from './components/HowItWorks/HowItWorks'
import ForHosts from './components/ForHosts/ForHosts'
import AmbassadorBand from './components/AmbassadorBand/AmbassadorBand'
// Depoimentos ocultos temporariamente na home (26/08/2026).
// import Testimonials from './components/Testimonials/Testimonials'
import Waitlist from './components/Waitlist/Waitlist'
import HostSignup from './components/HostSignup/HostSignup'
import FAQ, { FAQ_ITEMS } from './components/FAQ/FAQ'
import CTA from './components/CTA/CTA'
import HelpCenter from './components/HelpCenter/HelpCenter'
import About from './components/About/About'
import Cookies from './components/Legal/Cookies'
import Terms from './components/Legal/Terms'
import Privacy from './components/Legal/Privacy'
import AccountDeletion from './components/Legal/AccountDeletion'
import Careers from './components/Careers/Careers'
import CookieConsent from './components/Legal/CookieConsent'
import AppSheet from './components/AppSheet/AppSheet'
import Footer from './components/Footer/Footer'
import BlogIndex from './components/Blog/BlogIndex'
import BlogPost from './components/Blog/BlogPost'
import BeAmbassador from './components/Ambassador/BeAmbassador'
import AmbassadorPanel from './components/Ambassador/AmbassadorPanel'
import AmbassadorLanding from './components/Ambassador/AmbassadorLanding'

const ORG_SCHEMA = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Hubros',
    url: 'https://hubros.com.br',
    logo: 'https://hubros.com.br/favicon.png',
    sameAs: ['https://www.instagram.com/hubros.app'],
}

const FAQ_SCHEMA = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
    })),
}

const WEBSITE_SCHEMA = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Hubros',
    url: 'https://hubros.com.br',
}

function App() {
    const location = useLocation();
    // O cadastro tem barra própria (marca + etapas): sem menu nem rodapé do site.
    const bare = location.pathname.startsWith('/cadastrar-espaco');

    // Pixel da Meta: o PageView da primeira carga sai do /meta-pixel.js; aqui só as trocas de rota.
    const firstRoute = useRef(true);
    useEffect(() => {
        if (firstRoute.current) { firstRoute.current = false; return; }
        trackPixel('PageView');
    }, [location.pathname]);

    useLayoutEffect(() => {
        // no prerender o HTML tem de sair com tudo visível
        if (navigator.webdriver) return;
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('reveal-active');
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
        );

        // Selecionar todos os blocos relevantes que queremos animar ao rolar
        const revealElements = document.querySelectorAll(`
            .section-title, .section-subtitle, .section-tag,
            .card, .feat-card, .hiw__step, .hiw__visual, 
            .hero__content > *, .hero__qr-card, .cta__box > *,
            .host-banner__inner > *, .footer-grid > *,
            .home-label, .home-h2, .home-lead, .spaces__grid li, .spaces__all, .features__item,
            .hiw__steps > *, .faq__item, .amb-band__cta, .amb-band__visual, .forhosts__title,
            .forhosts__row > *, .cta__inner > *
        `);
        
        revealElements.forEach((el) => {
            // o que já está na tela fica como está: esconder para animar de novo faz a página piscar
            const box = el.getBoundingClientRect();
            if (box.top < window.innerHeight && box.bottom > 0) return;
            if (el.closest('.be, .hs-shell, .am-page')) return; // têm entrada própria
            el.classList.add('reveal-node');
            observer.observe(el);
        });

        return () => observer.disconnect();
    }, [location.pathname]);

    return (
        <>
            <div className="bg-blobs" aria-hidden="true">
                <div className="blob blob-1"></div>
                <div className="blob blob-2"></div>
                <div className="blob blob-3"></div>
                <div className="blob blob-gold-1"></div>
                <div className="blob blob-gold-2"></div>
            </div>
            <ScrollToTop />
            {!bare && <Navbar />}
            {/* troca de página dentro do app entra com um fade; a primeira carga não (o HTML já está na tela) */}
            <main key={location.pathname} className={location.key === 'default' ? undefined : 'page-enter'}>
                <Routes>
                    <Route path="/" element={
                        <>
                            <Seo
                                path="/"
                                title="Hubros | Seu Espaço de Trabalho Ideal"
                                description="Encontre e reserve espaços de coworking, salas e estúdios com facilidade. A plataforma que conecta profissionais a espaços incríveis."
                                schema={[ORG_SCHEMA, WEBSITE_SCHEMA, FAQ_SCHEMA]}
                            />
                            <Hero />
                            <Spaces />
                            <Features />
                            <HowItWorks />
                            <ForHosts />
                            <AmbassadorBand />
                            {/* <Testimonials /> */}
                            <FAQ />
                            <CTA />
                        </>
                    } />
                    <Route path="/blog" element={<BlogIndex />} />
                    <Route path="/blog/:slug" element={<BlogPost />} />
                    <Route path="/ajuda" element={
                        <>
                            <Seo path="/ajuda/" title="Central de Ajuda | Hubros" description="Tire suas dúvidas e fale com o time da Hubros. Suporte para encontrar e reservar espaços de trabalho." />
                            <HelpCenter />
                        </>
                    } />
                    <Route path="/sobre" element={
                        <>
                            <Seo path="/sobre/" title="Sobre a Hubros | Redefinindo o espaço de trabalho" description="Conheça a Hubros: conectamos profissionais e empresas a ambientes de trabalho inspiradores, de forma rápida, flexível e sem burocracia." />
                            <About />
                        </>
                    } />
                    <Route path="/cookies" element={
                        <>
                            <Seo path="/cookies/" title="Política de Cookies | Hubros" description="Saiba como a Hubros utiliza cookies para melhorar a sua experiência na plataforma." />
                            <Cookies />
                        </>
                    } />
                    <Route path="/termos" element={
                        <>
                            <Seo path="/termos/" title="Termos de Uso | Hubros" description="Termos de uso da plataforma Hubros." />
                            <Terms />
                        </>
                    } />
                    <Route path="/privacidade" element={
                        <>
                            <Seo path="/privacidade/" title="Política de Privacidade | Hubros" description="Política de privacidade e tratamento de dados da Hubros." />
                            <Privacy />
                        </>
                    } />
                    <Route path="/excluir-conta" element={
                        <>
                            <Seo path="/excluir-conta/" title="Exclusão de Conta | Hubros" description="Saiba como excluir sua conta Hubros e quais dados são removidos ou retidos." />
                            <AccountDeletion />
                        </>
                    } />
                    <Route path="/trabalhe-conosco" element={
                        <>
                            <Seo path="/trabalhe-conosco/" title="Trabalhe Conosco | Hubros" description="Quer construir a Hubros com a gente? Envie seu perfil e entraremos em contato quando surgir uma oportunidade." />
                            <Careers />
                        </>
                    } />
                    <Route path="/lista-de-espera" element={
                        <>
                            <Seo path="/lista-de-espera/" title="Cadastre seu Espaço | Hubros" description="Tem um coworking, consultório ou sala disponível? Cadastre-se e comece a receber reservas. A Hubros já está no ar." />
                            <Waitlist />
                        </>
                    } />
                    {/* Fora do prerender e do sitemap de propósito: página de conversão (noindex).
                        Enquanto HOST_SIGNUP_ENABLED for false, só encaminha para a lista de espera. */}
                    <Route path="/cadastrar-espaco" element={
                        <>
                            <Seo path="/cadastrar-espaco/" title="Cadastre seu espaço | Hubros" description="Seu espaço vazio pode virar renda. Cadastro gratuito, em poucos minutos." image="/og/hubros-og-host.jpg" />
                            <HostSignup />
                        </>
                    } />
                    {/* Programa de Embaixadores. Nenhuma das três está no prerender nem no sitemap de propósito:
                        /embaixador (área logada) e /a/<CODIGO> (link do embaixador) são páginas de uso, noindex;
                        /seja-embaixador está no prerender e no sitemap (scripts/prerender.mjs). */}
                    <Route path="/seja-embaixador" element={
                        <>
                            <Seo path="/seja-embaixador/" title="Seja embaixador da Hubros | Comissão por reserva" description="Indique a Hubros para a sua audiência e receba uma comissão sobre as reservas dos clientes que você trouxer." />
                            <BeAmbassador />
                        </>
                    } />
                    <Route path="/embaixador" element={<AmbassadorPanel />} />
                    <Route path="/a/:code" element={<AmbassadorLanding />} />
                </Routes>
            </main>
            {!bare && <Footer />}
            <CookieConsent />
            <AppSheet />
        </>
    )
}

export default App

