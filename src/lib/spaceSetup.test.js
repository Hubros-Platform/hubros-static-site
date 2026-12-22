import test from 'node:test'
import assert from 'node:assert/strict'
import {
    EMPTY_SETUP, buildReservaBody, createApi, createTracker, findDraft, maskMoney, parseMoney, setupFromDraft, SessionExpired,
    submitSpace, subFromToken, validateAnuncio, validateReserva,
} from './spaceSetup.js'

const space = { spaceId: 's1', spaceName: 'Studio', multiplo: false }
const ok = { ...EMPTY_SETUP, precoHora: '50,00', capacidade: '4', descricao: 'x'.repeat(50), regras: 'y'.repeat(20) }

test('dinheiro em centavos', () => {
    assert.equal(maskMoney('5000'), '50,00')
    assert.equal(parseMoney('1.234,50'), 1234.5)
})

test('obrigatórios travam a etapa', () => {
    assert.deepEqual(validateReserva(ok, space), {})
    assert.deepEqual(Object.keys(validateReserva(EMPTY_SETUP, { multiplo: true })), ['tipo', 'sala', 'precoHora', 'capacidade'])
    assert.ok(validateReserva({ ...ok, fecha: '07:00' }, space).fecha)
    assert.ok(validateReserva({ ...ok, modo: 'both' }, space).precoDia)
    assert.deepEqual(validateAnuncio(ok, ['foto']), {})
    assert.deepEqual(Object.keys(validateAnuncio(EMPTY_SETUP, [])), ['fotos', 'descricao', 'regras'])
})

test('sala no formato dos apps, com id fixo', () => {
    const body = buildReservaBody(ok, space)
    assert.equal(body.resources[0].resourceId, 's1_full')
    assert.equal(body.resources[0].type, 'fullSpace')
    assert.deepEqual(body.resources[0].bookingModes, ['hourly'])
    assert.equal(body.isFullDay, false)
    const mesa = buildReservaBody({ ...ok, tipo: 'deskPosition', sala: 'Mesas', quantidade: '5', modo: 'daily', precoDia: '80,00' }, { ...space, multiplo: true })
    assert.deepEqual([mesa.resources[0].resourceId, mesa.capacity, mesa.pricePerHour, mesa.pricePerDay, mesa.isFullDay], ['s1_r1', 20, 0, 80, true])
})

test('retoma o que o rascunho já tem', () => {
    const body = buildReservaBody(ok, space)
    const back = setupFromDraft({ resources: [{ ...body.resources[0], resourceType: 'fullSpace' }], diasSemana: ['Seg'], horaInicio: '09:00' })
    assert.deepEqual([back.precoHora, back.capacidade, back.dias, back.abre, back.sala], ['50,00', '4', ['Seg'], '09:00', ''])
})

test('envio final repetido não sobe a foto de novo', async () => {
    const calls = []
    let fail = true
    const api = async (path, opts = {}) => {
        calls.push([path, opts.method, opts.body])
        if (path === '/spaces/full' && fail) { fail = false; throw new Error('caiu') }
    }
    let uploads = 0
    const args = {
        api, space, setup: ok, fotos: ['a', 'b'], sent: new Map(),
        upload: async () => `https://x/${++uploads}.jpg`, prepare: async (f) => f,
    }
    await assert.rejects(submitSpace(args))
    await submitSpace(args)
    assert.equal(uploads, 2)
    const last = calls.at(-1)[2]
    assert.equal(last.imagemUrl, 'https://x/1.jpg')
    assert.equal(last.signupStep, 'enviado')
    assert.deepEqual(calls.filter((c) => c[0] === '/spaces/photos').map((c) => c[2].isCover), [true, false, true, false])
})

test('sessão vencida e token', async () => {
    const api = createApi({ baseUrl: '', token: 't', fetchImpl: async () => ({ status: 401, ok: false, json: async () => ({}) }) })
    await assert.rejects(api('/x'), SessionExpired)
    assert.equal(subFromToken(`a.${Buffer.from('{"sub":"u-1"}').toString('base64url')}.c`), 'u-1')
})

test('espera o rascunho ser criado', async () => {
    let n = 0
    const api = async () => (++n < 3 ? [] : [{ spaceId: 's1', isDraft: true }])
    assert.equal((await findDraft(api, 'u', { waitMs: 0 })).spaceId, 's1')
})

test('só mede com "aceitar todos", e sem dado pessoal', () => {
    const sent = []
    const session = { getItem: () => 'site-1', setItem: () => {} }
    const track = (consent) => createTracker({
        apiKey: 'k', session, storage: { getItem: () => consent }, fetchImpl: async (u, o) => { sent.push(JSON.parse(o.body)) },
    })('cadastro_etapa_vista', { etapa: 'reserva' })
    track('essential'); track(null)
    assert.equal(sent.length, 0)
    track('all')
    assert.deepEqual(Object.keys(sent[0].events[0]), ['event_type', 'device_id', 'platform', 'event_properties'])
})
