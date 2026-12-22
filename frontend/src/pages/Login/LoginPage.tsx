import { FormEvent, useState } from "react";
import { Navigate } from "react-router-dom";
import { Bot, Download, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { friendlyError } from "../../services/api";
import { useAuth } from "../../contexts/AuthContext";
import { PermissionCenter } from "../../components/PermissionCenter";

export function LoginPage() {
  const { login, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Browsers can autofill controlled inputs without firing React's onChange.
    // Read the native form values as the source of truth so saved credentials
    // are submitted instead of the stale empty React state.
    const formData = new FormData(event.currentTarget);
    const submittedEmail = String(formData.get("email") || email).trim();
    const submittedPassword = String(formData.get("password") || password);
    setEmail(submittedEmail);
    setPassword(submittedPassword);
    setLoading(true);
    setError("");
    try {
      await login(submittedEmail, submittedPassword);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <main className="grid min-h-screen place-items-center p-4">
      <motion.form initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} onSubmit={submit} className="glass w-full max-w-md rounded-3xl p-8">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-cyan-400/15 text-cyanx shadow-glow"><Bot size={34} /></div>
          <h1 className="text-3xl font-black text-white">JARVIS 2.1</h1>
          <p className="mt-2 text-slate-300">Seu assistente inteligente para casa, rotina e automações.</p>
        </div>
        <label className="mb-4 block text-sm font-semibold text-slate-300">Email<input name="email" className="input mt-2" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="mb-4 block text-sm font-semibold text-slate-300">Senha<input name="password" className="input mt-2" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p role="alert" aria-live="polite" className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
        <button disabled={loading} className="btn btn-primary w-full"><Lock size={18} /> {loading ? "Autenticando..." : "Entrar"}</button>
        <Link to="/install" className="install-login-link"><Download size={16} /> Instalar JARVIS no PC ou Android</Link>
        <p className="mt-5 rounded-xl bg-white/5 p-3 text-center text-xs leading-relaxed text-slate-400">Use as credenciais da sua conta. Por segurança, dados de demonstração não são preenchidos nem exibidos nesta tela.</p>
      </motion.form>
      </main>
      <PermissionCenter />
    </>
  );
}


