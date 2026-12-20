// Programa de Embaixadores no site: validação, montagem dos pedidos, links, sessão e chamadas à API.
// Tudo que não é tela fica aqui, sem React, para testar com `node --test`.
import { AFFILIATES_API_URL, COGNITO_WEB_LOGIN_CLIENT_ID } from '../config/affiliates.js'
import { COGNITO_REGION } from '../config/hostSignup.js'
import { initiateAuth, refreshAuth } from './cognito.js'
import { isValidPhone, onlyDigits } from './hostSignup.js'

export const SITE_ORIGIN = 'https://hubros.com.br'
export const CODE_STORAGE_KEY = 'hubros_embaixador'
export const CODE_REMEMBER_DAYS = 30
export const SESSION_KEY = 'hubros_embaixador_sessao'

export const NETWORKS = [
    ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['x', 'X (Twitter)'],
    ['facebook', 'Facebook'], ['linkedin', 'LinkedIn'], ['kwai', 'Kwai'], ['twitch', 'Twitch'],
    ['blog', 'Blog ou site'], ['outro', 'Outro'],
]
export const MAX_SOCIALS = 5
export const LIMITS = { howToPromote: 500, handle: 80 }

// ── Código e links ──────────────────────────────────────────────────────────

export function normalizeCode(value) {
    const code = String(value ?? '').trim().toUpperCase()
    return /^[A-Z0-9]{3,20}$/.test(code) ? code : ''
}

// Mesmo recorte que a lambda faz (letras, números, "-" e "_"): utm e espaço sem lixo na URL.
const slug = (value, max = 40) => String(value ?? '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, max)

export function buildLink({ code, spaceId, utmSource, utmCampaign } = {}) {
    const c = normalizeCode(code)
    if (!c) return ''
    const params = new URLSearchParams()
    const space = String(spaceId ?? '').trim()
    const base = space && /^[A-Za-z0-9_-]{1,80}$/.test(space)
        ? `${SITE_ORIGIN}/espaco/${space}/`    // a barra antes do "?" é obrigatória: o S3 perde a query sem ela
        : `${SITE_ORIGIN}/a/${c}/`
    if (base.includes('/espaco/')) params.set('a', c)
    if (slug(utmSource)) params.set('utm_source', slug(utmSource))
    if (slug(utmCampaign)) params.set('utm_campaign', slug(utmCampaign))
    const query = params.toString()
    return query ? `${base}?${query}` : base
}

// ── Código lembrado no navegador (para o app e o cadastro) ──────────────────

export function rememberCode(storage, code, now = Date.now()) {
    const c = normalizeCode(code)
    if (!c) return false
    try {
        storage.setItem(CODE_STORAGE_KEY, JSON.stringify({ code: c, until: now + CODE_REMEMBER_DAYS * 86400000 }))
        return true
    } catch {
        return false
    }
}

export function readRememberedCode(storage, now = Date.now()) {
    try {
        const saved = JSON.parse(storage.getItem(CODE_STORAGE_KEY) || 'null')
        return saved && saved.until > now ? normalizeCode(saved.code) : ''
    } catch {
        return ''
    }
}

// "Clique único": o navegador guarda o dia do último clique de cada código e só manda `firstToday`
// na primeira visita do dia. O servidor não guarda nada que identifique a pessoa.
export function isFirstToday(storage, code, now = new Date()) {
    const key = `${CODE_STORAGE_KEY}_clique_${normalizeCode(code)}`
    const today = new Date(now.getTime() - 3 * 3600000).toISOString().slice(0, 10) // dia no fuso de Brasília
    try {
        if (storage.getItem(key) === today) return false
        storage.setItem(key, today)
    } catch {
        // sem storage: conta como visita nova
    }
    return true
}

export function detectPlatform(userAgent = '') {
    if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios'
    if (/Android/i.test(userAgent)) return 'android'
    return 'desktop'
}

// ── Pedido para ser embaixador ──────────────────────────────────────────────

export function validateRequest(form) {
    const errors = {}
    if (!normalizeCode(form.code)) errors.code = 'Use de 3 a 20 letras ou números, sem espaços.'
    if (!isValidPhone(form.phone)) errors.phone = 'Informe um celular com DDD.'
    if (String(form.howToPromote || '').trim().length < 10) errors.howToPromote = 'Conte, em poucas palavras, como pretende divulgar a Hubros.'
    const socials = form.socials || []
    if (socials.length < 1) errors.socials = 'Informe pelo menos uma rede ou canal.'
    else if (socials.some((s) => !s.network || !String(s.handle || '').trim() || !(Number(s.followers) >= 0) || String(s.followers) === '')) {
        errors.socials = 'Preencha rede, perfil e número de seguidores de cada linha.'
    }
    if (!form.acceptedTerms) errors.acceptedTerms = 'É preciso aceitar os termos do programa.'
    return errors
}

export function buildRequestBody(form, termsVersion) {
    return {
        code: normalizeCode(form.code),
        phone: onlyDigits(form.phone),
        howToPromote: String(form.howToPromote).trim().slice(0, LIMITS.howToPromote),
        socials: (form.socials || []).slice(0, MAX_SOCIALS).map((s) => ({
            network: s.network, handle: String(s.handle).trim().slice(0, LIMITS.handle),
            followers: Math.max(0, Math.floor(Number(s.followers))),
        })),
        acceptedTerms: form.acceptedTerms === true,
        termsVersion,
    }
}

// ── Carteira (recebedor na Stone), pessoa física ────────────────────────────

export const ACCOUNT_TYPES = [['checking', 'Conta corrente'], ['savings', 'Conta poupança']]

export function validateCpf(value) {
    const d = onlyDigits(value)
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false
    const check = (len) => {
        let sum = 0
        for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i)
        const rest = (sum * 10) % 11
        return (rest === 10 ? 0 : rest) === Number(d[len])
    }
    return check(9) && check(10)
}

