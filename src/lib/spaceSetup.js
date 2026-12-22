// Etapas do cadastro depois da conta criada (Reserva, Anúncio, envio). Regras puras e as chamadas à API
// dos apps com o token do próprio host. O servidor valida tudo de novo.

export const HORAS = Array.from({ length: 24 }, (_, n) => `${String(n).padStart(2, '0')}:00`)
export const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const MAX_FOTOS = 10
export const MODOS = [{ value: 'hourly', label: 'Por hora' }, { value: 'daily', label: 'Por dia' }, { value: 'both', label: 'Os dois' }]

const SAUDE = 'Saúde e Bem‑estar'
const ESCRITORIO = 'Escritório e Negócios'
const EVENTOS = 'Eventos e Sociais'

// Tipos de sala por categoria, como nos apps (ResourceTypeEnum / resource_type.dart).
export const TIPOS = {
    [ESCRITORIO]: [
        { value: 'deskPosition', label: 'Posição de Mesa', hint: 'Ex.: Mesa Premium' },
        { value: 'meetingRoom', label: 'Sala de Reunião', hint: 'Ex.: Sala de Reunião 1' },
        { value: 'auditorium', label: 'Auditório', hint: 'Ex.: Auditório Principal' },
    ],
    [SAUDE]: [{ value: 'meetingRoom', label: 'Consultório / Sala', hint: 'Ex.: Consultório 1' }],
    [EVENTOS]: [
        { value: 'meetingRoom', label: 'Salão / Sala', hint: 'Ex.: Salão Principal' },
        { value: 'auditorium', label: 'Auditório', hint: 'Ex.: Auditório Principal' },
    ],
}

// Só as mais comuns ficam à vista; o resto em "Ver mais".
export const ATIVIDADES_COMUNS = {
    [SAUDE]: ['psicologia', 'psicanalise', 'fisioterapia', 'nutricao', 'massoterapia', 'odontologia'],
    [ESCRITORIO]: ['Advocacia', 'Contabilidade', 'Consultoria', 'Reuniões e treinamentos', 'Trabalho remoto', 'Marketing e comunicação'],
    [EVENTOS]: [],
}
export const FACILIDADES_COMUNS = {
    [SAUDE]: ['Wi-Fi', 'Água filtrada', 'Sala de espera', 'Limpeza periódica', 'Banheiros públicos', 'Café cortesia'],
    [ESCRITORIO]: ['Wi-Fi', 'Copa compartilhada', 'Água filtrada', 'Café compartilhado', 'Segurança 24h', 'Estacionamento'],
    [EVENTOS]: ['Wi-Fi', 'Estacionamento', 'Recepção', 'Banheiros públicos', 'Acessibilidade', 'Área externa'],
}

export const EMPTY_SETUP = {
    tipo: '', sala: '', modo: 'hourly', precoHora: '', precoDia: '', capacidade: '', quantidade: '',
    dias: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'], abre: '08:00', fecha: '18:00', descricao: '', regras: '', facilidades: [],
}

