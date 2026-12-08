import { useMemo, useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Clock,
  Search,
  Pencil,
  X,
  Sun,
  Sunset,
  Users2,
  CalendarCheck,
  CalendarDays,
  List,
  AlertTriangle,
} from 'lucide-react'
import { AdminShell } from '@/components/admin/AdminShell'
import { HorarioEditor } from '@/components/admin/HorarioEditor'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Field'
import { StatCard } from '@/components/ui/StatCard'
import { listarUsuarios, listarTodosHorarios, salvarHorarios } from '@/data/api'
import {
  diasAtivos,
  formatarHoras,
  horasSemanais,
  ordemDias,
  rotuloDia,
} from '@/lib/horarios'
import { cn } from '@/lib/utils'
import type { BlocoHorario, DiaSemana, HorarioDia, Usuario } from '@/types'

const turnos = [
  { id: 'manha', nome: 'Manhã', icone: Sun, cor: 'text-amber-700 dark:text-amber-300' },
  { id: 'tarde', nome: 'Tarde', icone: Sunset, cor: 'text-sky-700 dark:text-sky-300' },
] as const

type Turno = (typeof turnos)[number]['id']
type Local = 'arena' | 'home_office'

/**
 * Tela "Administração > Horários".
 *
 * Aqui o administrador enxerga e ajusta os horários de TODA a equipe:
 *   • calendário semanal com pesquisadores por dia e turno;
 *   • lista de pesquisadores com dias ativos e carga horária semanal;
 *   • editor do horário de qualquer pessoa (reaproveita o `HorarioEditor`).
 *
 * Diferente de "Meu Horário", onde cada um edita apenas o próprio.
 */