export function validateWallet(form) {
    const errors = {}
    if (!validateCpf(form.document)) errors.document = 'CPF inválido.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.birthdate || '')) errors.birthdate = 'Informe a data de nascimento.'
    if (String(form.motherName || '').trim().length < 3) errors.motherName = 'Informe o nome da mãe.'
    if (!isValidPhone(form.phone)) errors.phone = 'Informe um celular com DDD.'
    if (!(Number(form.monthlyIncome) > 0)) errors.monthlyIncome = 'Informe a renda mensal aproximada.'
    if (String(form.occupation || '').trim().length < 2) errors.occupation = 'Informe a sua ocupação.'
    const bank = onlyDigits(form.bank)
    if (bank.length < 1 || bank.length > 3 || /^0+$/.test(bank)) errors.bank = 'Use os 3 números do código do banco (ex.: 001, 260, 341).'
    if (!onlyDigits(form.branch)) errors.branch = 'Informe a agência.'
    if (!onlyDigits(form.account)) errors.account = 'Informe o número da conta.'
    if (!String(form.accountDigit || '').trim()) errors.accountDigit = 'Informe o dígito.'
    if (onlyDigits(form.zipCode).length !== 8) errors.zipCode = 'Informe o CEP.'
    for (const [key, label] of [['street', 'a rua'], ['number', 'o número'], ['district', 'o bairro'], ['city', 'a cidade']]) {
        if (!String(form[key] || '').trim()) errors[key] = `Informe ${label}.`
    }
    if (String(form.state || '').length !== 2) errors.state = 'UF.'
    return errors
}

export function buildWalletBody(form) {
    return {
        document: onlyDigits(form.document), document_type: 'individual',
        birthdate: form.birthdate, mother_name: String(form.motherName).trim(),
        phone: onlyDigits(form.phone), monthly_income: Number(form.monthlyIncome),
        professional_occupation: String(form.occupation).trim(),
        address: {
            zip_code: onlyDigits(form.zipCode), street: String(form.street).trim(), street_number: String(form.number).trim(),
            neighborhood: String(form.district).trim(), complementary: String(form.complement || '').trim(),
            city: String(form.city).trim(), state: String(form.state).toUpperCase(),
        },
        bank: onlyDigits(form.bank).padStart(3, '0'), branch_number: onlyDigits(form.branch),
        branch_check_digit: String(form.branchDigit || '').trim(),
        account_number: onlyDigits(form.account), account_check_digit: String(form.accountDigit).trim(),
        type: form.accountType === 'savings' ? 'savings' : 'checking',
    }
}

// Situação da carteira na Stone → o que mostrar. `active` é o único que libera o código.
export function walletState(recipientStatus) {
    switch (recipientStatus) {
        case 'active': return { key: 'active', label: 'Carteira ativa', tone: 'ok' }
        case 'refused': return { key: 'refused', label: 'A Stone não aprovou o cadastro', tone: 'bad' }
        case 'affiliation': case 'registration':
            return { key: 'review', label: 'Em análise na Stone', tone: 'wait' }
        default: return { key: 'none', label: 'Carteira ainda não criada', tone: 'wait' }
    }
}

// ── Números ─────────────────────────────────────────────────────────────────