export const maskMoney = (value) => {
    const d = String(value).replace(/\D/g, '').slice(0, 7)
    return d ? (Number(d) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''
}
export const parseMoney = (value) => parseFloat(String(value).replace(/\./g, '').replace(',', '.')) || 0
export const onlyInt = (value, max = 4) => String(value).replace(/\D/g, '').slice(0, max)

export const askHour = (modo) => modo !== 'daily'
export const askDay = (modo) => modo !== 'hourly'

export function validateReserva(setup, { multiplo }) {
    const e = {}
    if (multiplo) {
        if (!setup.tipo) e.tipo = 'Escolha o tipo.'
        if (!setup.sala.trim()) e.sala = 'Dê um nome à sala.'
        if (setup.tipo === 'deskPosition' && !(Number(setup.quantidade) > 0)) e.quantidade = 'Informe quantas posições.'
    }
    if (askHour(setup.modo) && !(parseMoney(setup.precoHora) > 0)) e.precoHora = 'Informe o preço por hora.'
    if (askDay(setup.modo) && !(parseMoney(setup.precoDia) > 0)) e.precoDia = 'Informe o preço por dia.'
    if (!(Number(setup.capacidade) > 0)) e.capacidade = 'Informe quantas pessoas cabem.'
    if (!setup.dias.length) e.dias = 'Marque pelo menos um dia.'
    if (!(setup.abre < setup.fecha)) e.fecha = 'O fechamento precisa ser depois da abertura.'
    return e
}

export function validateAnuncio(setup, fotos) {
    const e = {}
    if (!fotos.length) e.fotos = 'Envie pelo menos uma foto.'
    if (setup.descricao.trim().length < 50) e.descricao = 'A descrição precisa de pelo menos 50 caracteres.'
    if (setup.regras.trim().length < 20) e.regras = 'As regras precisam de pelo menos 20 caracteres.'
    return e
}

// Ids fixos: salvar duas vezes regrava a mesma sala, sem duplicar.
export function buildResource(setup, { spaceId, spaceName, multiplo }) {
    return {
        resourceId: `${spaceId}_${multiplo ? 'r1' : 'full'}`,
        type: multiplo ? setup.tipo : 'fullSpace',
        name: (multiplo ? setup.sala : spaceName).trim().slice(0, 80),
        capacity: Number(setup.capacidade),
        maxQuantity: multiplo && setup.tipo === 'deskPosition' ? Number(setup.quantidade) : 1,
        isActive: true,
        isBookable: true,
        pricePerHour: askHour(setup.modo) ? parseMoney(setup.precoHora) : 0,
        ...(askDay(setup.modo) ? { pricePerDay: parseMoney(setup.precoDia) } : {}),
        bookingModes: setup.modo === 'both' ? ['hourly', 'daily'] : [setup.modo],
    }
}

export function buildReservaBody(setup, space) {
    const resource = buildResource(setup, space)
    return {
        spaceId: space.spaceId,
        capacity: resource.capacity * resource.maxQuantity,
        pricePerHour: resource.pricePerHour,
        pricePerDay: resource.pricePerDay || 0,
        isFullDay: setup.modo === 'daily',
        weekdays: DIAS.filter((d) => setup.dias.includes(d)),
        horaInicio: setup.abre,
        horaFim: setup.fecha,
        resources: [resource],
        signupStep: 'anuncio',
    }
}

export const buildAnuncioBody = (setup, spaceId) => ({
    spaceId,
    description: setup.descricao.trim(),
    regras: setup.regras.trim(),
    facilityIDs: setup.facilidades,
    signupStep: 'revisao',
})

// Retomada: o que já está gravado no rascunho volta para a tela.
export function setupFromDraft(draft) {
    const room = (draft.resources || [])[0] || {}
    const modes = room.bookingModes || []
    const money = (v) => (Number(v) > 0 ? maskMoney(String(Math.round(Number(v) * 100))) : '')
    return {
        ...EMPTY_SETUP,
        tipo: room.resourceType && room.resourceType !== 'fullSpace' ? room.resourceType : '',
        sala: room.resourceType && room.resourceType !== 'fullSpace' ? room.name || '' : '',
        modo: modes.length === 2 ? 'both' : modes[0] || 'hourly',
        precoHora: money(room.pricePerHour),
        precoDia: money(room.pricePerDay),
        capacidade: Number(room.capacity) > 0 ? String(room.capacity) : '',
        quantidade: room.resourceType === 'deskPosition' ? String(room.maxQuantity || '') : '',
        dias: (draft.diasSemana || []).length ? draft.diasSemana : EMPTY_SETUP.dias,
        abre: draft.horaInicio || EMPTY_SETUP.abre,
        fecha: draft.horaFim || EMPTY_SETUP.fecha,
        descricao: draft.descricao || '',
        regras: draft.regras || '',
        facilidades: draft.amenities || [],
    }
}

export const isMultiple = (draft) => !((draft.resources || []).length === 1 && draft.resources[0].resourceType === 'fullSpace')

// ── Sessão e API ────────────────────────────────────────────────────────────

// O `sub` do usuário está no próprio token (só leitura: quem confere a assinatura é o gateway).
export function subFromToken(idToken) {
    const part = String(idToken).split('.')[1] || ''
    return JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))).sub
}

export class SessionExpired extends Error {}