export function AdminHorariosPage() {
  const queryClient = useQueryClient()

  const { data: usuarios = [], isLoading: carregandoUsuarios, isError: erroUsuarios } = useQuery({
    queryKey: ['usuarios'],
    queryFn: listarUsuarios,
  })
  const { data: horariosPorUsuario = {}, isLoading: carregandoHorarios, isError: erroHorarios } = useQuery({
    queryKey: ['horarios-todos'],
    queryFn: listarTodosHorarios,
  })

  // Salva o horário da pessoa que está sendo editada.
  const salvarMut = useMutation({
    mutationFn: ({ usuarioId, horarios }: { usuarioId: string; horarios: HorarioDia[] }) =>
      salvarHorarios(usuarioId, horarios),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['horarios-todos'] }),
  })

  const [busca, setBusca] = useState('')
  const [visao, setVisao] = useState<'calendario' | 'lista'>('calendario')
  const [dia, setDia] = useState<DiaSemana | ''>('')
  const [turno, setTurno] = useState<Turno | ''>('')
  const [local, setLocal] = useState<Local | ''>('')
  const [editandoId, setEditandoId] = useState<string | null>(null)
  // Usado para rolar até o editor quando alguém é selecionado.
  const editorRef = useRef<HTMLDivElement>(null)

  const carregando = carregandoUsuarios || carregandoHorarios
  const erro = erroUsuarios || erroHorarios
  const diasVisiveis = dia ? [dia] : ordemDias
  const turnosVisiveis = turno ? turnos.filter((t) => t.id === turno) : turnos

  // Apenas usuários ativos entram no planejamento de horários.
  const ativos = useMemo(() => usuarios.filter((u) => u.status === 'ativo'), [usuarios])

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return ativos.filter((u) => {
      if (q && !u.nome.toLowerCase().includes(q) && !u.funcao.nome.toLowerCase().includes(q)) {
        return false
      }
      if (!dia && !turno && !local) return true
      return (horariosPorUsuario[u.id] ?? []).some((h) =>
        (!dia || h.dia === dia) && turnos.some(({ id }) =>
          (!turno || id === turno) && correspondeAoLocal(h[id], local),
        ),
      )
    })
  }, [ativos, busca, dia, turno, local, horariosPorUsuario])

  // Indicadores do topo.
  const semHorario = ativos.filter((u) => diasAtivos(horariosPorUsuario[u.id] ?? []) === 0).length
  const mediaHoras = useMemo(() => {
    const comHorario = ativos.filter((u) => (horariosPorUsuario[u.id] ?? []).length > 0)
    if (comHorario.length === 0) return 0
    const total = comHorario.reduce((s, u) => s + horasSemanais(horariosPorUsuario[u.id] ?? []), 0)
    return total / comHorario.length
  }, [ativos, horariosPorUsuario])

  const usuarioEditando = ativos.find((u) => u.id === editandoId) ?? null

  /** Abre o editor da pessoa e rola a tela até ele. */
  function abrirEditor(id: string) {
    setEditandoId(id)
    // Espera o editor aparecer no DOM antes de rolar.
    setTimeout(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  return (
    <AdminShell>
      {/* ---------- Indicadores ---------- */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={Users2}
          value={ativos.length}
          label="Pesquisadores ativos"
          hint="No planejamento"
          accent="green"
        />
        <StatCard
          icon={CalendarCheck}
          value={formatarHoras(mediaHoras)}
          label="Média semanal"
          hint="Por pesquisador com horário"
          accent="blue"
        />
        <StatCard
          icon={AlertTriangle}
          value={semHorario}
          label="Sem horário definido"
          hint="Precisam ser configurados"
          accent={semHorario > 0 ? 'amber' : 'violet'}
        />
      </div>

      <section className="card mb-6">
        <header className="space-y-4 border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">Horários da equipe</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {visao === 'calendario' ? 'Selecione um pesquisador para editar seu horário.' : 'Consulte a carga semanal e edite os horários individuais.'}
              </p>
            </div>
            <div className="flex gap-2" role="group" aria-label="Visualização">
              <Button type="button" size="sm" icon={CalendarDays} aria-pressed={visao === 'calendario'}
                variant={visao === 'calendario' ? 'primary' : 'secondary'} onClick={() => setVisao('calendario')}>
                Calendário
              </Button>
              <Button type="button" size="sm" icon={List} aria-pressed={visao === 'lista'}
                variant={visao === 'lista' ? 'primary' : 'secondary'} onClick={() => setVisao('lista')}>
                Lista
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(12rem,2fr)_repeat(3,minmax(0,1fr))]">
            <div className="col-span-2 lg:col-span-1">
              <Field label="Pesquisador">
                <span className="relative block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou função" className="pl-9" />
                </span>
              </Field>
            </div>
            <Field label="Dia da semana">
              <Select value={dia} onChange={(e) => setDia(e.target.value as DiaSemana | '')}>
                <option value="">Todos os dias</option>
                {ordemDias.map((dia) => <option key={dia} value={dia}>{rotuloDia[dia]}</option>)}
              </Select>
            </Field>
            <Field label="Turno">
              <Select value={turno} onChange={(e) => setTurno(e.target.value as Turno | '')}>
                <option value="">Todos os turnos</option>
                {turnos.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
              </Select>
            </Field>
            <div className="col-span-2 lg:col-span-1">
              <Field label="Local">
                <Select value={local} onChange={(e) => setLocal(e.target.value as Local | '')}>
                  <option value="">Todos os locais</option>
                  <option value="arena">Presencial</option>
                  <option value="home_office">Home office</option>
                </Select>
              </Field>
            </div>
          </div>
        </header>

        {carregando || erro || filtrados.length === 0 ? (
          <p role="status" className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {carregando ? 'Carregando horários…' : erro ? 'Não foi possível carregar os horários.' : 'Nenhum pesquisador encontrado com esses filtros.'}
          </p>
        ) : visao === 'calendario' ? (
          <CalendarioHorarios
            dias={diasVisiveis}
            turnosVisiveis={turnosVisiveis}
            pesquisadores={filtrados}
            horarios={horariosPorUsuario}
            local={local}
            editandoId={editandoId}
            onEditar={abrirEditor}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Pesquisador</th>
                  <th className="px-4 py-3">Dias ativos</th>
                  <th className="px-4 py-3">Carga semanal</th>
                  <th className="px-4 py-3">Semana</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtrados.map((u) => {
                  const horarios = horariosPorUsuario[u.id] ?? []
                  const dias = diasAtivos(horarios)
                  const horas = horasSemanais(horarios)
                  return (
                    <tr
                      key={u.id}
                      className={cn(
                        'hover:bg-slate-50 dark:hover:bg-slate-800/60',
                        editandoId === u.id && 'bg-brand-50/60 dark:bg-brand-500/10',
                      )}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar nome={u.nome} fotoUrl={u.fotoUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                              {u.nome}
                            </p>
                            <p className="truncate text-xs text-slate-400">{u.funcao.nome}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {dias === 0 ? (
                          <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                            Não definido
                          </span>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-300">{dias} dia(s)</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {horas > 0 ? formatarHoras(horas) : '—'}
                      </td>
                      {/* Mini-visão da semana: um quadradinho por dia */}
                      <td className="px-4 py-3">
                        <MiniSemana horarios={horarios} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={Pencil}
                          onClick={() => abrirEditor(u.id)}
                        >
                          Editar
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---------- Editor da pessoa selecionada ---------- */}
      {usuarioEditando && (
        <div ref={editorRef} className="scroll-mt-24">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar nome={usuarioEditando.nome} fotoUrl={usuarioEditando.fotoUrl} size="md" />
              <div>
                <h2 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                  <Clock className="h-4 w-4 text-brand-600" />
                  Horário de {usuarioEditando.nome}
                </h2>
                <p className="text-sm text-slate-500">
                  As alterações valem para a semana toda, a partir do salvamento.
                </p>
              </div>
            </div>
            <Button variant="ghost" icon={X} onClick={() => setEditandoId(null)}>
              Fechar
            </Button>
          </div>

          {/* key = id do usuário → o editor recarrega ao trocar de pessoa */}
          <HorarioEditor
            key={usuarioEditando.id}
            horariosIniciais={horariosPorUsuario[usuarioEditando.id] ?? []}
            onSalvar={async (horarios) => {
              await salvarMut.mutateAsync({ usuarioId: usuarioEditando.id, horarios })
            }}
          />
        </div>
      )}
    </AdminShell>
  )
}

function correspondeAoLocal(bloco: BlocoHorario | undefined, local: Local | '') {
  return bloco?.ativo && (!local || (bloco.local ?? 'arena') === local)
}

function CalendarioHorarios({
  dias,
  turnosVisiveis,
  pesquisadores,
  horarios,
  local,
  editandoId,
  onEditar,
}: {
  dias: DiaSemana[]
  turnosVisiveis: ReadonlyArray<(typeof turnos)[number]>
  pesquisadores: Usuario[]
  horarios: Record<string, HorarioDia[]>
  local: Local | ''
  editandoId: string | null
  onEditar: (id: string) => void
}) {
  return (
    <div className="overflow-x-auto p-4" role="region" aria-label="Calendário semanal" tabIndex={0}>
      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(${dias.length > 1 ? '9rem' : '0'}, 1fr))` }}
      >
        {dias.map((dia) => (
          <h3 key={dia} className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-100">
            {rotuloDia[dia].replace('-feira', '')}
          </h3>
        ))}
        {turnosVisiveis.flatMap(({ id, nome, icone: Icone, cor }) => dias.map((dia) => {
          const escalados = pesquisadores.flatMap((usuario) => {
            const bloco = horarios[usuario.id]?.find((h) => h.dia === dia)?.[id]
            return bloco && correspondeAoLocal(bloco, local) ? [{ usuario, bloco }] : []
          })
          const presenciais = escalados.filter(({ bloco }) => bloco.local !== 'home_office').length

          return (
            <section key={`${dia}-${id}`} aria-label={`${rotuloDia[dia]}, ${nome}`}
              className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-1">
                <h4 className={cn('flex items-center gap-1 text-xs font-semibold', cor)}>
                  <Icone aria-hidden="true" className="h-3.5 w-3.5" />
                  {nome}
                </h4>
                <span className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
                  {local === 'home_office' ? `${escalados.length} remotos` : `${presenciais} no lab`}
                </span>
              </div>
              {escalados.length === 0 ? (
                <p className="px-1 py-3 text-xs text-slate-500 dark:text-slate-400">Sem escala</p>
              ) : (
                <ul className={cn(
                  'grid max-h-72 gap-1.5 overflow-y-auto p-0.5',
                  dias.length === 1 && 'sm:grid-cols-2 lg:grid-cols-3',
                )}>
                  {escalados.map(({ usuario, bloco }) => (
                    <li key={usuario.id}>
                      <button
                        type="button"
                        onClick={() => onEditar(usuario.id)}
                        aria-label={`Editar horário de ${usuario.nome}`}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-lg border px-1.5 py-2 text-left transition-colors hover:border-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500',
                          editandoId === usuario.id
                            ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15'
                            : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800',
                        )}
                      >
                        <Avatar nome={usuario.nome} fotoUrl={usuario.fotoUrl} size="sm" className="h-6 w-6 text-[10px]" />
                        <span className="min-w-0">
                          <span className="block break-words text-xs font-medium text-slate-900 dark:text-slate-100">{usuario.nome}</span>
                          <span className="block text-[11px] tabular-nums text-slate-600 dark:text-slate-400">{bloco.inicio}–{bloco.fim}</span>
                          {bloco.local === 'home_office' && (
                            <span className="block text-[11px] font-medium text-violet-700 dark:text-violet-300">Home office</span>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        }))}
      </div>
    </div>
  )
}

/**
 * Resumo visual da semana de uma pessoa: um quadradinho por dia, dividido
 * em manhã (cima) e tarde (baixo). Verde = disponível.
 */
function MiniSemana({ horarios }: { horarios: HorarioDia[] }) {
  const iniciais = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']

  return (
    <div className="flex gap-1">
      {ordemDias.map((dia, i) => {
        const h = horarios.find((x) => x.dia === dia)
        return (
          <div
            key={dia}
            className="flex flex-col items-center gap-0.5"
            title={`${rotuloDia[dia]}: ${
              h?.manha?.ativo || h?.tarde?.ativo
                ? [h?.manha?.ativo && 'manhã', h?.tarde?.ativo && 'tarde'].filter(Boolean).join(' e ')
                : 'sem disponibilidade'
            }`}
          >
            <span className="text-[9px] text-slate-300">{iniciais[i]}</span>
            <div className="overflow-hidden rounded-sm">
              <div
                className={cn(
                  'h-1.5 w-3',
                  h?.manha?.ativo ? 'bg-amber-400' : 'bg-slate-200 dark:bg-slate-700',
                )}
              />
              <div
                className={cn(
                  'h-1.5 w-3',
                  h?.tarde?.ativo ? 'bg-sky-400' : 'bg-slate-200 dark:bg-slate-700',
                )}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
