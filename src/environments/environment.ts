export const environment = {
  production: true,
  apiUrl: 'https://api.fitoherb.com.br',
  imagesBaseUrl: 'https://fitoherb-backend-nkrtrtj5hq-uc.a.run.app',
  aiUrl: 'https://ai.fitoherb.com.br/api/v1',
  // P-503: URLs dos serviços externos abertos pelos cards do hub.
  servicosExternos: {
    DASHBOARD: 'https://dashboard.fitoherb.com.br',
    CATALOGO: 'https://catalogo.fitoherb.com.br',
    VENDEDOR: 'https://vendedor.fitoherb.com.br'
  },
  // P-504: allowlist exata do ?voltar= do login (contrato auth-hub, seção 6).
  retorno: {
    somenteHttps: true,
    retornosPermitidos: [
      { servico: 'DASHBOARD' as const, origem: 'https://dashboard.fitoherb.com.br' },
      { servico: 'CATALOGO' as const, origem: 'https://catalogo.fitoherb.com.br' },
      { servico: 'VENDEDOR' as const, origem: 'https://vendedor.fitoherb.com.br' }
    ]
  },
  contactRecipient: 'comercial@fitoherb.com.br'
};

