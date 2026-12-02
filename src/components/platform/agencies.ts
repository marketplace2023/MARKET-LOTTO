/** House colours for agency marks; every one carries white text at AA. */
const palette = ["#15803d", "#b91c1c", "#1d4ed8", "#8a5a00"];

export const agencyColor = (slug: string) =>
  palette[
    [...slug].reduce((sum, c) => sum + c.charCodeAt(0), 0) % palette.length
  ];

export const statusLabels: Record<string, string> = {
  requested: "Espacio registrado",
  review: "En evaluación",
  approved: "Aprobada",
  reserved: "Espacio reservado",
  configured: "En configuración",
  active: "Activa",
  suspended: "Suspendida",
  closed: "Cerrada",
};
