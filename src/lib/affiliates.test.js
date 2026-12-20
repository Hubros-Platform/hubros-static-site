import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
    ApiError, api, buildLink, simulateSplit, buildRequestBody, buildWalletBody, csvFromCommissions, describeApiError, detectPlatform,
    formatBRL, getToken, isFirstToday, normalizeCode, rate, readRememberedCode, readSession, rememberCode, saveSession,
    validateCpf, validateRequest, validateWallet, walletState, SESSION_KEY,
} from './affiliates.js'
import * as a2 from './affiliates.js'

const memory = () => {
    const data = new Map()
    return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k), data }
}

test('normalizeCode aceita 3 a 20 letras ou números e põe em maiúsculas', () => {
    assert.equal(normalizeCode(' maria10 '), 'MARIA10')
    for (const ruim of ['ab', 'a'.repeat(21), 'maria 10', 'maria-10', 'açaí', '', null, undefined]) assert.equal(normalizeCode(ruim), '')
})

test('buildLink: curto, por espaço e com utm limpo', () => {
    assert.equal(buildLink({ code: 'maria10' }), 'https://hubros.com.br/a/MARIA10/')
    assert.equal(buildLink({ code: 'MARIA10', spaceId: 'abc-123' }), 'https://hubros.com.br/espaco/abc-123/?a=MARIA10')
    assert.equal(
        buildLink({ code: 'MARIA10', utmSource: 'Instagram', utmCampaign: 'Black Friday!' }),
        'https://hubros.com.br/a/MARIA10/?utm_source=instagram&utm_campaign=blackfriday')
    assert.equal(buildLink({ code: 'x' }), '')
    // espaço com caractere estranho não entra na URL (cai no link curto)
    assert.equal(buildLink({ code: 'MARIA10', spaceId: '../x' }), 'https://hubros.com.br/a/MARIA10/')
})

test('código lembrado vale por 30 dias e só se for válido', () => {
    const s = memory()
    assert.equal(rememberCode(s, 'lixo!'), false)
    assert.equal(rememberCode(s, 'maria10', 1000), true)
    assert.equal(readRememberedCode(s, 2000), 'MARIA10')
    assert.equal(readRememberedCode(s, 1000 + 31 * 86400000), '')
    s.setItem('hubros_embaixador', '{quebrado')
    assert.equal(readRememberedCode(s), '')
})

test('clique único: só a primeira visita do dia (fuso de Brasília)', () => {
    const s = memory()
    const dia = new Date('2026-12-19T15:00:00Z')
    assert.equal(isFirstToday(s, 'MARIA10', dia), true)
    assert.equal(isFirstToday(s, 'MARIA10', new Date('2026-12-19T20:00:00Z')), false)
    assert.equal(isFirstToday(s, 'OUTRO10', dia), true)               // outro código conta à parte
    assert.equal(isFirstToday(s, 'MARIA10', new Date('2026-12-20T15:00:00Z')), true)
    // 01h UTC ainda é o dia anterior em Brasília: não vira "dia novo" à noite
    const noite = memory()
    assert.equal(isFirstToday(noite, 'MARIA10', new Date('2026-12-19T15:00:00Z')), true)
    assert.equal(isFirstToday(noite, 'MARIA10', new Date('2026-12-20T01:00:00Z')), false)
})

test('plataforma pelo user agent', () => {
    assert.equal(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)'), 'ios')
    assert.equal(detectPlatform('Mozilla/5.0 (Linux; Android 14)'), 'android')
    assert.equal(detectPlatform('Mozilla/5.0 (Macintosh)'), 'desktop')
})

const PEDIDO = {
    code: 'joao10', phone: '(11) 98888-7777', howToPromote: 'Stories e reels sobre coworking.',
    socials: [{ network: 'instagram', handle: '@joao', followers: '12000' }], acceptedTerms: true,
}

test('pedido válido gera o corpo que a lambda espera', () => {
    assert.deepEqual(validateRequest(PEDIDO), {})
    assert.deepEqual(buildRequestBody(PEDIDO, '2026-12'), {
        code: 'JOAO10', phone: '11988887777', howToPromote: 'Stories e reels sobre coworking.',
        socials: [{ network: 'instagram', handle: '@joao', followers: 12000 }], acceptedTerms: true, termsVersion: '2026-12',
    })
})

test('pedido inválido aponta cada campo', () => {
    const erros = validateRequest({ code: 'a', phone: '1', howToPromote: 'curto', socials: [], acceptedTerms: false })
    assert.deepEqual(Object.keys(erros).sort(), ['acceptedTerms', 'code', 'howToPromote', 'phone', 'socials'])
    assert.ok(validateRequest({ ...PEDIDO, socials: [{ network: 'instagram', handle: '', followers: '1' }] }).socials)
    assert.ok(validateRequest({ ...PEDIDO, socials: [{ network: 'instagram', handle: '@a', followers: '' }] }).socials)
    assert.ok(validateRequest({ ...PEDIDO, socials: [{ network: 'instagram', handle: '@a', followers: '-3' }] }).socials)
})

