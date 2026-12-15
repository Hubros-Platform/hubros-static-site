/*
 * Anota por onde a pessoa ENTROU no site, para o pré-cadastro de espaço dizer de onde veio o lead.
 *
 * Guarda só na aba aberta (sessionStorage), sem cookie e sem identificar ninguém: parâmetros utm,
 * se o link veio de anúncio (fbclid/gclid, sem o valor) e o domínio do site de onde veio. Só sai do
 * navegador se a pessoa enviar o formulário. A primeira página da visita é a que vale.
 *
 * Carregado pelo app (index.html) e pela landing /espacos/.
 */
(function () {
    var KEY = 'hubros_origem';
    try {
        if (sessionStorage.getItem(KEY)) return;
        var query = new URLSearchParams(location.search);
        var data = {};
        ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (name) {
            var value = query.get(name);
            if (value) data[name] = value.slice(0, 80);
        });
        if (query.get('fbclid')) data.click = 'meta';
        else if (query.get('gclid')) data.click = 'google';
        if (document.referrer) {
            var bare = function (host) { return host.replace(/^www\./, ''); };
            var host = new URL(document.referrer).hostname;
            if (bare(host) !== bare(location.hostname)) data.referrer = host.slice(0, 80);
        }
        data.landing = location.pathname.slice(0, 80);
        sessionStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) { /* armazenamento bloqueado: o cadastro segue sem a origem */ }
})();
