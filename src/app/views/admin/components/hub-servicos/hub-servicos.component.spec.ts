import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HubServicosComponent } from './hub-servicos.component';
import { montarCardsDoHub } from './hub-servicos.model';
import { ServicoId } from '../../../../types/auth/SessaoRes.interface';
import { environment } from '../../../../../environments/environment';

/** Matriz do contrato auth-hub, seção 4 (o que /auth/me devolve por cargo). */
const SERVICOS_POR_CARGO: Record<'ADMIN' | 'USUARIO' | 'VENDEDOR', ServicoId[]> = {
  ADMIN: [
    'PRODUTOS', 'CATEGORIAS', 'FORNECEDORES', 'BANNERS', 'USUARIOS', 'ROTAS', 'ALTERAR_SENHA',
    'DASHBOARD', 'CATALOGO', 'CATALOGO_ADMIN', 'LISTA_PRECOS', 'VENDEDOR'
  ],
  USUARIO: ['PRODUTOS', 'CATEGORIAS', 'FORNECEDORES', 'BANNERS', 'ALTERAR_SENHA', 'CATALOGO'],
  VENDEDOR: ['ROTAS', 'ALTERAR_SENHA', 'CATALOGO', 'LISTA_PRECOS', 'VENDEDOR']
};

describe('montarCardsDoHub', () => {
  const ids = (s: ServicoId[]) => montarCardsDoHub(s, environment.servicosExternos).map((c) => c.id);

  it('ADMIN vê todos os cards (externos primeiro), ignorando CATALOGO_ADMIN e ROTAS', () => {
    expect(ids(SERVICOS_POR_CARGO.ADMIN)).toEqual([
      'DASHBOARD', 'CATALOGO', 'LISTA_PRECOS', 'VENDEDOR',
      'PRODUTOS', 'CATEGORIAS', 'FORNECEDORES', 'BANNERS', 'USUARIOS', 'ALTERAR_SENHA'
    ]);
  });

  it('USUARIO vê Catálogo e os CRUDs, sem Dashboard, Vendedor, Usuários e Rotas', () => {
    expect(ids(SERVICOS_POR_CARGO.USUARIO)).toEqual([
      'CATALOGO', 'PRODUTOS', 'CATEGORIAS', 'FORNECEDORES', 'BANNERS', 'ALTERAR_SENHA'
    ]);
  });

  it('VENDEDOR e GERENTE veem Área do Vendedor primeiro, depois Catálogo e Lista de Preços', () => {
    const vendedorIds = montarCardsDoHub(
      SERVICOS_POR_CARGO.VENDEDOR,
      environment.servicosExternos,
      'VENDEDOR'
    ).map((c) => c.id);
    const gerenteIds = montarCardsDoHub(
      SERVICOS_POR_CARGO.VENDEDOR,
      environment.servicosExternos,
      'GERENTE'
    ).map((c) => c.id);
    expect(vendedorIds).toEqual(['VENDEDOR', 'CATALOGO', 'LISTA_PRECOS', 'ALTERAR_SENHA']);
    expect(gerenteIds).toEqual(['VENDEDOR', 'CATALOGO', 'LISTA_PRECOS', 'ALTERAR_SENHA']);
  });

  it('LISTA_PRECOS abre a rota /menu/lista-precos do Cat\u00e1logo', () => {
    const card = montarCardsDoHub(SERVICOS_POR_CARGO.VENDEDOR, environment.servicosExternos).find((c) => c.id === 'LISTA_PRECOS');
    expect(card).toEqual(jasmine.objectContaining({ tipo: 'externo', titulo: 'Lista de Pre\u00e7os', url: `${environment.servicosExternos.CATALOGO}/menu/lista-precos` }));
  });

  it('usa as URLs do environment nos cards externos', () => {
    const cards = montarCardsDoHub(['DASHBOARD'], environment.servicosExternos);
    expect(cards[0]).toEqual(jasmine.objectContaining({ tipo: 'externo', url: environment.servicosExternos.DASHBOARD }));
  });

  it('direciona ADMIN (CATALOGO_ADMIN) e GERENTE para /menu do Catálogo e demais cargos para a raiz', () => {
    const adminCatalogo = montarCardsDoHub(SERVICOS_POR_CARGO.ADMIN, environment.servicosExternos, 'ADMIN').find((c) => c.id === 'CATALOGO');
    const managerCatalogo = montarCardsDoHub(SERVICOS_POR_CARGO.VENDEDOR, environment.servicosExternos, 'GERENTE').find((c) => c.id === 'CATALOGO');
    const sellerCatalogo = montarCardsDoHub(SERVICOS_POR_CARGO.VENDEDOR, environment.servicosExternos, 'VENDEDOR').find((c) => c.id === 'CATALOGO');
    const userCatalogo = montarCardsDoHub(SERVICOS_POR_CARGO.USUARIO, environment.servicosExternos, 'USUARIO').find((c) => c.id === 'CATALOGO');

    expect(adminCatalogo).toEqual(jasmine.objectContaining({ tipo: 'externo', url: `${environment.servicosExternos.CATALOGO}/menu` }));
    expect(managerCatalogo).toEqual(jasmine.objectContaining({ tipo: 'externo', url: `${environment.servicosExternos.CATALOGO}/menu` }));
    expect(sellerCatalogo).toEqual(jasmine.objectContaining({ tipo: 'externo', url: environment.servicosExternos.CATALOGO }));
    expect(userCatalogo).toEqual(jasmine.objectContaining({ tipo: 'externo', url: environment.servicosExternos.CATALOGO }));
  });
});