export const formatBRL = (cents) =>
    (Number(cents || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const formatInt = (n) => Number(n || 0).toLocaleString('pt-BR')

export function rate(part, whole) {
    const p = Number(part || 0), w = Number(whole || 0)
    return w > 0 ? `${Math.round((p / w) * 1000) / 10}%`.replace('.', ',') : '—'
}

export function csvFromCommissions(items) {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const head = ['Data', 'Espaço', 'Cliente', 'Valor da reserva', 'Percentual', 'Comissão', 'Situação']
    const labels = { PAID: 'Paga', AVAILABLE: 'Disponível', TRANSFERRED: 'Transferida', REFUNDED: 'Estornada' }
    const rows = items.map((i) => [
        String(i.createdAt || '').slice(0, 10), i.spaceName || '', i.customer || '',
        (Number(i.reservationAmountCents || 0) / 100).toFixed(2).replace('.', ','),
        i.percent != null ? String(i.percent).replace('.', ',') : '',
        (Number(i.commissionCents || 0) / 100).toFixed(2).replace('.', ','), labels[i.status] || i.status || '',
    ])
    return [head, ...rows].map((r) => r.map(esc).join(';')).join('\n')
}

// ── API ─────────────────────────────────────────────────────────────────────

export class ApiError extends Error {
    constructor(status, body) {
        super((body && (body.message || body.error)) || `HTTP ${status}`)
        this.name = 'ApiError'
        this.status = status
        this.body = body || {}
    }
}

export async function api(path, { method = 'GET', body, token, query, fetchImpl = fetch } = {}) {
    const qs = query ? `?${new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== ''))}` : ''
    const response = await fetchImpl(`${AFFILIATES_API_URL}${path}${qs}`, {
        method,
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: token } : {}) },
        body: body ? JSON.stringify(body) : undefined,
    })
    let data = null
    try { data = await response.json() } catch { /* 204 ou corpo vazio */ }
    if (!response.ok) throw new ApiError(response.status, data)
    return data
}

// Mensagens para o embaixador. O servidor manda `code` nos casos de regra de negócio.
export function describeApiError(error) {
    if (!error || error.name !== 'ApiError') return 'Sem conexão. Verifique a internet e tente de novo.'
    const code = error.body && error.body.code
    const known = {
        host_cannot_affiliate: 'Quem é host da Hubros não pode ser embaixador.',
        code_taken: 'Este código não está disponível. Escolha outro.',
        terms_outdated: 'Os termos foram atualizados. Leia a versão atual e aceite de novo.',
        terms_not_published: 'O programa ainda não abriu. Tente novamente em breve.',
        not_approved: 'A carteira só pode ser criada depois que o seu pedido for aprovado.',
    }
    if (known[code]) return known[code]
    if (error.status === 401) return 'Sua sessão venceu. Entre de novo.'
    if (error.status === 429) return 'Muitas tentativas. Aguarde um pouco e tente de novo.'
    if (error.status >= 500) return 'Algo deu errado do nosso lado. Tente de novo em instantes.'
    return error.message || 'Não foi possível concluir. Tente de novo.'
}

// ── Sessão (login por e-mail e senha; só ligada com COGNITO_WEB_LOGIN_CLIENT_ID) ──

const authOptions = (fetchImpl) => ({ region: COGNITO_REGION, ...(fetchImpl ? { fetchImpl } : {}) })

export function saveSession(storage, result, now = Date.now(), previous = {}) {
    const auth = result.AuthenticationResult || {}
    const session = {
        idToken: auth.IdToken, refreshToken: auth.RefreshToken || previous.refreshToken,
        expiresAt: now + (Number(auth.ExpiresIn) || 3600) * 1000,
    }
    storage.setItem(SESSION_KEY, JSON.stringify(session))
    return session
}

export function readSession(storage) {
    try {
        const s = JSON.parse(storage.getItem(SESSION_KEY) || 'null')
        return s && s.idToken && s.refreshToken ? s : null
    } catch {
        return null
    }
}

export const clearSession = (storage) => storage.removeItem(SESSION_KEY)

export async function signIn(storage, { email, password }, { fetchImpl, now } = {}) {
    const result = await initiateAuth({ clientId: COGNITO_WEB_LOGIN_CLIENT_ID, email, password }, authOptions(fetchImpl))
    if (!result.AuthenticationResult) throw new Error('Este login pede uma etapa extra que o site ainda não faz. Use o app.')
    return saveSession(storage, result, now)
}

// Token válido para a API: renova 60 s antes de vencer. Sem sessão ou com refresh recusado, apaga e devolve null.
export async function getToken(storage, { fetchImpl, now = Date.now() } = {}) {
    const session = readSession(storage)
    if (!session) return null
    if (session.expiresAt - 60000 > now) return session.idToken
    try {
        const result = await refreshAuth({ clientId: COGNITO_WEB_LOGIN_CLIENT_ID, refreshToken: session.refreshToken }, authOptions(fetchImpl))
        return saveSession(storage, result, now, session).idToken
    } catch {
        clearSession(storage)
        return null
    }
}

