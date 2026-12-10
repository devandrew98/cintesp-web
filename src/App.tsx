import { lazy, Suspense } from 'react'
import { Routes, Route, Outlet, Navigate } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { RequireLiberado } from '@/components/auth/RequireLiberado'
import { LoginPage } from '@/pages/Login'
import { RedefinirSenhaPage } from '@/pages/RedefinirSenha'
import { PontoPage } from '@/pages/Ponto'
import { RegistrarPontoPage } from '@/pages/RegistrarPonto'
import { QrAcessoPage } from '@/pages/QrAcesso'
import { RequirePermissao } from '@/components/auth/RequirePermissao'
import { MeuAcessoPage } from '@/pages/MeuAcesso'
import { RegistrosPage } from '@/pages/Registros'
import { ProjetoDetalhePage } from '@/pages/ProjetoDetalhe'
import { MeusAfazeresPage } from '@/pages/MeusAfazeres'
import { RankingPage } from '@/pages/Ranking'
import { AgendamentoPage } from '@/pages/Agendamento'
import { AgendamentosAvaliadorPage } from '@/pages/AgendamentosAvaliador'
import { RequireAvaliador } from '@/components/auth/RequireAvaliador'
import { AssinarDocumentosPage } from '@/pages/AssinarDocumentos'
// Carregada sob demanda: traz PDF/Excel/imagem e não precisa pesar o bundle principal.
const InventarioPage = lazy(() => import('@/pages/Inventario').then((m) => ({ default: m.InventarioPage })))
import { AbrirChamadoPage } from '@/pages/AbrirChamado'
import { ChamadosAdminPage } from '@/pages/admin/ChamadosAdmin'
import { AdminRelatoriosPage } from '@/pages/admin/Relatorios'
import { AdminRelatorioNovoPage } from '@/pages/admin/RelatorioNovo'
import { AdminRelatorioDetalhePage } from '@/pages/admin/RelatorioDetalhe'
import { AdminRelatorioEditarPage } from '@/pages/admin/RelatorioEditar'
import { PreencherRelatorioPage } from '@/pages/PreencherRelatorio'
import { AssinarRelatorioPage } from '@/pages/AssinarRelatorio'
import { AdminRelatorioAssinarPage } from '@/pages/admin/RelatorioAssinar'
import { VisualizarRelatorioPage } from '@/pages/VisualizarRelatorio'
import { AdminConsignadosPage } from '@/pages/admin/Consignados'
import { AreaDeTrabalhoPage } from '@/pages/AreaDeTrabalho'
import { QuadroPage } from '@/pages/Quadro'
import { MeuHorarioPage } from '@/pages/MeuHorario'
import { PesquisadoresPage } from '@/pages/Pesquisadores'
import { AgendaPage } from '@/pages/Agenda'
import { BuscaPage } from '@/pages/Busca'
import { RelatoriosPage } from '@/pages/Relatorios'
import { AvisosPage } from '@/pages/Avisos'
import { DocumentosPage } from '@/pages/Documentos'
import { ProjetosPage } from '@/pages/Projetos'
import { AssinaturaEmailPage } from '@/pages/AssinaturaEmail'
import { AdminUsuariosPage } from '@/pages/admin/Usuarios'
import { AdminPesquisadoresPage } from '@/pages/admin/Pesquisadores'
import { AdminHorariosPage } from '@/pages/admin/Horarios'
import { AdminFuncoesPage } from '@/pages/admin/Funcoes'
import { AdminAreasPage } from '@/pages/admin/Areas'
import { AdminInstituicoesPage } from '@/pages/admin/Instituicoes'
import { AdminConfiguracoesPage } from '@/pages/admin/Configuracoes'
import { AdminPontoPage } from '@/pages/admin/Ponto'
import { AdminEmConstrucao } from '@/pages/admin/AdminEmConstrucao'
import { RequireAdmin } from '@/components/auth/RequireAdmin'
import { Placeholder } from '@/pages/Placeholder'

