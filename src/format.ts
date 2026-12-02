export const labels: Record<string, string> = {
  requested: "Solicitada",
  review: "En revisión",
  approved: "Aprobado",
  reserved: "Reservado",
  configured: "Configurado",
  active: "Activo",
  suspended: "Suspendido",
  closed: "Cerrado",
  published: "Publicado",
  draft: "Borrador",
  rejected: "Rechazado",
  archived: "Archivado",
  revoked: "Revocado",
  open: "Abierto",
  progress: "En curso",
  resolved: "Resuelto",
  invited: "Invitado",
  pending: "Pendiente",
  paid: "Pagada",
  low: "Baja",
  normal: "Normal",
  high: "Alta",
  urgent: "Urgente",
  platform_admin: "Administrador del proveedor",
  reviewer: "Revisor de cumplimiento",
  auditor: "Auditor global",
  operator_admin: "Administrador de operadora",
  operator_viewer: "Solo lectura (operadora)",
  operator_support: "Soporte de operadora",
  agency_admin: "Responsable de agencia",
  agency_staff: "Equipo de agencia",
};
export const label = (value: string) => labels[value] || value;
export const formatDate = (date: string) =>
  new Intl.DateTimeFormat("es", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(date.length === 10 ? date + "T12:00:00" : date));
export const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