// ── Entrar com Google ou Apple (domínio do Cognito, code + PKCE) ──────────────
// A conta é a mesma dos apps: o gatilho de pré-cadastro junta Google/Apple à conta de e-mail e senha.
// Logo depois de juntar, o Cognito pode recusar esse 1º login ("Already found an entry"): tentamos de novo 1x.
export const SOCIAL_PROVIDERS = { google: 'Google', apple: 'SignInWithApple' }
const PKCE_KEY = 'hubros_embaixador_pkce'

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export function buildAuthorizeUrl({ domain, clientId, redirectUri, provider, challenge, state }) {
    const q = new URLSearchParams({
        identity_provider: provider, client_id: clientId, response_type: 'code', scope: 'openid email profile',
        redirect_uri: redirectUri, code_challenge: challenge, code_challenge_method: 'S256', state,
    })
    return `${domain}/oauth2/authorize?${q}`
}

/** Lê o retorno do Cognito na URL: { code, state } | { error, retry } | null (não é retorno). */
export function parseCallback(search) {
    const q = new URLSearchParams(search)
    if (q.get('code')) return { code: q.get('code'), state: q.get('state') || '' }
    if (q.get('error')) {
        const description = q.get('error_description') || ''
        return { error: q.get('error'), description, retry: /already found an entry/i.test(description) }
    }
    return null
}

export async function startSocialLogin(provider, { storage, domain, clientId, redirectUri, cryptoImpl = globalThis.crypto, retried = false } = {}) {
    const verifier = b64url(cryptoImpl.getRandomValues(new Uint8Array(32)))
    const challenge = b64url(await cryptoImpl.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
    const state = b64url(cryptoImpl.getRandomValues(new Uint8Array(16)))
    storage.setItem(PKCE_KEY, JSON.stringify({ verifier, state, provider, retried }))
    return buildAuthorizeUrl({ domain, clientId, redirectUri, provider, challenge, state })
}

export function readPkce(storage) {
    try { return JSON.parse(storage.getItem(PKCE_KEY) || 'null') } catch { return null }
}
export const clearPkce = (storage) => storage.removeItem(PKCE_KEY)

/** Troca o code pelos tokens e grava a sessão no mesmo formato do login por senha. */
export async function finishSocialLogin(storage, { code, state }, { domain, clientId, redirectUri, fetchImpl = fetch, now = Date.now() } = {}) {
    const pkce = readPkce(storage)
    clearPkce(storage)
    if (!pkce || pkce.state !== state) throw new Error('O login expirou. Tente entrar de novo.')
    const res = await fetchImpl(`${domain}/oauth2/token`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'authorization_code', client_id: clientId, code, redirect_uri: redirectUri, code_verifier: pkce.verifier }).toString(),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.id_token) throw new Error('Não foi possível entrar. Tente de novo.')
    return saveSession(storage, { AuthenticationResult: { IdToken: data.id_token, RefreshToken: data.refresh_token, ExpiresIn: data.expires_in } }, now)
}

export function mapLoginError(error) {
    if (!error || error.name !== 'CognitoError') return 'Sem conexão. Verifique a internet e tente de novo.'
    switch (error.code) {
        case 'NotAuthorizedException': case 'UserNotFoundException': return 'E-mail ou senha incorretos.'
        case 'UserNotConfirmedException': return 'Confirme o seu e-mail antes de entrar.'
        case 'PasswordResetRequiredException': return 'Redefina a sua senha pelo app antes de entrar.'
        case 'LimitExceededException': case 'TooManyRequestsException': return 'Muitas tentativas. Aguarde alguns minutos.'
        default: return 'Não foi possível entrar. Tente de novo.'
    }
}

// ── Simulador da página pública (/seja-embaixador/) ──────────────────────────
// Mesma conta da lambda-payments (`commission_cents`): comissão = total × percentual, truncada, limitada para a
// Hubros ficar com pelo menos `minHubrosPercent` do total. O host recebe total − taxa da Hubros, com ou sem
// embaixador. Só exemplo: a taxa real depende do plano do host e o percentual do embaixador está no aceite.
export const SIM_DEFAULTS = Object.freeze({ feePercent: 15, percent: 5, minHubrosPercent: 5 })

export function simulateSplit({ amount, perMonth = 1, feePercent = SIM_DEFAULTS.feePercent, percent = SIM_DEFAULTS.percent,
    minHubrosPercent = SIM_DEFAULTS.minHubrosPercent } = {}) {
    const cents = Math.max(0, Math.round(Number(amount) * 100) || 0)
    const fee = Math.round(cents * feePercent / 100)
    const wanted = Math.floor(cents * percent / 100)
    const cap = fee - Math.ceil(cents * minHubrosPercent / 100)
    const commission = Math.max(0, Math.min(wanted, cap))
    const n = Math.max(0, Math.floor(Number(perMonth) || 0))
    return {
        host: (cents - fee) / 100,
        hubros: (fee - commission) / 100,
        ambassador: commission / 100,
        total: cents / 100,
        monthly: (commission * n) / 100,
    }
}