test('CPF com dígito verificador', () => {
    assert.equal(validateCpf('446.487.526-27'), true)
    assert.equal(validateCpf('111.111.111-11'), false)
    assert.equal(validateCpf('446.487.526-28'), false)
    assert.equal(validateCpf('123'), false)
})

const CARTEIRA = {
    document: '44648752627', birthdate: '1990-01-31', motherName: 'Maria Souza', phone: '11988887777', monthlyIncome: '3000',
    occupation: 'Criadora de conteúdo', bank: '260', branch: '0001', branchDigit: '', account: '123456', accountDigit: '7',
    accountType: 'checking', zipCode: '01310-100', street: 'Av. Paulista', number: '100', district: 'Bela Vista',
    complement: '', city: 'São Paulo', state: 'sp',
}

test('carteira PF válida vira o corpo da rota /payments/affiliate/recipient', () => {
    assert.deepEqual(validateWallet(CARTEIRA), {})
    const body = buildWalletBody(CARTEIRA)
    assert.equal(body.document, '44648752627')
    assert.equal(body.bank, '260')
    assert.equal(body.address.state, 'SP')
    assert.equal(body.address.zip_code, '01310100')
    assert.equal(body.type, 'checking')
    assert.equal(buildWalletBody({ ...CARTEIRA, bank: '1' }).bank, '001')  // a Stone exige 3 números
})

test('carteira inválida: banco 000, CPF ruim e campos vazios', () => {
    assert.ok(validateWallet({ ...CARTEIRA, bank: '000' }).bank)
    assert.ok(validateWallet({ ...CARTEIRA, bank: '1234' }).bank)
    assert.ok(validateWallet({ ...CARTEIRA, document: '11111111111' }).document)
    const vazia = validateWallet({})
    for (const campo of ['document', 'birthdate', 'motherName', 'phone', 'bank', 'branch', 'account', 'zipCode', 'street']) assert.ok(vazia[campo], campo)
})

test('situação da carteira: só "active" libera o código', () => {
    assert.equal(walletState('active').key, 'active')
    assert.equal(walletState('affiliation').key, 'review')
    assert.equal(walletState('registration').key, 'review')
    assert.equal(walletState('refused').key, 'refused')
    assert.equal(walletState(undefined).key, 'none')
})

test('números: reais, taxa e CSV com aspas escapadas', () => {
    assert.match(formatBRL(55000).replace(/\s/g, ' '), /R\$ 550,00/)
    assert.equal(rate(1, 4), '25%')
    assert.equal(rate(1, 3), '33,3%')
    assert.equal(rate(1, 0), '—')
    const csv = csvFromCommissions([{ createdAt: '2026-12-10T10:00:00-03:00', spaceName: 'Espaço "Um"', customer: 'Ana S.',
        reservationAmountCents: 10000, percent: 5, commissionCents: 500, status: 'PAID' }])
    assert.equal(csv.split('\n')[1], '"2026-12-10";"Espaço ""Um""";"Ana S.";"100,00";"5";"5,00";"Paga"')
})

test('api: manda token, corpo e query; erro vira ApiError com o corpo', async () => {
    const seen = []
    const fetchImpl = async (url, init) => { seen.push({ url, init }); return { ok: true, status: 200, json: async () => ({ ok: 1 }) } }
    await api('/affiliates/me/stats', { token: 'tok', query: { from: '2026-12-01', to: '' }, fetchImpl })
    assert.match(seen[0].url, /\/pro\/affiliates\/me\/stats\?from=2026-12-01$/)
    assert.equal(seen[0].init.headers.Authorization, 'tok')
    await api('/affiliates', { method: 'POST', body: { a: 1 }, token: 't', fetchImpl })
    assert.equal(seen[1].init.body, '{"a":1}')
    assert.equal(seen[1].init.headers['Content-Type'], 'application/json')
    const falha = async () => ({ ok: false, status: 409, json: async () => ({ code: 'code_taken', message: 'x' }) })
    await assert.rejects(api('/affiliates', { method: 'POST', body: {}, fetchImpl: falha }), (e) => e instanceof ApiError && e.status === 409 && e.body.code === 'code_taken')
    const semCorpo = async () => ({ ok: true, status: 204, json: async () => { throw new Error('vazio') } })
    assert.equal(await api('/affiliates/click', { method: 'POST', body: {}, fetchImpl: semCorpo }), null)
})

test('mensagens de erro da API', () => {
    assert.match(describeApiError(new ApiError(409, { code: 'host_cannot_affiliate' })), /host/)
    assert.match(describeApiError(new ApiError(401, {})), /sessão/)
    assert.match(describeApiError(new ApiError(500, {})), /nosso lado/)
    assert.match(describeApiError(new Error('rede')), /conexão/)
})

