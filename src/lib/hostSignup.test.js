import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

import {
    AMBIENTES, CATEGORIES, HEARD_FROM, buildOrigin, readEntryOrigin, MAX_METADATA_BYTES, SITE_SOURCE, SUBCATEGORIES, UFS, buildSignUpRequest, buildSpace, isValidEmail,
    isValidPhone, lookupCep, mapAuthError, maskCep, maskPhone, onlyDigits, passwordError,
    validateAccountStep, validateSpaceStep,
} from './hostSignup.js'
import { CognitoError } from './cognito.js'

const spaceForm = {
    name: ' Meu Coworking ', categoria: CATEGORIES[0], subcategoria: 'Sala de reunião', ambiente: 'unico', zipCode: '01310-100', street: 'Av. Paulista',
    number: '1000', complement: '', district: 'Bela Vista', city: 'São Paulo', state: 'sp',
}
const accountForm = {
    fullName: 'Ana Souza', email: ' Ana@Example.COM ', phone: '(11) 98765-4321',
    password: 'Senha1234', heardFrom: 'instagram', acceptTerms: true,
}
const form = { ...spaceForm, ...accountForm }

test('as categorias são idênticas às dos apps (inclusive o hífen U+2011)', () => {
    assert.deepEqual(CATEGORIES, ['Escritório e Negócios', 'Saúde e Bem‑estar', 'Eventos e Sociais'])
    assert.ok(CATEGORIES[1].includes('‑'))
    const swift = new URL('../../../coworking_product/coworking_product/Domain/Shared/Models/SpaceCategory.swift', import.meta.url)
    if (!existsSync(swift)) return // fora da máquina de desenvolvimento: sem o repo do app ao lado
    const source = readFileSync(swift, 'utf8')
    for (const categoria of CATEGORIES) {
        assert.ok(source.includes(`"${categoria}"`), `${categoria} não existe no SpaceCategory.swift`)
    }
})

test('as subcategorias são idênticas às dos apps, categoria por categoria', () => {
    assert.deepEqual(Object.keys(SUBCATEGORIES), CATEGORIES)
    const swift = new URL('../../../coworking_product/coworking_product/Domain/Shared/Models/SpaceCategory.swift', import.meta.url)
    if (!existsSync(swift)) return
    const source = readFileSync(swift, 'utf8')
    for (const sub of Object.values(SUBCATEGORIES).flat()) {
        assert.ok(source.includes(`"${sub}"`), `${sub} não existe no SpaceCategory.swift`)
    }
})

test('máscaras', () => {
    assert.equal(maskCep('01310100'), '01310-100')
    assert.equal(maskCep('0131'), '0131')
    assert.equal(maskCep('01310-100999'), '01310-100')
    assert.equal(maskPhone('11987654321'), '(11) 98765-4321')
    assert.equal(maskPhone('1187654321'), '(11) 8765-4321')
    assert.equal(maskPhone('1'), '(1')
    assert.equal(maskPhone(''), '')
    assert.equal(onlyDigits('(11) 98765-4321'), '11987654321')
})

test('validação de e-mail, telefone e senha', () => {
    assert.ok(isValidEmail(' a@b.co '))
    for (const ruim of ['', 'sem-arroba', 'a@b', 'a b@c.com', 'a@' + 'x'.repeat(130) + '.com']) assert.ok(!isValidEmail(ruim), ruim)
    assert.ok(isValidPhone('(11) 98765-4321'))
    assert.ok(isValidPhone('1187654321'))
    for (const ruim of ['', '119876543', '(11) 88765-4321', '(01) 98765-4321', '119876543211']) assert.ok(!isValidPhone(ruim), ruim)
    assert.equal(passwordError('Senha1234'), null)
    assert.ok(passwordError('curta1A'))
    assert.ok(passwordError('SEMMINUSCULA1'))
    assert.ok(passwordError('semmaiuscula1'))
    assert.ok(passwordError('SemNumeroAqui'))
})

