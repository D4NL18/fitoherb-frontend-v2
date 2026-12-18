import { SuppliersComponent } from './views/suppliers/suppliers.component';
import { Routes } from '@angular/router';
import { HomeComponent } from './views/home/home.component';
import { AboutComponent } from './views/about/about.component';
import { GalleryComponent } from './views/gallery/gallery.component';
import { ContactComponent } from './views/contact/contact.component';
import { LoginComponent } from './views/login/login.component';
import { AdminComponent } from './views/admin/admin.component';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { Cargo } from './types/auth/SessaoRes.interface';

export const routes: Routes = [
  {
    path: '',
    component: HomeComponent,
    title: 'Home - Fitoherb',
    pathMatch: 'full',
  },
  {
    path: 'quem-somos',
    component: AboutComponent,
    title: 'Quem Somos - Fitoherb',
  },
  {
    path: 'produtos',
    component: GalleryComponent,
    title: 'Produtos - Fitoherb',
  },
  {
    path: 'fornecedores',
    component: SuppliersComponent,
    title: 'Fornecedores - Fitoherb',
  },
  {
    path: 'contato',
    component: ContactComponent,
    title: 'Contato - Fitoherb',
  },
  {
    path: 'login',
    component: LoginComponent,
    title: 'Login - Fitoherb',
  },
  {
    path: 'admin',
    component: AdminComponent,
    title: 'Admin - Fitoherb',
    canActivate: [authGuard, roleGuard],
    // P-505: os cargos entram no painel; as abas por cargo seguem no admin-nav.
    data: { cargos: ['ADMIN', 'USUARIO', 'VENDEDOR', 'GERENTE'] satisfies Cargo[] },
  },
];