test('sessão: usa o token válido e renova perto de vencer (sem trocar o refresh)', async () => {
    const s = memory()
    saveSession(s, { AuthenticationResult: { IdToken: 'id1', RefreshToken: 'ref1', ExpiresIn: 3600 } }, 1000)
    assert.equal(readSession(s).idToken, 'id1')
    assert.equal(await getToken(s, { now: 2000 }), 'id1')

    const seen = []
    const fetchImpl = async (url, init) => {
        seen.push(JSON.parse(init.body))
        return { ok: true, status: 200, json: async () => ({ AuthenticationResult: { IdToken: 'id2', ExpiresIn: 3600 } }) }
    }
    assert.equal(await getToken(s, { now: 1000 + 3600000 - 30000, fetchImpl }), 'id2')
    assert.equal(seen[0].AuthFlow, 'REFRESH_TOKEN_AUTH')
    assert.equal(readSession(s).refreshToken, 'ref1')   // a renovação não devolve refresh novo: mantém o antigo
})

test('sessão: refresh recusado apaga a sessão', async () => {
    const s = memory()
    saveSession(s, { AuthenticationResult: { IdToken: 'id1', RefreshToken: 'ref1', ExpiresIn: 60 } }, 0)
    const fetchImpl = async () => ({ ok: false, status: 400, json: async () => ({ __type: 'NotAuthorizedException' }) })
    assert.equal(await getToken(s, { now: 120000, fetchImpl }), null)
    assert.equal(s.getItem(SESSION_KEY), null)
    assert.equal(await getToken(memory()), null)
})

test('simulador: mesma conta da lambda-payments', () => {
    const r = simulateSplit({ amount: 196, perMonth: 10 })
    assert.equal(r.host, 166.6)       // 85%
    assert.equal(r.hubros, 19.6)      // 15% − 5%
    assert.equal(r.ambassador, 9.8)   // 5%
    assert.equal(r.monthly, 98)
    assert.equal(+(r.host + r.hubros + r.ambassador).toFixed(2), 196)
    // trunca centavos como o backend (floor)
    assert.equal(simulateSplit({ amount: 0.39 }).ambassador, 0.01)
    // teto: Hubros fica com pelo menos 5% mesmo com percentual alto
    const alto = simulateSplit({ amount: 100, percent: 20 })
    assert.equal(alto.ambassador, 10)
    assert.equal(alto.hubros, 5)
    // entrada ruim não quebra
    assert.equal(simulateSplit({ amount: 'x' }).total, 0)
    assert.equal(simulateSplit({ amount: 100, perMonth: -3 }).monthly, 0)
})

test('login social: URL do Cognito com PKCE e leitura do retorno', async () => {
    const url = new URL(a2.buildAuthorizeUrl({ domain: 'https://auth.hubros.com.br', clientId: 'c1', redirectUri: 'https://hubros.com.br/embaixador/', provider: 'Google', challenge: 'ch', state: 'st' }))
    assert.equal(url.pathname, '/oauth2/authorize')
    assert.equal(url.searchParams.get('identity_provider'), 'Google')
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
    assert.equal(url.searchParams.get('redirect_uri'), 'https://hubros.com.br/embaixador/')
    assert.deepEqual(a2.parseCallback('?code=abc&state=st'), { code: 'abc', state: 'st' })
    assert.equal(a2.parseCallback('?error=invalid_request&error_description=PreSignUp+failed+Already+found+an+entry+for+username').retry, true)
    assert.equal(a2.parseCallback('?error=access_denied').retry, false)
    assert.equal(a2.parseCallback(''), null)
})

test('login social: troca o code, confere o state e grava a sessão', async () => {
    const store = new Map(); const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }
    const opts = { storage, domain: 'https://auth.x', clientId: 'c1', redirectUri: 'https://r/' }
    const url = new URL(await a2.startSocialLogin('Google', opts))
    const state = url.searchParams.get('state')
    let sent
    const fetchImpl = async (u, init) => { sent = { u, body: new URLSearchParams(init.body) }; return { ok: true, json: async () => ({ id_token: 'id', refresh_token: 'rf', expires_in: 3600 }) } }
    const s = await a2.finishSocialLogin(storage, { code: 'abc', state }, { ...opts, fetchImpl, now: 0 })
    assert.equal(sent.u, 'https://auth.x/oauth2/token')
    assert.equal(sent.body.get('code_verifier').length > 40, true)
    assert.equal(s.idToken, 'id'); assert.equal(s.refreshToken, 'rf'); assert.equal(s.expiresAt, 3600000)
    await assert.rejects(a2.finishSocialLogin(storage, { code: 'abc', state }, { ...opts, fetchImpl }))   // pkce já usado
})