test('validação dos passos devolve um erro por campo inválido', () => {
    assert.deepEqual(validateSpaceStep(spaceForm), {})
    assert.deepEqual(Object.keys(validateSpaceStep({})).sort(),
        ['ambiente', 'categoria', 'city', 'district', 'name', 'number', 'state', 'street', 'subcategoria', 'zipCode'])
    assert.ok(validateSpaceStep({ ...spaceForm, categoria: 'Beleza e Estética' }).categoria) // inativa nos apps
    // subcategoria de outra categoria não vale (Psicologia não é de Escritório)
    assert.ok(validateSpaceStep({ ...spaceForm, subcategoria: 'Psicologia' }).subcategoria)
    assert.ok(validateSpaceStep({ ...spaceForm, subcategoria: '' }).subcategoria)
    assert.ok(validateSpaceStep({ ...spaceForm, zipCode: '123' }).zipCode)
    for (const invalido of ['', 'outro', 'UNICO', undefined]) {
        assert.ok(validateSpaceStep({ ...spaceForm, ambiente: invalido }).ambiente, String(invalido))
    }
    for (const { value } of AMBIENTES) assert.deepEqual(validateSpaceStep({ ...spaceForm, ambiente: value }), {})
    assert.ok(validateSpaceStep({ ...spaceForm, state: 'XX' }).state)
    assert.deepEqual(validateAccountStep(accountForm), {})
    assert.deepEqual(Object.keys(validateAccountStep({})).sort(),
        ['acceptTerms', 'email', 'fullName', 'heardFrom', 'password', 'phone'])
    assert.ok(validateAccountStep({ ...accountForm, acceptTerms: false }).acceptTerms)
    // nome da pessoa igual ao do espaço (autopreenchimento do navegador)
    assert.ok(validateAccountStep({ ...accountForm, name: 'Juliana Martha', fullName: 'juliána  martha ' }).fullName)
    assert.equal(validateAccountStep({ ...accountForm, name: 'Consultório Juliana Martha', fullName: 'Juliana Martha' }).fullName, undefined)
    assert.ok(UFS.includes('SP') && UFS.length === 27)
})

test('buildSpace: só strings, só os campos do backend, telefone no formato do app', () => {
    const space = buildSpace(form)
    assert.deepEqual(space, {
        name: 'Meu Coworking', categoria: 'Escritório e Negócios', subcategoria: 'Sala de reunião', ambiente: 'unico', zipCode: '01310100',
        street: 'Av. Paulista', number: '1000', district: 'Bela Vista', city: 'São Paulo', state: 'SP',
        email: 'ana@example.com', ddd: '11', numeroTelefone: '987654321', telefoneCompleto: '11987654321',
    })
    assert.ok(!('complement' in space)) // vazio sai do payload
    assert.ok(Object.values(space).every((v) => typeof v === 'string'))
    // nada de dono, preço, disponibilidade ou rascunho vindo do navegador
    for (const proibido of ['hoster', 'isDraft', 'availability', 'precoHora', 'spaceId', 'password']) {
        assert.ok(!(proibido in space), proibido)
    }
})

test('buildSignUpRequest monta o SignUp com a marca do site', () => {
    const req = buildSignUpRequest({ clientId: 'cid', form })
    assert.equal(req.ClientId, 'cid')
    assert.equal(req.Username, 'ana@example.com')
    assert.equal(req.Password, 'Senha1234')
    assert.deepEqual(req.UserAttributes, [
        { Name: 'email', Value: 'ana@example.com' }, { Name: 'name', Value: 'Ana Souza' }])
    assert.equal(req.ClientMetadata.source, SITE_SOURCE)
    assert.equal(typeof req.ClientMetadata.space, 'string') // Cognito só aceita string no metadata
    assert.equal(JSON.parse(req.ClientMetadata.space).name, 'Meu Coworking')
    assert.ok(new TextEncoder().encode(req.ClientMetadata.space).length <= MAX_METADATA_BYTES)
    assert.ok(!('ValidationData' in req))
    const comDesafio = buildSignUpRequest({ clientId: 'cid', form, turnstileToken: 'tok' })
    assert.deepEqual(comDesafio.ValidationData, [{ Name: 'turnstileToken', Value: 'tok' }])
})

test('o pior caso de tamanho cabe nos 2 KB que o PreSignUp aceita', () => {
    const maximo = {
        ...form, name: 'n'.repeat(80), street: 'r'.repeat(120), number: '9'.repeat(10),
        complement: 'c'.repeat(60), district: 'b'.repeat(80), city: 'x'.repeat(80),
        email: `${'e'.repeat(100)}@exemplo.com`,
    }
    assert.doesNotThrow(() => buildSignUpRequest({ clientId: 'cid', form: maximo }))
    // acentos ocupam 2 bytes em UTF-8: o limite é em bytes, não em caracteres
    const acentuado = { ...maximo, name: 'é'.repeat(80), street: 'ã'.repeat(120), district: 'ç'.repeat(80), city: 'ó'.repeat(80), complement: 'ê'.repeat(60) }
    assert.doesNotThrow(() => buildSignUpRequest({ clientId: 'cid', form: acentuado }))
})

test('mapAuthError traduz os erros do Cognito', () => {
    const e = (code, message = '') => new CognitoError(code, message)
    assert.equal(mapAuthError(e('UsernameExistsException')).kind, 'exists')
    assert.equal(mapAuthError(e('InvalidPasswordException')).kind, 'password')
    assert.equal(mapAuthError(e('CodeMismatchException')).kind, 'code')
    assert.equal(mapAuthError(e('ExpiredCodeException')).kind, 'code')
    assert.equal(mapAuthError(e('LimitExceededException')).kind, 'throttle')
    assert.equal(mapAuthError(e('TooManyRequestsException')).kind, 'throttle')
    assert.equal(mapAuthError(e('UserLambdaValidationException')).kind, 'captcha')
    assert.equal(mapAuthError(e('InvalidParameterException', 'User is already confirmed.')).kind, 'alreadyConfirmed')
    assert.equal(mapAuthError(e('NotAuthorizedException', 'User cannot be confirmed. Current status is CONFIRMED')).kind, 'alreadyConfirmed')
    assert.equal(mapAuthError(e('InvalidParameterException', 'outra coisa')).kind, 'generic')
    assert.equal(mapAuthError(e('Qualquer')).kind, 'generic')
    assert.equal(mapAuthError(new TypeError('Failed to fetch')).kind, 'network')
    assert.equal(mapAuthError(undefined).kind, 'network')
})

