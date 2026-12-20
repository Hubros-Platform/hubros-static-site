// Programa de Embaixadores no site (/seja-embaixador/, /embaixador/ e /a/<CODIGO>/).
//
// API da Hubros (a mesma dos apps; CORS aberto no gateway). O ID do gateway é público por natureza.
export const AFFILIATES_API_URL = 'https://eeq8e0pi6f.execute-api.sa-east-1.amazonaws.com/pro'

// App client do site COM login (hubros-web-embaixador, criado em 19/12/2026): e-mail e senha + refresh e, desde
// 20/12/2026, Google e Apple pelo domínio do Cognito (code + PKCE, retorno só em /embaixador/), sem secret; escrita em locale + atributos que o Google/Apple regravam (email, name, phone_number); token de 1h. O ID dele também está na `audience` do
// CognitoAuthorizer do gateway (testado ponta a ponta). Rascunho/descrição: infra-identity-security/web-login-client.yaml.
// O client de cadastro (COGNITO_WEB_CLIENT_ID, em hostSignup.js) nunca emite token e não serve para isto.
// VITE_COGNITO_WEB_LOGIN_CLIENT_ID troca o client em build local (testes com API simulada).
export const COGNITO_WEB_LOGIN_CLIENT_ID = import.meta.env?.VITE_COGNITO_WEB_LOGIN_CLIENT_ID || '1q6m11531ro2q3rpbqft8igate'

export const AMBASSADOR_LOGIN_ENABLED = COGNITO_WEB_LOGIN_CLIENT_ID !== ''

// Domínio do login do Cognito (o mesmo dos apps). Google/Apple voltam para SOCIAL_REDIRECT_URI.
export const COGNITO_AUTH_DOMAIN = 'https://auth.hubros.com.br'
export const SOCIAL_REDIRECT_URI = 'https://hubros.com.br/embaixador/'
