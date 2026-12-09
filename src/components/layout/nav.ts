import {
  LayoutDashboard,
  CalendarClock,
  Clock,
  Users,
  CalendarDays,
  Megaphone,
  FolderOpen,
  FolderKanban,
  Mail,
  Search,
  FileBarChart,
  LifeBuoy,
  Headphones,
  UserCog,
  Boxes,
  Shield,
  Timer,
  Trophy,
  FileSignature,
  ClipboardList,
  QrCode,
  CalendarCheck,
  MapPin,
  Building2,
  Handshake,
  Settings,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  badge?: number
  /** Item visível só para quem tem esta permissão (o administrador sempre vê). */
  permissao?: string
}

export interface NavSection {
  title?: string
  items: NavItem[]
  /** Seção visível apenas para administradores (permissão `gerenciar_tudo`). */
  somenteAdmin?: boolean
  /** Seção visível só para quem tem esta permissão (o administrador sempre vê). */
  permissao?: string
  /** Seção visível só para o "Pesquisador Avaliador" (admin não vê só por ser admin). */
  somenteAvaliador?: boolean
  /** Seção visível só para contas liberadas (esconde de quem é Participante). */
  somenteLiberado?: boolean
}

export const navSections: NavSection[] = [
  {
    // Plataforma: some para quem ainda é Participante (aguardando liberação).
    somenteLiberado: true,
    items: [
      { label: 'Minha área de trabalho', to: '/', icon: LayoutDashboard },
      { label: 'Quadro de Disponibilidade', to: '/quadro', icon: CalendarClock },
      { label: 'Meu Perfil', to: '/meu-horario', icon: Clock },
      { label: 'Pesquisadores', to: '/pesquisadores', icon: Users },
      { label: 'Agenda do Dia', to: '/agenda', icon: CalendarDays },
      { label: 'Avisos', to: '/avisos', icon: Megaphone },
      { label: 'Documentos', to: '/documentos', icon: FolderOpen },
      { label: 'Projetos', to: '/projetos', icon: FolderKanban },
      { label: 'Visitas e Eventos', to: '/registros', icon: Handshake },
      { label: 'Meu Acesso', to: '/meu-acesso', icon: Timer },
      { label: 'Ranking', to: '/ranking', icon: Trophy },
      { label: 'Assinaturas e Relatórios', to: '/assinar-documentos', icon: FileSignature },
      { label: 'Busca Rápida', to: '/busca', icon: Search },
      { label: 'Relatórios', to: '/relatorios', icon: FileBarChart },
      { label: 'Assinatura de E-mail', to: '/assinatura-email', icon: Mail },
    ],
  },
  {
    // Busca de pesquisador + QR de acesso: administrador ou perfil de registro de ponto.
    permissao: 'registrar_ponto',
    items: [{ label: 'QR de Acesso', to: '/qr-acesso', icon: QrCode }],
  },
  {
    // Agendamento de avaliações: só a tag "Pesquisador Avaliador".
    somenteAvaliador: true,
    items: [{ label: 'Agendamentos', to: '/agendamentos', icon: CalendarCheck }],
  },
  {
    // Disponível para TODOS os usuários logados (inclusive Participante).
    items: [{ label: 'Abrir Chamado', to: '/abrir-chamado', icon: LifeBuoy }],
  },
  {
    title: 'Administração',
    // Todo este bloco some do menu para quem não é administrador.
    somenteAdmin: true,
    items: [
      { label: 'Chamados', to: '/admin/chamados', icon: Headphones },
      { label: 'Pesquisadores', to: '/admin/pesquisadores', icon: UserCog },
      { label: 'Registro de Ponto', to: '/admin/ponto', icon: Timer },
      { label: 'Consignados', to: '/admin/consignados', icon: Boxes },
      { label: 'Relatórios', to: '/admin/relatorios', icon: FileBarChart },
      { label: 'Inventário Patrimonial', to: '/admin/inventario', icon: ClipboardList },
      { label: 'Funções', to: '/admin/funcoes', icon: Shield },
      { label: 'Horários', to: '/admin/horarios', icon: Clock },
      { label: 'Áreas de Atuação', to: '/admin/areas', icon: MapPin },
      { label: 'Instituições', to: '/admin/instituicoes', icon: Building2 },
      { label: 'Configurações', to: '/admin/configuracoes', icon: Settings },
    ],
  },
]