export default function App() {
  return (
    <Routes>
      {/* Rota pública de autenticação */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />

      {/* Autoatendimento do ponto pelo celular: PÚBLICA de propósito — o
          pesquisador lê o QR com a câmera, geralmente sem sessão no app.
          A autorização é só o token (ver docs/supabase-ponto-autoatendimento.sql). */}
      <Route path="/ponto/:token" element={<RegistrarPontoPage />} />

      {/* Formulário de agendamento de avaliações: PÚBLICO (sem login). Os dados vão por funções
          que validam tudo no servidor (ver docs/supabase-agendamentos.sql). */}
      <Route path="/agendamento" element={<AgendamentoPage />} />

      {/* Terminal de ponto (kiosk): exige login, mas SEM o menu/sidebar do app. */}
      <Route
        path="/ponto"
        element={
          <RequireAuth>
            <PontoPage />
          </RequireAuth>
        }
      />

      {/* Tudo abaixo exige login (quando o Supabase está configurado) */}
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        {/* Acessível a QUALQUER usuário logado (inclusive Participante) */}
        <Route path="/abrir-chamado" element={<AbrirChamadoPage />} />

        {/* Plataforma — bloqueada para quem ainda é Participante */}
        <Route
          element={
            <RequireLiberado>
              <Outlet />
            </RequireLiberado>
          }
        >
          <Route index element={<AreaDeTrabalhoPage />} />
          <Route path="/quadro" element={<QuadroPage />} />
          <Route path="/meu-horario" element={<MeuHorarioPage />} />
          <Route path="/pesquisadores" element={<PesquisadoresPage />} />
          <Route path="/agenda" element={<AgendaPage />} />
          <Route path="/afazeres" element={<MeusAfazeresPage />} />
          <Route path="/avisos" element={<AvisosPage />} />
          <Route path="/documentos" element={<DocumentosPage />} />
          <Route path="/projetos" element={<ProjetosPage />} />
          <Route path="/projetos/:id" element={<ProjetoDetalhePage />} />
          <Route path="/registros" element={<RegistrosPage />} />
          <Route path="/meu-acesso" element={<MeuAcessoPage />} />
          <Route path="/ranking" element={<RankingPage />} />
          <Route path="/assinar-documentos" element={<AssinarDocumentosPage />} />
          <Route path="/assinar-documentos/relatorio/:envioId" element={<PreencherRelatorioPage />} />
          <Route path="/assinar-documentos/relatorio/:envioId/assinar" element={<AssinarRelatorioPage />} />
          <Route path="/assinar-documentos/relatorio/:envioId/visualizar" element={<VisualizarRelatorioPage />} />
          <Route path="/qr-acesso" element={<RequirePermissao permissao="registrar_ponto"><QrAcessoPage /></RequirePermissao>} />
          <Route path="/agendamentos" element={<RequireAvaliador><AgendamentosAvaliadorPage /></RequireAvaliador>} />
          <Route path="/busca" element={<BuscaPage />} />
          <Route path="/relatorios" element={<RelatoriosPage />} />
          <Route path="/assinatura-email" element={<AssinaturaEmailPage />} />
        </Route>

        {/* Administração */}
        <Route path="/admin/chamados" element={<RequireAdmin><ChamadosAdminPage /></RequireAdmin>} />
        <Route path="/admin/consignados" element={<RequireAdmin><AdminConsignadosPage /></RequireAdmin>} />
        <Route path="/admin/relatorios" element={<RequireAdmin><AdminRelatoriosPage /></RequireAdmin>} />
        <Route path="/admin/relatorios/novo" element={<RequireAdmin><AdminRelatorioNovoPage /></RequireAdmin>} />
        <Route path="/admin/relatorios/:id/assinar/:envioId" element={<RequireAdmin><AdminRelatorioAssinarPage /></RequireAdmin>} />
        <Route path="/admin/relatorios/:id/editar" element={<RequireAdmin><AdminRelatorioEditarPage /></RequireAdmin>} />
        <Route path="/admin/relatorios/:id" element={<RequireAdmin><AdminRelatorioDetalhePage /></RequireAdmin>} />
        <Route path="/admin/pesquisadores" element={<RequireAdmin><AdminPesquisadoresPage /></RequireAdmin>} />
        {/* Rotas antigas, agora unificadas em "Pesquisadores" (mantidas p/ links salvos) */}
        <Route path="/admin/usuarios" element={<RequireAdmin><AdminUsuariosPage /></RequireAdmin>} />
        <Route path="/admin/participantes" element={<Navigate to="/admin/pesquisadores" replace />} />
        <Route path="/admin/funcoes" element={<RequireAdmin><AdminFuncoesPage /></RequireAdmin>} />
        <Route path="/admin/horarios" element={<RequireAdmin><AdminHorariosPage /></RequireAdmin>} />
        <Route path="/admin/areas" element={<RequireAdmin><AdminAreasPage /></RequireAdmin>} />
        <Route path="/admin/instituicoes" element={<RequireAdmin><AdminInstituicoesPage /></RequireAdmin>} />
        <Route path="/admin/configuracoes" element={<RequireAdmin><AdminConfiguracoesPage /></RequireAdmin>} />
        <Route path="/admin/ponto" element={<RequireAdmin><AdminPontoPage /></RequireAdmin>} />
        <Route path="/admin/inventario" element={<RequireAdmin><Suspense fallback={<div className="py-16 text-center text-sm text-slate-400">Carregando…</div>}><InventarioPage /></Suspense></RequireAdmin>} />
        <Route path="/inventario" element={<Navigate to="/admin/inventario" replace />} />

        <Route path="*" element={<Placeholder title="Página não encontrada" fase="—" descricao="O endereço acessado não existe." />} />
      </Route>
    </Routes>
  )
}
