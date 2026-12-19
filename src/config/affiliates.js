// Programa de Embaixadores no site (/seja-embaixador/, /embaixador/ e /a/<CODIGO>/).
//
// API da Hubros (a mesma dos apps; CORS aberto no gateway). O ID do gateway é público por natureza.
export const AFFILIATES_API_URL = 'https://eeq8e0pi6f.execute-api.sa-east-1.amazonaws.com/pro'

// App client do site COM login (SignUp, ConfirmSignUp e login por e-mail e senha). VAZIO = a área
// logada (/embaixador/) mostra "em breve" e o resto do site segue igual.
//
// Só preencher depois de DUAS mudanças de infra, que não estão neste repositório:
//   1. criar o client (infra-identity-security/web-login-client.yaml, ALLOW_USER_PASSWORD_AUTH e refresh);
//   2. incluir o ID dele no `audience` do CognitoAuthorizer do gateway compartilhado (hoje só o client dos apps).
// O client de cadastro (COGNITO_WEB_CLIENT_ID, em hostSignup.js) nunca emite token e não serve para isto.
// (VITE_COGNITO_WEB_LOGIN_CLIENT_ID só serve para testar as telas logadas em build local, com API simulada.)
export const COGNITO_WEB_LOGIN_CLIENT_ID = import.meta.env?.VITE_COGNITO_WEB_LOGIN_CLIENT_ID || ''

export const AMBASSADOR_LOGIN_ENABLED = COGNITO_WEB_LOGIN_CLIENT_ID !== ''
