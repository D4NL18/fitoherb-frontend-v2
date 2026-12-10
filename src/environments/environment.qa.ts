export const environment = {
  production: true,
  apiUrl: 'https://api-qa.fitoherb.com.br',
  imagesBaseUrl: 'https://fitoherb-backend-qa-973619276831.us-central1.run.app',
  // A confirmar: domínio da IA de QA (ai-qa.fitoherb.com.br?). Mantido o endereço atual.
  aiUrl: 'https://fitoherb-ai-qa-973619276831.us-central1.run.app/api/v1',
  // P-503: a confirmar — hosts de QA dos serviços. Até lá, os cards apontam para produção.
  servicosExternos: {
    DASHBOARD: 'https://dashboard.fitoherb.com.br',
    CATALOGO: 'https://catalogo.fitoherb.com.br',
    VENDEDOR: 'https://vendedor.fitoherb.com.br'
  },
  // P-504: a confirmar — hosts de QA dos serviços. Allowlist vazia: ?voltar= é ignorado em QA.
  retorno: {
    somenteHttps: true,
    retornosPermitidos: [] as { servico: 'DASHBOARD' | 'CATALOGO' | 'VENDEDOR'; origem: string }[]
  },
  contactRecipient: 'comercial@fitoherb.com.br'
};