test('lookupCep', async () => {
    const calls = []
    const ok = async (url) => { calls.push(url); return { ok: true, json: async () => ({ logradouro: 'Avenida Paulista', bairro: 'Bela Vista', localidade: 'São Paulo', uf: 'SP' }) } }
    assert.deepEqual(await lookupCep('01310-100', ok), { street: 'Avenida Paulista', district: 'Bela Vista', city: 'São Paulo', state: 'SP' })
    assert.deepEqual(calls, ['https://viacep.com.br/ws/01310100/json/'])

    assert.equal(await lookupCep('123', async () => { throw new Error('não deveria chamar') }), null)
    assert.equal(await lookupCep('99999999', async () => ({ ok: true, json: async () => ({ erro: true }) })), null)
    assert.equal(await lookupCep('01310100', async () => ({ ok: false })), null)
    assert.equal(await lookupCep('01310100', async () => { throw new TypeError('offline') }), null)
})

test('como conheceu é obrigatório e só aceita as opções da lista', () => {
    assert.ok(validateAccountStep({ ...form, heardFrom: '' }).heardFrom)
    assert.ok(validateAccountStep({ ...form, heardFrom: 'inventado' }).heardFrom)
    for (const { value } of HEARD_FROM) assert.equal(validateAccountStep({ ...form, heardFrom: value }).heardFrom, undefined)
})

test('a origem junta a resposta e o rastro da entrada, sem campos estranhos', () => {
    const entry = { utm_source: 'ig', click: 'meta', landing: '/espacos/', intruso: 'x', referrer: 42 }
    assert.deepEqual(buildOrigin({ ...form, heardFrom: 'indicacao', heardDetail: '  Maria  ' }, entry),
        { heardFrom: 'indicacao', detail: 'Maria', utm_source: 'ig', click: 'meta', landing: '/espacos/' })
    // Texto digitado para outra opção não vai junto.
    assert.deepEqual(buildOrigin({ ...form, heardDetail: 'Maria' }), { heardFrom: 'instagram' })
    const request = buildSignUpRequest({ clientId: 'c', form, entry })
    assert.equal(JSON.parse(request.ClientMetadata.origin).utm_source, 'ig')
    assert.ok(!request.ClientMetadata.space.includes('heardFrom'))
})

test('origem.js anota a entrada uma vez só, e a leitura aguenta armazenamento quebrado', () => {
    const script = readFileSync(new URL('../../public/origem.js', import.meta.url), 'utf8')
    const store = new Map()
    const sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
    const run = (search, referrer, pathname = '/') => new Function('sessionStorage', 'location', 'document', script)(
        sessionStorage, { search, pathname, hostname: 'hubros.com.br' }, { referrer })

    run('?utm_source=ig&utm_campaign=hosts&fbclid=abc123', 'https://l.instagram.com/x?y=1', '/espacos/')
    run('?utm_source=outro', 'https://www.google.com/', '/cadastrar-espaco/')
    const entry = readEntryOrigin(sessionStorage)
    assert.deepEqual(entry, { utm_source: 'ig', utm_campaign: 'hosts', click: 'meta', referrer: 'l.instagram.com', landing: '/espacos/' })

    store.clear()
    run('', 'https://www.hubros.com.br/sobre/')
    assert.deepEqual(readEntryOrigin(sessionStorage), { landing: '/' })
    assert.deepEqual(readEntryOrigin({ getItem: () => 'não é json' }), {})
    assert.deepEqual(readEntryOrigin({ getItem: () => null }), {})
})

test('o backend aceita e rotula todas as opções de "como conheceu"', () => {
    const dir = new URL('../../../back_end/lambda-register-user/', import.meta.url)
    if (!existsSync(dir)) return // fora da máquina de desenvolvimento
    const triggers = readFileSync(new URL('cognito_triggers.py', dir), 'utf8')
    const accepted = triggers.match(/HEARD_FROM = \(([^)]*)\)/)[1].match(/[a-z_]+/g)
    const labels = readFileSync(new URL('crm_webhook.py', dir), 'utf8').match(/HEARD_LABEL = \{([^}]*)\}/)[1]
    assert.deepEqual(accepted, HEARD_FROM.map((o) => o.value))
    for (const { value } of HEARD_FROM) assert.ok(labels.includes(`'${value}':`), value)
})