export function createApi({ baseUrl, token, fetchImpl = fetch }) {
    return async function api(path, { method = 'GET', body } = {}) {
        const response = await fetchImpl(`${baseUrl}${path}`, {
            method,
            headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: token } : {}) },
            body: body ? JSON.stringify(body) : undefined,
        })
        const data = await response.json().catch(() => null)
        if (response.status === 401) throw new SessionExpired('Sua sessão venceu. Entre de novo.')
        if (!response.ok) throw new Error((data && data.message) || 'Não foi possível salvar. Tente de novo.')
        return data
    }
}

// Rascunho do usuário. Logo após a confirmação ele ainda está sendo criado: espera alguns segundos.
export async function findDraft(api, sub, { tries = 8, waitMs = 1500 } = {}) {
    for (let n = 0; n < tries; n += 1) {
        const data = await api(`/spaces/hoster/${encodeURIComponent(sub)}`)
        const list = Array.isArray(data) ? data : data?.items || data?.spaces || []
        const draft = list.find((s) => s.isDraft === true)
        if (draft || (list.length && n > 0)) return draft || null
        if (n < tries - 1) await new Promise((r) => setTimeout(r, waitMs))
    }
    return null
}

// Redesenha em JPEG (máx. 2000 px): envio leve e sem os metadados da câmera (inclusive a localização).
export async function prepareImage(file, max = 2000) {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
        .catch(() => { throw new Error('Não conseguimos ler uma das fotos. Use uma imagem JPG ou PNG.') })
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()
    return new Promise((resolve, reject) => canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Não foi possível ler essa foto.'))), 'image/jpeg', 0.85))
}

export async function uploadPhoto(api, spaceId, blob, fetchImpl = fetch) {
    const auth = await api('/spaces/photos/upload', { method: 'POST', body: { spaceId } })
    const form = new FormData()
    Object.entries(auth.fields).forEach(([k, v]) => form.append(k, v))
    form.append('file', blob, 'foto.jpg')
    const sent = await fetchImpl(auth.url, { method: 'POST', body: form })
    if (!sent.ok) throw new Error('O envio da foto falhou. Tente de novo.')
    return auth.imageUrl
}

// Envio final, seguro para repetir: foto já enviada não sobe de novo (`sent`), o registro dela tem id fixo
// e o PUT só regrava os mesmos valores.
export async function submitSpace({ api, space, setup, fotos, sent, onProgress = () => {}, upload = uploadPhoto, prepare = prepareImage }) {
    const urls = []
    for (const [index, foto] of fotos.entries()) {
        onProgress(`Enviando foto ${index + 1} de ${fotos.length}…`)
        let url = sent.get(foto)
        if (!url) {
            url = await upload(api, space.spaceId, await prepare(foto))
            sent.set(foto, url)
        }
        await api('/spaces/photos', { method: 'POST', body: { spaceId: space.spaceId, imageUrl: url, isCover: index === 0, sortOrder: index } })
        urls.push(url)
    }
    onProgress('Enviando o cadastro…')
    await api('/spaces/full', {
        method: 'PUT',
        body: { ...buildReservaBody(setup, space), ...buildAnuncioBody(setup, space.spaceId), imagemUrl: urls[0], signupStep: 'enviado' },
    })
}

// ── Medição ─────────────────────────────────────────────────────────────────

// Um evento por etapa, sem nome, e-mail, telefone ou userId. Só com "aceitar todos" nos cookies.
export function createTracker({ apiKey, storage = window.localStorage, session = window.sessionStorage, fetchImpl = fetch }) {
    return (event, properties = {}) => {
        try {
            if (!apiKey || storage.getItem('hubros_cookie_consent') !== 'all') return
            let device = session.getItem('hubros_device')
            if (!device) { device = `site-${crypto.randomUUID()}`; session.setItem('hubros_device', device) }
            fetchImpl('https://api2.amplitude.com/2/httpapi', {
                method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ api_key: apiKey, events: [{ event_type: event, device_id: device, platform: 'Web', event_properties: properties }] }),
            }).catch(() => {})
        } catch { /* medição nunca atrapalha o cadastro */ }
    }
}
