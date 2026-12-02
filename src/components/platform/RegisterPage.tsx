import { useId, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Spade,
  LogOut,
  ShieldCheck,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { api } from "@/api";
import type { User } from "@/types";
import { label } from "@/format";
import { consolePaths, marketPaths } from "@/routes";
import { spaceLink } from "@/spaces";

const slugify = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

function Input({
  label: text,
  hint,
  children,
}: {
  label: string;
  hint?: ReactNode;
  children: (props: { id: string; describedBy?: string }) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="reg-field">
      <label htmlFor={id}>{text}</label>
      {children({ id, describedBy: hint ? `${id}-hint` : undefined })}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

export function RegisterPage({
  currentUser,
  onRegistered,
  onSwitchAccount,
}: {
  currentUser: User | null;
  onRegistered: () => Promise<void>;
  onSwitchAccount: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [company, setCompany] = useState(""),
    [slug, setSlug] = useState(""),
    [slugEdited, setSlugEdited] = useState(false),
    [pass, setPass] = useState(""),
    [confirm, setConfirm] = useState("");
  const effectiveSlug = slugEdited ? slug : slugify(company);
  const mismatch = confirm.length > 0 && confirm !== pass;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (mismatch) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      // The operator account lives in the operator space, not in the marketplace.
      await api(
        "/auth/register-operator",
        "POST",
        Object.fromEntries(new FormData(e.currentTarget)),
        "operator",
      );
      await onRegistered();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="register-page house">
      <header className="register-topbar">
        <a className="brand" href={marketPaths.home}>
          <span className="brand-mark">
            <Spade fill="currentColor" aria-hidden="true" />
          </span>
          <span>
            market<span className="brand-light">lotto</span>
            <small>REGISTRO DE OPERADORAS</small>
          </span>
        </a>
        <span className="register-topbar-links">
          <a href={marketPaths.home} className="register-back">
            <ArrowLeft size={15} /> Volver al marketplace
          </a>
          <span>
            ¿Ya tienes cuenta?{" "}
            <a href={spaceLink("operator", consolePaths.login)}>
              Inicia sesión
            </a>
          </span>
        </span>
      </header>
      <p className="house-demo-strip">
        <TriangleAlert size={15} aria-hidden="true" />
        Plataforma de demostración · Sin dinero real
      </p>

      <div className="register-grid">
        <aside className="register-aside">
          <h1>
            Abre tu operadora en <em>Market Lotto.</em>
          </h1>
          <p>
            Tu cuenta administra tu operadora y sus agencias. El equipo del
            proveedor trabaja desde una consola separada y nunca usa tu sesión.
          </p>
          <figure className="register-art">
            <img
              src="/brand/casino-tragamonedas.png"
              alt=""
              width={1447}
              height={1087}
            />
            <figcaption>
              <Spade size={15} aria-hidden="true" /> 43 juegos originales · VLT
              Originals
            </figcaption>
          </figure>
          <ol className="register-steps">
            <li className="current">
              <span>1</span>
              <div>
                <strong>Crea tu cuenta</strong>
                <small>Tu acceso personal con contraseña propia.</small>
              </div>
            </li>
            <li className="current">
              <span>2</span>
              <div>
                <strong>Configura tu operadora</strong>
                <small>Nombre, país e identificador del espacio.</small>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <strong>Abre tus agencias</strong>
                <small>
                  El proveedor habilita los juegos tras revisar contrato y
                  documentación; después los repartes entre tus agencias.
                </small>
              </div>
            </li>
          </ol>
        </aside>

        <main className="register-main">
          {currentUser ? (
            <section className="register-card register-session">
              <span className="register-session-icon">
                <UserRound size={26} />
              </span>
              <h2>Ya tienes una sesión abierta</h2>
              <p>
                Estás conectado como <strong>{currentUser.name}</strong> ·{" "}
                {label(currentUser.role)}. Para registrar otra operadora, cierra
                esta sesión primero.
              </p>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="register-session-actions">
                <a
                  className="button secondary"
                  href={spaceLink(
                    currentUser.level || "operator",
                    consolePaths.app(),
                  )}
                >
                  Ir a mi panel
                </a>
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError("");
                    try {
                      await onSwitchAccount();
                    } catch (err) {
                      setError((err as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <LogOut size={16} />
                  {busy ? "Cerrando sesión…" : "Cerrar sesión y continuar"}
                </button>
              </div>
            </section>
          ) : (
            <form
              className="register-card"
              onSubmit={submit}
              noValidate={false}
            >
              <div className="register-card-head">
                <h2>Crea tu cuenta y tu espacio</h2>
                <p>Te llevará menos de un minuto.</p>
              </div>

              <fieldset className="register-section">
                <legend>
                  <span className="register-section-icon">
                    <UserRound size={17} />
                  </span>
                  Tu cuenta
                </legend>
                <div className="register-fields">
                  <Input label="Tu nombre">
                    {({ id }) => (
                      <input
                        id={id}
                        name="owner_name"
                        autoComplete="name"
                        placeholder="Nombre y apellido"
                        required
                        maxLength={500}
                      />
                    )}
                  </Input>
                  <Input label="Correo de tu cuenta">
                    {({ id }) => (
                      <input
                        id={id}
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="tu@empresa.com"
                        required
                        maxLength={254}
                      />
                    )}
                  </Input>
                  <Input
                    label="Crea una contraseña"
                    hint="Mínimo 12 caracteres."
                  >
                    {({ id, describedBy }) => (
                      <input
                        id={id}
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        aria-describedby={describedBy}
                        required
                        minLength={12}
                        maxLength={128}
                        value={pass}
                        onChange={(e) => setPass(e.target.value)}
                      />
                    )}
                  </Input>
                  <Input
                    label="Repite la contraseña"
                    hint={
                      mismatch ? (
                        <span className="reg-hint-error">
                          Las contraseñas no coinciden.
                        </span>
                      ) : confirm && confirm === pass ? (
                        <span className="reg-hint-ok">
                          <Check size={13} /> Coinciden.
                        </span>
                      ) : undefined
                    }
                  >
                    {({ id, describedBy }) => (
                      <input
                        id={id}
                        name="password_confirm"
                        type="password"
                        autoComplete="new-password"
                        aria-describedby={describedBy}
                        aria-invalid={mismatch || undefined}
                        required
                        minLength={12}
                        maxLength={128}
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                      />
                    )}
                  </Input>
                </div>
              </fieldset>

              <fieldset className="register-section">
                <legend>
                  <span className="register-section-icon">
                    <Building2 size={17} />
                  </span>
                  Tu operadora
                </legend>
                <div className="register-fields">
                  <Input label="Nombre de la empresa">
                    {({ id }) => (
                      <input
                        id={id}
                        name="name"
                        autoComplete="organization"
                        placeholder="Ej. Horizonte Gaming"
                        required
                        maxLength={500}
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                      />
                    )}
                  </Input>
                  <Input label="País / jurisdicción">
                    {({ id }) => (
                      <input
                        id={id}
                        name="jurisdiction"
                        autoComplete="country-name"
                        placeholder="Ej. Colombia"
                        required
                        maxLength={500}
                      />
                    )}
                  </Input>
                  <div className="reg-span">
                    <Input
                      label="Identificador del espacio"
                      hint="Minúsculas, números y guiones. Se genera a partir del nombre."
                    >
                      {({ id, describedBy }) => (
                        <div className="reg-slug">
                          <span aria-hidden="true">marketlotto /</span>
                          <input
                            id={id}
                            name="slug"
                            placeholder="mi-operadora"
                            aria-describedby={describedBy}
                            required
                            pattern="[a-z0-9]+(-[a-z0-9]+)*"
                            maxLength={60}
                            value={effectiveSlug}
                            onChange={(e) => {
                              setSlugEdited(true);
                              setSlug(e.target.value.toLowerCase());
                            }}
                          />
                        </div>
                      )}
                    </Input>
                  </div>
                </div>
              </fieldset>

              <p className="register-note">
                <ShieldCheck size={16} />
                Al registrarte entrarás a la consola de tu operadora. El acceso
                a juegos se habilita por separado mediante los acuerdos
                correspondientes.
              </p>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <button
                className="button primary register-submit"
                disabled={busy}
              >
                {busy ? "Creando tu espacio…" : "Crear cuenta y espacio"}
                {!busy && <ArrowRight size={16} />}
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
