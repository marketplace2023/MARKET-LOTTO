import { useState, type FormEvent } from "react";
import {
  ShieldCheck,
  TriangleAlert,
  LockKeyhole,
  Building2,
  ShieldHalf,
  ArrowLeft,
  Spade,
  Store,
} from "lucide-react";
import { api } from "@/api";
import type { AuthState, PrivateSpace } from "@/types";
import { consolePaths, marketPaths } from "@/routes";
import { spaceLink } from "@/spaces";
import { Fields } from "./ui";
import { Button } from "@/components/ui/button";

type Mode = "login" | "setup" | "invite";

const copy = {
  admin: {
    tag: "CONSOLA DEL PROVEEDOR",
    storyTitle: (
      <>
        Gobierna todo
        <br />
        tu <em>ecosistema.</em>
      </>
    ),
    storyText:
      "Catálogo, operadoras, contratos, cumplimiento y auditoría desde una consola exclusiva del equipo administrador.",
    title: "Consola\nadministrador.",
    text: "Solo cuentas del equipo del proveedor. Operadoras y agencias tienen su propio acceso.",
    submit: "Entrar a la consola",
    stats: [
      ["43", "juegos propios"],
      ["100%", "acciones auditadas"],
    ],
  },
  operator: {
    tag: "CONSOLA DE OPERADORAS",
    storyTitle: (
      <>
        Tu operadora.
        <br />
        <em>Tus agencias.</em>
      </>
    ),
    storyText:
      "Ofrece los juegos de VLT Originals y decide qué juegos llegan a cada una de tus agencias.",
    title: "Bienvenida\nde vuelta.",
    text: "Accede a la consola de tu operadora con tu correo y contraseña.",
    submit: "Entrar a mi consola",
    stats: [
      ["43", "juegos originales"],
      ["1", "consola para toda tu red"],
    ],
  },
  agency: {
    tag: "PORTAL DE AGENCIAS",
    storyTitle: (
      <>
        Tu agencia.
        <br />
        <em>Tu catálogo de casino.</em>
      </>
    ),
    storyText:
      "Accede a tu catálogo de tragamonedas, ruleta y otros juegos de VLT Originals.",
    title: "Bienvenido\nde vuelta.",
    text: "Accede al espacio de tu agencia con tu correo y contraseña.",
    submit: "Entrar a mi espacio",
    stats: [
      ["43", "juegos originales"],
      ["4", "categorías"],
    ],
  },
} as const;

