import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { AdminComponent } from './admin.component';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { SessionService } from '../../services/session/session.service';
import { Cargo, ServicoId } from '../../types/auth/SessaoRes.interface';
import { environment } from '../../../environments/environment';

describe('AdminComponent', () => {
  let component: AdminComponent;
  let fixture: ComponentFixture<AdminComponent>;
  let httpMock: HttpTestingController;
  let cargoSessao: ReturnType<typeof signal<Cargo | null>>;
  let sessionStub: Partial<SessionService>;
  const servicosSessao = signal<ServicoId[]>([]);

  /** Os testes pré-existentes exercitam a aba Produtos; desde P-503 a aba inicial é "Serviços". */
  const criarNaAbaProdutos = () => {
    const f = TestBed.createComponent(AdminComponent);
    f.componentInstance.pageTitle.set('Produtos');
    f.detectChanges();
    return f;
  };

  const pendingItemMock: any = {
    slug: 'creatina-300g-black-skull',
    name: 'Creatina 300g',
    description: 'Creatina monohidratada.',
    categorySlug: 'suplementos',
    categoryName: 'Suplementos',
    supplierSlug: 'black-skull',
    supplierName: 'Black Skull',
    active: true,
    curationStatus: 'PENDING_IMAGE',
    fallbackCategoryWarning: false,
    fallbackSupplierWarning: false,
    imageUrl: null,
    topology: 'SIMPLE',
    createdAt: '18-11-2026 05:00:00',
    skus: [
      {
        id: 'sku-1',
        flavour: null,
        presentation: null,
        erpCode: 991045,
        erpInactive: false,
        erpInactiveConfirmed: false,
        erpDescription: 'CREATINA 300G BLACK SKULL'
      }
    ]
  };

  const flushInitialAdminRequests = (expectCurationPending: boolean) => {
    httpMock.match((r) => r.url.includes('/product_categories/get-all')).forEach((r) => r.flush([]));
    httpMock.match((r) => r.url.includes('/suppliers/get-all')).forEach((r) => r.flush([]));
    httpMock.match((r) => r.url.includes('/banners/active')).forEach((r) => r.flush([]));
    httpMock.match((r) => r.url === `${environment.apiUrl}/products`).forEach((r) =>
      r.flush({ content: [], totalPages: 0, totalElements: 0, size: 10, number: 0, first: true, last: true, empty: true })
    );
    if (expectCurationPending) {
      const pendingReqs = httpMock.match((r) => r.url === `${environment.apiUrl}/erp-products/curation-pending`);
      expect(pendingReqs.length).toBeGreaterThan(0);
      pendingReqs.forEach((r) =>
        r.flush({ data: [pendingItemMock], meta: { timestamp: '2026-11-18T05:00:00-03:00', pendingCount: 1 } })
      );
    } else {
      const pendingReqs = httpMock.match((r) => r.url === `${environment.apiUrl}/erp-products/curation-pending`);
      expect(pendingReqs.length).toBe(0);
    }
  };

  beforeEach(async () => {
    cargoSessao = signal<Cargo | null>('ADMIN');
    sessionStub = {
      cargo: cargoSessao.asReadonly(),
      email: signal<string | null>(null).asReadonly(),
      servicos: servicosSessao.asReadonly(),
      carregando: signal(false).asReadonly(),
      status: signal<'pronta'>('pronta').asReadonly(),
      carregar: jasmine.createSpy('carregar').and.returnValue(of(null))
    };

    await TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SessionService, useValue: sessionStub }
      ]
    }).compileComponents();

    servicosSessao.set([]);
    fixture = criarNaAbaProdutos();
    component = fixture.componentInstance;
  });

  afterEach(() => {
    // Drain any remaining unrelated requests before verifying
    httpMock.match(() => true).forEach((r) => r.flush({}));
    httpMock.verify();
  });

  it('should create', () => {
    httpMock = TestBed.inject(HttpTestingController);
    expect(component).toBeTruthy();
  });

  it('should disable user actions if role is not ADMIN', () => {
    httpMock = TestBed.inject(HttpTestingController);
    component.pageTitle.set('Usuários');
    component.currentUserRole.set('USUARIO');
    expect(component.disableUserActions()).toBeTrue();
  });

  it('should allow user actions if role is ADMIN', () => {
    httpMock = TestBed.inject(HttpTestingController);
    component.pageTitle.set('Usuários');
    component.currentUserRole.set('ADMIN');
    expect(component.disableUserActions()).toBeFalse();
  });

  // TDD Red — Contrato 2 & P-413: QuickCurationPanel exibido para ADMIN e USUARIO, bloqueado para VENDEDOR e GERENTE
  it('should load and display QuickCurationPanelComponent for ADMIN and USUARIO when PENDING_IMAGE items exist', () => {
    // Arrange
    httpMock = TestBed.inject(HttpTestingController);
    flushInitialAdminRequests(true);

    // Act
    fixture.detectChanges();
    const panelEl = fixture.nativeElement.querySelector('app-quick-curation-panel');

    // Assert
    expect(panelEl).toBeTruthy();
    expect(panelEl.textContent).toContain('Creatina 300g');

    // Act — repeat for USUARIO role
    cargoSessao.set('USUARIO');
    const userFixture = criarNaAbaProdutos();
    flushInitialAdminRequests(true);
    userFixture.detectChanges();
    expect(userFixture.nativeElement.querySelector('app-quick-curation-panel')).toBeTruthy();
  });

  it('should NOT call getCurationPending or render QuickCurationPanelComponent for VENDEDOR', () => {
    // Arrange
    httpMock = TestBed.inject(HttpTestingController);
    // Drain initial ADMIN fixture requests first
    httpMock.match(() => true).forEach((r) => r.flush({ data: [], content: [] }));

    cargoSessao.set('VENDEDOR');
    const sellerFixture = TestBed.createComponent(AdminComponent);

    // Act
    sellerFixture.detectChanges();
    expect(sellerFixture.componentInstance.pageTitle()).toBe('Serviços');
    flushInitialAdminRequests(false);
    sellerFixture.detectChanges();

    // Assert
    expect(sellerFixture.nativeElement.querySelector('app-quick-curation-panel')).toBeNull();
  });

  // TDD Red — Contrato 2: clique abre modal pré-preenchido e Ignorar chama ignorePending(slug) removendo da fila
  it('should open pre-filled ModalEntityComponent on pending item click and remove item from queue when saved with image', () => {
    // Arrange
    httpMock = TestBed.inject(HttpTestingController);
    flushInitialAdminRequests(true);
    fixture.detectChanges();

    // Act — click pending item in QuickCurationPanelComponent
    const triggerBtn: HTMLButtonElement = fixture.nativeElement.querySelector('app-quick-curation-panel .curation-item__trigger');
    expect(triggerBtn).toBeTruthy();
    triggerBtn.click();
    fixture.detectChanges();

    // Assert — ModalEntityComponent opens in edit mode pre-filled
    expect(component.isEntityModalOpen()).toBeTrue();
    expect(component.modalMode()).toBe('edit');
    expect(component.selectedItem()?.slug).toBe('creatina-300g-black-skull');

    // Act — save with image
    const mockFile = new File(['img'], 'creatina.png', { type: 'image/png' });
    component.handleSave({
      form: {
        name: 'Creatina 300g',
        description: 'Creatina monohidratada.',
        categorySlug: 'suplementos',
        supplierSlug: 'black-skull',
        skus: [{ erpCode: 991045, flavour: null, presentation: null }]
      },
      image: mockFile
    });

    const putReq = httpMock.expectOne(`${environment.apiUrl}/products/creatina-300g-black-skull`);
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body instanceof FormData).toBeTrue();
    putReq.flush(null);

    // Drain reload
    httpMock.match((r) => r.url === `${environment.apiUrl}/products`).forEach((r) =>
      r.flush({ content: [], totalPages: 0, totalElements: 0, size: 10, number: 0, first: true, last: true, empty: true })
    );
    fixture.detectChanges();

    // Assert — item removed from queue
    expect(component.curationPendingItems().length).toBe(0);
    expect(component.isEntityModalOpen()).toBeFalse();
  });

  it('should call ErpProductsService.ignorePending(slug) and remove item from queue on ignore action', () => {
    // Arrange
    httpMock = TestBed.inject(HttpTestingController);
    flushInitialAdminRequests(true);
    fixture.detectChanges();

    // Act — trigger ignore flow
    component.onIgnoreCurationItem(pendingItemMock);
    fixture.detectChanges();

    // Confirm discard if confirmation modal opens
    const confirmBtn: HTMLButtonElement | null = fixture.nativeElement.querySelector('app-modal-confirm .btn-confirm, app-modal-confirm button');
    if (confirmBtn && component.isConfirmModalOpen()) {
      confirmBtn.click();
      fixture.detectChanges();
    }

    const ignoreReq = httpMock.expectOne(`${environment.apiUrl}/erp-products/curation-pending/${pendingItemMock.slug}/ignore`);
    expect(ignoreReq.request.method).toBe('POST');
    ignoreReq.flush({
      data: { slug: pendingItemMock.slug, active: false, curationStatus: 'IGNORED', ignoredErpCodes: [991045] },
      meta: { timestamp: '2026-11-18T09:00:00-03:00' }
    });

    httpMock.match((r) => r.url === `${environment.apiUrl}/products`).forEach((r) =>
      r.flush({ content: [], totalPages: 0, totalElements: 0, size: 10, number: 0, first: true, last: true, empty: true })
    );
    fixture.detectChanges();

    // Assert
    expect(component.curationPendingItems().length).toBe(0);
  });

  // TDD Red — D-06 / P-404 / P-408: erro 409 real preservado + colunas ERP + filtro erpStatus
  it('should preserve real 409 ERP conflict message in handleSave without overwriting with generic slug message', () => {
    // Arrange
    httpMock = TestBed.inject(HttpTestingController);
    flushInitialAdminRequests(true);
    component.openAddModal();
    fixture.detectChanges();

    // Act
    component.handleSave({
      form: {
        name: 'Novo Whey',
        categorySlug: 'suplementos',
        supplierSlug: 'black-skull',
        skus: [{ erpCode: 131476, flavour: null, presentation: null }]
      }
    });

    const postReq = httpMock.expectOne(`${environment.apiUrl}/products`);
    expect(postReq.request.method).toBe('POST');
    postReq.flush(
      {
        status: 'CONFLICT',
        message: "O código ERP '131476' já está vinculado ao produto '100% Pure Whey 900g'.",
        code: 'ERP_CODE_ALREADY_MAPPED'
      },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    // Assert
    expect(component.responseStatus()).toBe(409);
    expect(component.responseMessage()).toBe("O código ERP '131476' já está vinculado ao produto '100% Pure Whey 900g'.");
    expect(component.isEntityModalOpen()).toBeTrue();
  });

  it('should expose erp-code and erp-status columns in Produtos tab and filter by erpStatus', () => {
    // Arrange
    httpMock = TestBed.inject(HttpTestingController);
    flushInitialAdminRequests(true);

    // Assert columns
    const colTypes = component.columns().map((c) => c.type);
    expect(colTypes).toContain('erp-code');
    expect(colTypes).toContain('erp-status');

    // Act — apply curationStatus filter from column header
    component.onFilterApply({ key: 'curationStatus', values: ['PENDING_IMAGE'] });

    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/products`);
    expect(req.request.params.getAll('curationStatus')).toEqual(['PENDING_IMAGE']);
    req.flush({ content: [], totalPages: 0, totalElements: 0, size: 10, number: 0, first: true, last: true, empty: true });
  });

  it('should NOT send curationStatus when both Completo and Incompleto are selected (equivale a sem filtro)', () => {
    httpMock = TestBed.inject(HttpTestingController);
    flushInitialAdminRequests(true);

    component.onFilterApply({ key: 'curationStatus', values: ['COMPLETE', 'PENDING_IMAGE'] });

    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/products`);
    expect(req.request.params.has('curationStatus')).toBeFalse();
    req.flush({ content: [], totalPages: 0, totalElements: 0, size: 10, number: 0, first: true, last: true, empty: true });
  });

  it('should send a single curationStatus when only one option is selected', () => {
    httpMock = TestBed.inject(HttpTestingController);
    flushInitialAdminRequests(true);

    component.onFilterApply({ key: 'curationStatus', values: ['COMPLETE'] });

    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/products`);
    expect(req.request.params.getAll('curationStatus')).toEqual(['COMPLETE']);
    req.flush({ content: [], totalPages: 0, totalElements: 0, size: 10, number: 0, first: true, last: true, empty: true });
  });

  it('should flag isTableLoading while a new page is being fetched and clear it afterwards', () => {
    httpMock = TestBed.inject(HttpTestingController);
    flushInitialAdminRequests(true);
    expect(component.isTableLoading()).toBeFalse();

    component.onPageChange(1);
    expect(component.isTableLoading()).toBeTrue();

    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/products`);
    req.flush({ content: [], totalPages: 2, totalElements: 12, size: 10, number: 1, first: false, last: true, empty: true });
    expect(component.isTableLoading()).toBeFalse();
  });

  describe('aba "Serviços" (hub, P-503)', () => {
    it('é a aba inicial e renderiza os cards de servicos[] da sessão', () => {
      httpMock = TestBed.inject(HttpTestingController);
      servicosSessao.set(['CATALOGO', 'PRODUTOS']);
      const f = TestBed.createComponent(AdminComponent);
      f.detectChanges();

      expect(f.componentInstance.pageTitle()).toBe('Serviços');
      const hub: HTMLElement = f.nativeElement.querySelector('app-hub-servicos');
      expect(hub).toBeTruthy();
      expect(hub.querySelector('[data-servico="CATALOGO"]')).toBeTruthy();
      expect(f.nativeElement.querySelector('app-dynamic-table')).toBeNull();
    });

    it('card interno seleciona a aba existente correspondente', () => {
      httpMock = TestBed.inject(HttpTestingController);
      servicosSessao.set(['PRODUTOS']);
      const f = TestBed.createComponent(AdminComponent);
      f.detectChanges();

      (f.nativeElement.querySelector('button[data-servico="PRODUTOS"]') as HTMLButtonElement).click();
      expect(f.componentInstance.pageTitle()).toBe('Produtos');
    });

    it('USUARIO não tem a aba Serviços e abre direto em Produtos', () => {
      httpMock = TestBed.inject(HttpTestingController);
      cargoSessao.set('USUARIO');
      const f = TestBed.createComponent(AdminComponent);
      f.detectChanges();

      expect(f.componentInstance.pageTitle()).toBe('Produtos');
      f.componentInstance.onTabChange('Serviços');
      expect(f.componentInstance.pageTitle()).toBe('Produtos');
    });

    it('VENDEDOR pode ficar no hub e continua impedido de abrir CRUDs', () => {
      httpMock = TestBed.inject(HttpTestingController);
      cargoSessao.set('VENDEDOR');
      const f = TestBed.createComponent(AdminComponent);
      f.detectChanges();

      f.componentInstance.onTabChange('Produtos');
      expect(f.componentInstance.pageTitle()).toBe('Serviços');
      f.componentInstance.onTabChange('Alterar Senha');
      expect(f.componentInstance.pageTitle()).toBe('Alterar Senha');
    });

    it('GERENTE abre no hub Serviços sem disparar requisições CRUD nem curadoria e pode alternar apenas para Alterar Senha', () => {
      httpMock = TestBed.inject(HttpTestingController);
      httpMock.match(() => true).forEach((r) => r.flush({ data: [], content: [] }));

      cargoSessao.set('GERENTE');
      servicosSessao.set(['CATALOGO', 'LISTA_PRECOS', 'VENDEDOR', 'ROTAS']);
      const f = TestBed.createComponent(AdminComponent);
      f.detectChanges();

      expect(httpMock.match(() => true).length).toBe(0);
      expect(f.componentInstance.pageTitle()).toBe('Serviços');
      expect(f.nativeElement.querySelector('.gerente-empty-state')).toBeNull();
      expect(f.nativeElement.querySelector('app-dynamic-table')).toBeNull();
      expect(f.nativeElement.querySelector('app-quick-curation-panel')).toBeNull();

      const hub: HTMLElement = f.nativeElement.querySelector('app-hub-servicos');
      expect(hub).toBeTruthy();
      expect(hub.querySelector('[data-servico="CATALOGO"]')).toBeTruthy();
      expect(hub.querySelector('[data-servico="LISTA_PRECOS"]')).toBeTruthy();
      expect(hub.querySelector('[data-servico="VENDEDOR"]')).toBeTruthy();
      expect(hub.querySelector('[data-servico="ROTAS"]')).toBeNull();

      f.componentInstance.onTabChange('Produtos');
      f.detectChanges();
      expect(f.componentInstance.pageTitle()).toBe('Serviços');
      expect(httpMock.match(() => true).length).toBe(0);

      f.componentInstance.onTabChange('Alterar Senha');
      f.detectChanges();
      expect(f.componentInstance.pageTitle()).toBe('Alterar Senha');
      expect(httpMock.match(() => true).length).toBe(0);
    });
  });

  it('exibe o aviso "Seu cargo não tem acesso a ..." vindo do login (P-504)', () => {
    httpMock = TestBed.inject(HttpTestingController);
    spyOn(TestBed.inject(Router), 'getCurrentNavigation').and.returnValue({
      extras: { state: { aviso: 'Seu cargo não tem acesso a Dashboard de Vendas.' } }
    } as never);
    const f = TestBed.createComponent(AdminComponent);
    f.detectChanges();

    expect(f.componentInstance.isResponseModalOpen()).toBeTrue();
    expect(f.componentInstance.responseMessage()).toBe('Seu cargo não tem acesso a Dashboard de Vendas.');
    expect(f.componentInstance.pageTitle()).toBe('Serviços');
  });
});
