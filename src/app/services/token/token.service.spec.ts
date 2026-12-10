import { TestBed } from '@angular/core/testing';

import { COOKIES_LEGADOS, TokenService } from './token.service';

describe('TokenService', () => {
  let service: TokenService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TokenService);
  });

  it('não expõe mais leitura/gravação de token por JavaScript', () => {
    const api = service as unknown as Record<string, unknown>;
    expect(api['saveToken']).toBeUndefined();
    expect(api['getToken']).toBeUndefined();
    expect(api['getUserRole']).toBeUndefined();
  });

  it('remove os cookies legados gravados por versões antigas', () => {
    document.cookie = 'fitoherb_token=abc; path=/';
    document.cookie = 'fitoherb_user_role=ADMIN; path=/';

    service.limparCookiesLegados();

    for (const nome of COOKIES_LEGADOS) {
      expect(document.cookie).not.toContain(`${nome}=`);
    }
  });
});