export function AuthGate({
  auth,
  portal,
  mode = "login",
  inviteToken = "",
  onChange,
}: {
  auth: AuthState;
  portal: PrivateSpace;
  mode?: Mode;
  inviteToken?: string;
  onChange: () => void | Promise<void>;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const setup = mode === "setup" && !!auth.setupRequired;
  const invite = mode === "invite" && !!inviteToken;
  const text = copy[portal];

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api(
        invite ? "/auth/accept-invite" : setup ? "/auth/setup" : "/auth/login",
        "POST",
        invite ? { ...data, token: inviteToken } : data,
      );
      await onChange();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      className={`auth-layout auth-${portal} auth-agency house`}
    >
      <p className="house-demo-strip">
        <TriangleAlert size={15} aria-hidden="true" />
        Plataforma de demostración · Sin dinero real
      </p>
      <section className="auth-story">
        <a className="brand" href={spaceLink("public")}>
          <span className="brand-mark">
            <Spade fill="currentColor" aria-hidden="true" />
          </span>
          <span>
            market<span className="brand-light">lotto</span>
            <small>{text.tag}</small>
          </span>
        </a>
        <div className="auth-story-content">
          <h1>{text.storyTitle}</h1>
          <p>{text.storyText}</p>
          <div className="auth-stats">
            {text.stats.map(([value, caption]) => (
              <span key={caption}>
                <strong>{value}</strong>
                {caption}
              </span>
            ))}
            <span>
              <ShieldCheck size={23} />
              {portal === "admin" ? (
                <>
                  Espacio separado
                  <br />
                  de operadoras y agencias
                </>
              ) : portal === "operator" ? (
                <>
                  Cada agencia
                  <br />
                  ve solo lo suyo
                </>
              ) : (
                <>
                  Acceso protegido
                  <br />
                  por agencia
                </>
              )}
            </span>
          </div>
        </div>
        <footer>Gestión B2B · Demostraciones sin dinero real</footer>
      </section>
      <section className="auth-panel">
        <div className="auth-top">
          <a href={spaceLink("public")} className="auth-back">
            <ArrowLeft size={15} /> Marketplace
          </a>
          <span className={`portal-chip portal-chip-${portal}`}>
            {portal === "admin" ? (
              <ShieldHalf size={14} />
            ) : portal === "operator" ? (
              <Building2 size={14} />
            ) : (
              <Store size={14} />
            )}
            {portal === "admin"
              ? "Administrador"
              : portal === "operator"
                ? "Operadora"
                : "Agencia"}
          </span>
        </div>
        <div className="auth-form">
          <div className="auth-icon">
            <LockKeyhole />
          </div>
          <h2>
            {setup
              ? "Crea la cuenta\ndel proveedor."
              : invite
                ? "Hagamos equipo."
                : text.title}
          </h2>
          <p>
            {setup
              ? "Será la primera cuenta administradora: gestionará el catálogo y las operadoras desde la consola."
              : invite
                ? "Crea tu contraseña para acceder al espacio que te han asignado."
                : text.text}
          </p>
          <form onSubmit={submit}>
            <Fields
              fields={[
                ...(setup || invite
                  ? [
                      {
                        name: "name",
                        label: "Tu nombre",
                        placeholder: "Nombre y apellido",
                      },
                    ]
                  : []),
                ...(!invite
                  ? [
                      {
                        name: "email",
                        label: "Correo de trabajo",
                        type: "email",
                        placeholder: "tu@empresa.com",
                      },
                    ]
                  : []),
                {
                  name: "password",
                  label: setup || invite ? "Crea una contraseña" : "Contraseña",
                  type: "password",
                  placeholder: "Mínimo 12 caracteres",
                },
              ]}
            />
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <Button
              className="button primary full-width"
              disabled={busy}
              type="submit"
            >
              {busy
                ? "Un momento…"
                : setup
                  ? "Crear cuenta del proveedor"
                  : invite
                    ? "Aceptar invitación"
                    : text.submit}
            </Button>
          </form>
          {!setup && !invite && (
            <div className="auth-switch">
              {portal === "operator" && (
                <>
                  <span>
                    ¿Aún no tienes cuenta?{" "}
                    <a href={spaceLink("public", marketPaths.register)}>
                      Registra tu operadora
                    </a>
                  </span>
                  <a
                    href={spaceLink("agency", consolePaths.login)}
                    className="auth-switch-minor"
                  >
                    ¿Trabajas en una agencia? Portal de agencias
                  </a>
                </>
              )}
              {portal === "agency" && (
                <>
                  <span>
                    Tu operadora te invita a este portal. ¿Eres la operadora?{" "}
                    <a href={spaceLink("operator", consolePaths.login)}>
                      Consola de operadoras
                    </a>
                  </span>
                  <a
                    href={spaceLink("admin", consolePaths.login)}
                    className="auth-switch-minor"
                  >
                    ¿Eres del equipo del proveedor? Consola administrador
                  </a>
                </>
              )}
              {portal === "admin" && (
                <>
                  {auth.setupRequired && (
                    <a href={consolePaths.setup}>
                      Primera vez: crea la cuenta del proveedor
                    </a>
                  )}
                  <a href={spaceLink("operator", consolePaths.login)}>
                    ¿Eres una operadora? Entra a tu consola
                  </a>
                </>
              )}
            </div>
          )}
          <div className="auth-trust">
            <ShieldCheck size={16} />
            <span>
              {portal === "admin"
                ? "Las cuentas de operadoras y agencias no pueden entrar en esta consola."
                : portal === "operator"
                  ? "Tu sesión solo sirve en la consola de operadoras."
                  : "Sesiones protegidas y permisos por agencia."}
            </span>
          </div>
        </div>
        <footer className="auth-footer">
          © {new Date().getFullYear()} Market Lotto{" "}
          <span>Tu operación, conectada.</span>
        </footer>
      </section>
    </main>
  );
}
