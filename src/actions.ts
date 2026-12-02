import { formatDate, label } from "./format";
import type { Contract, Workspace } from "./types";
import { type Field } from "./components/platform/ui";
export interface FormSpec {
  title: string;
  subtitle?: string;
  fields: Field[];
  route: string;
  method?: string;
  submit?: string;
  fixed?: Record<string, string | null>;
}

export function contractIncludesToday(contract: Contract) {
  const today = new Date().toISOString().slice(0, 10);
  return contract.starts_at <= today && today <= contract.ends_at;
}

export function assignableContracts(data: Workspace) {
  return data.contracts.filter(
    (contract) =>
      contract.status === "approved" && contractIncludesToday(contract),
  );
}

export function formFor(
  data: Workspace,
  name: string,
  id?: string,
): FormSpec | undefined {
  const agencyOptions = data.operators.map((a) => ({
    value: a.id,
    label: a.name,
  }));
  const contractOptions = data.contracts.map((c) => ({
    value: c.id,
    label: `${c.reference} · ${data.operators.find((a) => a.id === c.tenant_id)?.name || ""}`,
  }));
  const scope = data.tenant || "",
    agencyField: Field = {
      name: "tenant_id",
      label: "Operadora",
      options: agencyOptions,
      value: scope,
    };
  const dates: Field[] = [
    {
      name: "starts_at",
      label: "Inicio de vigencia",
      type: "date",
      value: new Date().toISOString().slice(0, 10),
    },
    { name: "ends_at", label: "Fin de vigencia", type: "date" },
  ];
  if (name === "new-operator")
    return {
      title: "Una nueva operadora",
      subtitle:
        "Registra la operadora para iniciar su evaluación. Aún no tendrá acceso a juegos.",
      route: "/operators",
      submit: "Registrar operadora",
      fields: [
        {
          name: "name",
          label: "Nombre de la empresa",
          placeholder: "Ej. Horizonte Gaming",
        },
        {
          name: "slug",
          label: "Identificador del espacio",
          placeholder: "horizonte-gaming",
          hint: "Único. Minúsculas, números y guiones.",
        },
        {
          name: "legal_id",
          label: "Identificación legal",
          placeholder: "Número de registro empresarial",
        },
        {
          name: "jurisdiction",
          label: "País / jurisdicción",
          placeholder: "Ej. Colombia",
        },
        {
          name: "contact",
          label: "Responsable",
          placeholder: "Nombre y apellido",
        },
        {
          name: "email",
          label: "Correo de contacto",
          type: "email",
          placeholder: "contacto@operadora.com",
        },
      ],
    };
  if (name === "operator-status") {
    const a = data.operators.find((a) => a.id === id)!;
    const transitions: Record<string, string[]> = {
      requested: ["review"],
      review: ["approved", "closed"],
      approved: ["reserved"],
      reserved: ["configured"],
      configured: ["active"],
      active: ["suspended", "closed"],
      suspended: ["active", "closed"],
    };
    const options = data.user.permissions.includes("operator.write")
      ? transitions[a.status] || []
      : ["suspended"];
    return {
      title: `Gestionar ${a.name}`,
      subtitle: `Estado actual: ${label(a.status)}. La activación se valida en el servidor.`,
      route: `/operators/${id}/status`,
      method: "PATCH",
      submit: "Actualizar estado",
      fields: [
        {
          name: "status",
          label: "Siguiente estado",
          options: options.map((s) => ({ value: s, label: label(s) })),
        },
        {
          name: "reason",
          label: "Motivo o referencia de revisión",
          type: "textarea",
          placeholder: "Documenta el motivo de este cambio.",
        },
      ],
    };
  }
  if (name === "new-contract")
    return {
      title: "Nuevo contrato B2B",
      subtitle:
        "Se guardará como borrador hasta que registres su aprobación desde Contratos.",
      route: "/contracts",
      fields: [
        agencyField,
        {
          name: "reference",
          label: "Referencia contractual",
          placeholder: "CT-2026-001",
        },
        ...dates,
        {
          name: "notes",
          label: "Alcance y condiciones",
          type: "textarea",
          required: false,
        },
      ],
    };
  if (name === "approve-and-activate") {
    const contract = data.contracts.find((item) => item.id === id);
    const operator = data.operators.find(
      (item) => item.id === contract?.tenant_id,
    );
    if (!contract || !operator || !contractIncludesToday(contract)) return;
    const today = new Date().toISOString().slice(0, 10);
    const hasEvidence = data.evidence.some(
      (item) =>
        item.tenant_id === operator.id &&
        item.status === "approved" &&
        item.expires_at >= today,
    );
    const draft = contract.status === "draft";
    return {
      title: draft ? "Aprobar y activar" : "Activar operadora",
      subtitle: draft
        ? `Aprueba el contrato ${contract.reference} y activa a ${operator.name} para que pueda recibir juegos.`
        : `Activa a ${operator.name} con el contrato ${contract.reference}.`,
      route: `/operators/${operator.id}/activate`,
      submit: draft ? "Aprobar y activar" : "Activar operadora",
      fixed: { contract_id: contract.id },
      fields: [
        ...(!hasEvidence
          ? [
              {
                name: "evidence_reference",
                label: "Referencia de cumplimiento",
                hint: "Indica la referencia del documento que revisaste.",
              },
              {
                name: "evidence_expires_at",
                label: "Vencimiento de la evidencia",
                type: "date",
                min: today,
              },
            ]
          : []),
        {
          name: "reason",
          label: draft
            ? "Motivo de aprobación y activación"
            : "Motivo de activación",
          type: "textarea",
        },
      ],
    };
  }
  if (name === "review-contract")
    return {
      title: "Revisión contractual",
      subtitle: "Confirma la evidencia revisada y registra la decisión.",
      route: `/contracts/${id}/review`,
      fields: [
        {
          name: "status",
          label: "Decisión",
          options: [
            { value: "approved", label: "Aprobar contrato" },
            { value: "rejected", label: "Rechazar contrato" },
          ],
        },
        {
          name: "reason",
          label: "Referencia y resultado de revisión",
          type: "textarea",
        },
      ],
    };
  if (name === "new-entitlement")
    return {
      title: "Conceder acceso al catálogo",
      subtitle: "El contrato determina qué operadora recibe el juego.",
      route: "/entitlements",
      fields: [
        {
          name: "contract_id",
          label: "Operadora y contrato vigente",
          options: assignableContracts(data).map((c) => ({
            value: c.id,
            label: `${data.operators.find((a) => a.id === c.tenant_id)?.name || c.reference} · ${c.reference} · hasta ${formatDate(c.ends_at)}`,
          })),
        },
        {
          name: "game_id",
          label: "Juego publicado",
          options: data.games
            .filter((g) => g.status === "published")
            .map((g) => ({ value: g.id, label: g.title })),
        },
        {
          name: "valid_from",
          label: "Acceso desde",
          type: "date",
          value: new Date().toISOString().slice(0, 10),
        },
        {
          name: "valid_to",
          label: "Acceso hasta",
          type: "date",
          required: false,
          hint: "Si lo dejas vacío, el acceso vence con el contrato.",
        },
      ],
    };
  if (name === "revoke-entitlement")
    return {
      title: "Revocar derecho de acceso",
      subtitle:
        "Se bloquearán las nuevas pruebas y las sesiones demo de este contenido. El historial se conserva.",
      route: `/entitlements/${id}/revoke`,
      fields: [
        { name: "reason", label: "Motivo de revocación", type: "textarea" },
      ],
      submit: "Revocar acceso",
    };
  if (name === "invite") {
    const operatorRoles = [
      "operator_admin",
      "operator_viewer",
      "operator_support",
    ];
    const roleOptions =
      data.space === "agency"
        ? ["agency_admin", "agency_staff"]
        : data.space === "operator" || scope
          ? operatorRoles
          : ["platform_admin", "reviewer", "auditor", ...operatorRoles];
    return {
      title: "Invita a tu próximo colaborador",
      subtitle:
        "Comparte el enlace generado. No se enviarán correos automáticamente.",
      route: "/members/invite",
      submit: "Crear invitación",
      fields: [
        { name: "name", label: "Nombre del miembro" },
        { name: "email", label: "Correo de trabajo", type: "email" },
        ...(data.space === "admin"
          ? [
              {
                ...agencyField,
                required: false,
                hint: scope
                  ? undefined
                  : "Déjalo vacío para un rol del proveedor.",
              },
            ]
          : []),
        {
          name: "role",
          label: "Rol asignado",
          options: roleOptions.map((r) => ({ value: r, label: label(r) })),
        },
      ],
    };
  }
  if (name === "suspend-member")
    return {
      title: "Suspender miembro",
      subtitle: "Se revocarán sus sesiones y se conservará su historial.",
      route: `/members/${id}/suspend`,
      fields: [],
      submit: "Confirmar suspensión",
    };
  if (name === "new-evidence")
    return {
      title: "Registrar evidencia de cumplimiento",
      subtitle:
        "Registra una referencia a un documento que hayas revisado; no se cargan archivos en este incremento.",
      route: "/evidence",
      fields: [
        { ...agencyField, required: false },
        { name: "title", label: "Nombre de la evidencia" },
        {
          name: "reference",
          label: "Referencia documental",
          placeholder: "Identificador o URL del expediente",
        },
        { name: "jurisdiction", label: "Jurisdicción" },
        { name: "expires_at", label: "Vencimiento", type: "date" },
        {
          name: "status",
          label: "Resultado de revisión",
          options: ["review", "approved", "rejected"].map((s) => ({
            value: s,
            label: label(s),
          })),
        },
      ],
    };
  if (name === "new-invoice")
    return {
      title: "Nueva factura de servicios",
      subtitle:
        "Registro documental B2B. No procesa pagos ni fondos de jugadores.",
      route: "/invoices",
      fields: [
        agencyField,
        {
          name: "contract_id",
          label: "Contrato aprobado",
          options: contractOptions.filter(
            (c) =>
              data.contracts.find((x) => x.id === c.value)?.status ===
              "approved",
          ),
        },
        {
          name: "number",
          label: "Número de factura",
          placeholder: "FAC-2026-001",
        },
        { name: "total", label: "Importe total", type: "number", min: "0.01" },
        {
          name: "currency",
          label: "Moneda",
          options: [
            { value: "USD", label: "USD · Dólar" },
            { value: "EUR", label: "EUR · Euro" },
          ],
          value: "USD",
        },
        { name: "due_at", label: "Vencimiento", type: "date" },
      ],
    };
  if (name === "pay-invoice")
    return {
      title: "Registrar pago documental",
      subtitle:
        "Confirma que el servicio fue pagado fuera de esta plataforma. Esta acción quedará auditada.",
      route: `/invoices/${id}/paid`,
      fields: [],
      submit: "Marcar como pagada",
    };
  if (name === "new-ticket")
    return {
      title: "Estamos para ayudarte",
      subtitle:
        "Describe la situación para que tu equipo pueda darle seguimiento.",
      route: "/tickets",
      submit: "Crear ticket",
      fields: [
        ...(data.space === "admin" ? [agencyField] : []),
        {
          name: "subject",
          label: "Asunto",
          placeholder: "¿En qué podemos ayudarte?",
        },
        {
          name: "priority",
          label: "Prioridad",
          options: ["low", "normal", "high", "urgent"].map((s) => ({
            value: s,
            label: label(s),
          })),
          value: "normal",
        },
        { name: "message", label: "Descripción", type: "textarea" },
      ],
    };
  if (name === "reply-ticket") {
    const t = data.tickets.find((t) => t.id === id)!;
    return {
      title: t.subject,
      subtitle: "Añade una respuesta o actualiza el estado del ticket.",
      route: `/tickets/${id}`,
      method: "PATCH",
      fields: [
        {
          name: "status",
          label: "Estado",
          options: ["open", "progress", "resolved"].map((s) => ({
            value: s,
            label: label(s),
          })),
          value: t.status,
        },
        {
          name: "message",
          label: "Respuesta",
          type: "textarea",
          required: false,
        },
      ],
    };
  }
  if (name === "new-brand")
    return {
      title: "Una marca con identidad propia",
      route: "/brands",
      fixed: data.space === "admin" ? undefined : { tenant_id: data.tenant },
      fields: [
        ...(data.space === "admin" ? [agencyField] : []),
        { name: "name", label: "Nombre comercial" },
        {
          name: "color",
          label: "Color de marca",
          type: "color",
          value: "#2563eb",
        },
      ],
    };
  if (name === "settings")
    return {
      title: "A tu manera",
      route: "/settings",
      method: "PATCH",
      fixed: { tenant_id: data.tenant },
      fields: [
        {
          name: "company",
          label: "Nombre del espacio",
          value: data.settings.company || "Market Lotto",
        },
        {
          name: "locale",
          label: "Idioma de los registros",
          value: data.settings.locale || "es",
          options: [
            { value: "es", label: "Español" },
            { value: "en", label: "Inglés" },
          ],
        },
        {
          name: "timezone",
          label: "Zona horaria preferida",
          value: data.settings.timezone || "America/Caracas",
          options: [
            "America/Caracas",
            "America/Bogota",
            "America/Mexico_City",
            "America/Lima",
            "UTC",
          ].map((s) => ({ value: s, label: s })),
        },
      ],
    };
  if (name === "revoke-sessions")
    return {
      title: "Cerrar todas tus sesiones",
      subtitle:
        "También se cerrará esta sesión. Podrás volver a acceder con tu correo y contraseña.",
      route: "/auth/revoke-sessions",
      fields: [],
      submit: "Cerrar sesiones",
    };
  if (name === "new-version") {
    const g = data.games.find((g) => g.id === id)!;
    return {
      title: `Nueva versión · ${g.title}`,
      subtitle:
        g.ownership === "first_party"
          ? "Registra tu versión y publícala desde el historial. El checksum debe corresponder al motor importado."
          : "Registro de metadatos para revisión. La demo solo admite un checksum que corresponda al motor importado.",
      route: `/games/${id}/versions`,
      fields: [
        { name: "version", label: "Versión semántica", placeholder: "1.0.1" },
        { name: "checksum", label: "Checksum SHA-256", value: g.checksum },
      ],
    };
  }
  if (name === "publish-version")
    return {
      title: "Publicar versión propia",
      subtitle:
        "Sustituye la versión publicada de este juego en tu catálogo. Los permisos de cada agencia se conservan.",
      route: `/versions/${id}/publish`,
      fields: [],
      submit: "Publicar versión",
    };
  if (name === "review-version")
    return {
      title: "Revisión de contenido y derechos",
      subtitle:
        "Publicar confirma que verificaste la referencia documental y el alcance de distribución para este entorno.",
      route: `/versions/${id}/review`,
      fields: [
        {
          name: "status",
          label: "Decisión",
          options: [
            { value: "published", label: "Aprobar y publicar" },
            { value: "rejected", label: "Rechazar versión" },
          ],
        },
        {
          name: "reference",
          label: "Referencia verificable de derechos / motivo",
          type: "textarea",
        },
      ],
    };
}
