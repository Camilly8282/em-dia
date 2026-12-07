/** Catálogo fixo de permissões (RBAC). A seed sincroniza esta lista com a tabela `permissions`. */
export const PERMISSIONS = [
  { key: 'users.view', module: 'users', description: 'Visualizar usuários' },
  { key: 'users.create', module: 'users', description: 'Criar usuários' },
  { key: 'users.update', module: 'users', description: 'Editar usuários e redefinir acesso' },
  { key: 'users.deactivate', module: 'users', description: 'Ativar/desativar usuários' },
  { key: 'roles.view', module: 'roles', description: 'Visualizar perfis e permissões' },
  { key: 'roles.manage', module: 'roles', description: 'Criar perfis e alterar permissões' },
  { key: 'units.view', module: 'units', description: 'Visualizar clientes, empresas e CNPJs' },
  { key: 'units.create', module: 'units', description: 'Cadastrar clientes, empresas e CNPJs' },
  { key: 'units.update', module: 'units', description: 'Editar clientes, empresas e CNPJs' },
  { key: 'units.deactivate', module: 'units', description: 'Ativar/inativar clientes, empresas e CNPJs' },
  { key: 'obligations.manage', module: 'obligations', description: 'Gerenciar tipos de obrigação e regras de prazo' },
  { key: 'deliveries.view_all', module: 'deliveries', description: 'Ver entregas de todos das filiais vinculadas' },
  { key: 'deliveries.create', module: 'deliveries', description: 'Criar entregas' },
  { key: 'deliveries.update', module: 'deliveries', description: 'Atualizar entregas' },
  { key: 'deliveries.assign', module: 'deliveries', description: 'Atribuir responsável' },
  { key: 'deliveries.delete', module: 'deliveries', description: 'Excluir entregas' },
  { key: 'reports.view', module: 'reports', description: 'Ver relatórios e painel gerencial' },
  { key: 'settings.manage', module: 'settings', description: 'Alterar configurações gerais' },
  { key: 'audit.view', module: 'audit', description: 'Consultar auditoria' },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]['key'];

/** Perfil de sistema: sempre tem todas as permissões e não pode ser alterado nem excluído. */
export const ADMIN_ROLE = 'ADMIN';

export const DEFAULT_ROLES: { name: string; description: string; permissions: PermissionKey[] }[] = [
  { name: ADMIN_ROLE, description: 'Administrador do sistema', permissions: PERMISSIONS.map((p) => p.key) },
  {
    name: 'COORDINATOR',
    description: 'Coordenador: acompanha e distribui entregas das filiais vinculadas',
    permissions: [
      'units.view',
      'deliveries.view_all',
      'deliveries.create',
      'deliveries.update',
      'deliveries.assign',
      'reports.view',
    ],
  },
  {
    name: 'ASSISTANT',
    description: 'Auxiliar: atualiza as entregas atribuídas a si',
    permissions: ['deliveries.update'],
  },
];

/** Permissões que dão acesso à área administrativa (qualquer uma delas basta). */
export const ADMIN_AREA_PERMISSIONS: PermissionKey[] = [
  'users.view',
  'roles.view',
  'units.view',
  'obligations.manage',
  'audit.view',
];
