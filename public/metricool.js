/*
 * Rastreamento de visitas do Metricool (marca hubros.app).
 *
 * Serve para ler o site junto com o Instagram no Metricool: visitas, páginas e
 * de onde vem o tráfego. Não manda evento nem dado de formulário.
 *
 * Carregado como script clássico, sem bundler, pelos mesmos caminhos do pixel
 * da Meta (ver meta-pixel.js):
 *   - index.html do app React (todas as rotas, inclusive /cadastrar-espaco)
 *   - <head> da landing /espacos/
 *   - <head> das páginas de estudo em /estudos/
 *
 * Não carrega quando:
 *   - a pessoa escolheu "Apenas Essenciais" no aviso de cookies;
 *   - o navegador é automatizado (o prerender do build roda no Puppeteer e
 *     contaria uma visita falsa a cada deploy).
 */
(function () {
    var HASH = '598fe7c479ebe1fe75fb31511b4b15bf';

    if (navigator.webdriver) return;
    try {
        if (localStorage.getItem('hubros_cookie_consent') === 'essential') return;
    } catch (e) { /* localStorage bloqueado: segue sem a checagem */ }
    if (window.beTracker) return;

    /* Snippet oficial do Metricool */
    var head = document.getElementsByTagName('head')[0];
    var script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = 'https://tracker.metricool.com/resources/be.js';
    script.onload = function () {
        if (window.beTracker) window.beTracker.t({ hash: HASH });
    };
    head.appendChild(script);
})();
