import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';

import { AdminNavComponent } from './admin-nav.component';
import { SessionService } from '../../../../services/session/session.service';
import { Cargo } from '../../../../types/auth/SessaoRes.interface';

describe('AdminNavComponent', () => {
  let component: AdminNavComponent;
  let fixture: ComponentFixture<AdminNavComponent>;
  const cargoSessao = signal<Cargo | null>(null);

  beforeEach(async () => {
    cargoSessao.set(null);
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessionService, useValue: { cargo: cargoSessao.asReadonly() } }
      ],
      imports: [AdminNavComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminNavComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('activeTab', 'Produtos');
    fixture.detectChanges();
  });

  const rotulos = () => component.tabs().map((t) => t.label);

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('usa o cargo do SessionService quando o pai não informa', () => {
    cargoSessao.set('VENDEDOR');
    expect(rotulos()).toEqual(['Serviços', 'Alterar Senha']);

    cargoSessao.set('USUARIO');
    expect(rotulos()).toEqual(['Produtos', 'Categorias de Produtos', 'Fornecedores', 'Banners', 'Alterar Senha']);

    cargoSessao.set('GERENTE');
    expect(rotulos()).toEqual(['Serviços', 'Alterar Senha']);

    cargoSessao.set('ADMIN');
    expect(rotulos()).toEqual([
      'Serviços', 'Produtos', 'Categorias de Produtos', 'Fornecedores', 'Banners', 'Usuários', 'Alterar Senha'
    ]);
  });

  it('retorna lista vazia quando o cargo é nulo (fail-closed)', () => {
    cargoSessao.set(null);
    expect(rotulos()).toEqual([]);
  });

  it('prioriza o cargo informado pelo AdminComponent', () => {
    cargoSessao.set('ADMIN');
    fixture.componentRef.setInput('userRole', 'VENDEDOR');
    expect(rotulos()).toEqual(['Serviços', 'Alterar Senha']);

    fixture.componentRef.setInput('userRole', 'GERENTE');
    expect(rotulos()).toEqual(['Serviços', 'Alterar Senha']);
  });
});
