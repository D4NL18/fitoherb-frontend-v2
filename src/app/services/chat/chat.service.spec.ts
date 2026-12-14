import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { ChatService } from './chat.service';
import { CHAMADA_PUBLICA } from '../../core/interceptors/auth.interceptor';
import { environment } from '../../../environments/environment';

describe('ChatService', () => {
  it('marca o chat como chamada pública (sem sessão nem refresh)', () => {
    sessionStorage.removeItem('fitoherb_chat_history_v1');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const service = TestBed.inject(ChatService);
    const httpMock = TestBed.inject(HttpTestingController);

    service.sendMessage('Oi');

    const req = httpMock.expectOne(`${environment.aiUrl}/chat/messages`);
    expect(req.request.context.get(CHAMADA_PUBLICA)).toBeTrue();
    expect(req.request.withCredentials).toBeFalse();
    req.flush({ data: { reply: 'Olá', action: null } });
    httpMock.verify();
    sessionStorage.removeItem('fitoherb_chat_history_v1');
  });
});
