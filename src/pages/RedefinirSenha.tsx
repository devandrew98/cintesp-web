import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, KeyRound, Loader2 } from 'lucide-react'
import { BrandLogo } from '@/components/layout/BrandLogo'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { useAuth } from '@/store/auth'

/**
 * Destino do link do e-mail "Esqueci minha senha". O Supabase abre uma sessão
 * temporária a partir do link; aqui a pessoa escolhe a nova senha.
 */
export function RedefinirSenhaPage() {
  const { session, carregando, redefinirSenha } = useAuth()
  const navigate = useNavigate()
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function submeter(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    if (senha.length < 6) return setErro('A senha deve ter ao menos 6 caracteres.')
    if (senha !== confirma) return setErro('As senhas não são iguais.')
    setEnviando(true)
    const { error } = await redefinirSenha(senha)
    setEnviando(false)
    if (error) {
      return setErro(
        error.toLowerCase().includes('different from the old')
          ? 'Escolha uma senha diferente da anterior.'
          : error,
      )
    }
    setFeito(true)
    setTimeout(() => navigate('/', { replace: true }), 1500)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <BrandLogo className="h-24 w-auto" />
        </div>
        <div className="card p-6">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Nova senha</h1>

          {carregando ? (
            <Loader2 className="mt-4 h-5 w-5 animate-spin text-brand-600" />
          ) : !session ? (
            <div className="mt-2 space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <p>Este link é inválido ou já expirou. Peça um novo na tela de entrada.</p>
              <Link to="/login" className="font-medium text-brand-600 hover:underline">
                Ir para a tela de entrada
              </Link>
            </div>
          ) : feito ? (
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Senha alterada! Entrando…
            </p>
          ) : (
            <form onSubmit={submeter} className="mt-3 space-y-4">
              <p className="text-sm text-slate-500">Escolha a nova senha de acesso.</p>
              <Field label="Nova senha">
                <Input type="password" required minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" />
              </Field>
              <Field label="Repita a nova senha">
                <Input type="password" required minLength={6} value={confirma} onChange={(e) => setConfirma(e.target.value)} autoComplete="new-password" />
              </Field>
              {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">{erro}</p>}
              <Button type="submit" disabled={enviando} icon={enviando ? undefined : KeyRound} className="w-full">
                {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Salvar nova senha'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