describe('HubServicosComponent', () => {
  let fixture: ComponentFixture<HubServicosComponent>;
  let el: HTMLElement;

  const montar = (servicos: ServicoId[], opcoes: { carregando?: boolean; erro?: boolean } = {}) => {
    fixture = TestBed.createComponent(HubServicosComponent);
    fixture.componentRef.setInput('servicos', servicos);
    fixture.componentRef.setInput('carregando', opcoes.carregando ?? false);
    fixture.componentRef.setInput('erro', opcoes.erro ?? false);
    fixture.detectChanges();
    el = fixture.nativeElement;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HubServicosComponent] }).compileComponents();
  });

  for (const cargo of ['ADMIN', 'USUARIO', 'VENDEDOR'] as const) {
    it(`${cargo} vê exatamente os cards do seu cargo`, () => {
      montar(SERVICOS_POR_CARGO[cargo]);
      const renderizados = Array.from(el.querySelectorAll('[data-servico]')).map((n) => n.getAttribute('data-servico'));
      expect(renderizados).toEqual(
        montarCardsDoHub(SERVICOS_POR_CARGO[cargo], environment.servicosExternos).map((c) => c.id)
      );
    });
  }

  it('card externo abre em nova aba com rel="noopener noreferrer"', () => {
    montar(['DASHBOARD']);
    const link = el.querySelector('a[data-servico="DASHBOARD"]') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(environment.servicosExternos.DASHBOARD);
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(link.getAttribute('aria-label')).toContain('nova aba');
  });

  it('card interno é botão de teclado e emite a aba correspondente', () => {
    montar(['PRODUTOS']);
    const emitido = jasmine.createSpy('abrirAba');
    fixture.componentInstance.abrirAba.subscribe(emitido);
    const botao = el.querySelector('button[data-servico="PRODUTOS"]') as HTMLButtonElement;
    expect(botao.type).toBe('button');
    botao.click();
    expect(emitido).toHaveBeenCalledWith('Produtos');
  });

  it('mostra skeleton enquanto carrega, sem cards', () => {
    montar([], { carregando: true });
    expect(el.querySelector('[aria-busy="true"]')).toBeTruthy();
    expect(el.querySelectorAll('.hub-card--skeleton').length).toBeGreaterThan(0);
    expect(el.querySelector('[data-servico]')).toBeNull();
  });

  it('mostra estado vazio com ação quando não há serviços', () => {
    montar([]);
    expect(el.textContent).toContain('Nenhum serviço liberado');
    const emitido = jasmine.createSpy('tentarNovamente');
    fixture.componentInstance.tentarNovamente.subscribe(emitido);
    (el.querySelector('.hub-estado button') as HTMLButtonElement).click();
    expect(emitido).toHaveBeenCalled();
  });

  it('mostra erro com "Tentar novamente"', () => {
    montar([], { erro: true });
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Não foi possível carregar');
  });
});
