export const environment = {
  production: false,
  apiUrl: 'http://localhost:8080',
  imagesBaseUrl: 'https://storage.googleapis.com/fitoherb-images-bucket',
  aiUrl: 'http://localhost:8000/api/v1',
  // P-503: portas locais (dashboard = sales-predictor 4201; catálogo e vendedor: a confirmar).
  servicosExternos: {
    DASHBOARD: 'http://localhost:4201',
    CATALOGO: 'http://localhost:4202',
    VENDEDOR: 'http://localhost:4203'
  },
  contactRecipient: 'comercial@fitoherb.com.br'
};

