import type { Space } from "./types";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Each app talks to its own space's API; set once by the app's entry point. */
let currentSpace: Space = "public";
export function configureApi(space: Space) {
  currentSpace = space;
}
export const apiPath = (route: string, space: Space = currentSpace) =>
  `/api/${space}/v1${route}`;

export async function api<T>(
  route: string,
  method = "GET",
  body?: unknown,
  space: Space = currentSpace,
): Promise<T> {
  const response = await fetch(apiPath(route, space), {
    method,
    credentials: "same-origin",
    headers:
      method === "GET"
        ? {}
        : { "Content-Type": "application/json", "X-App-Request": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok)
    throw new ApiError(
      result.error || "No se pudo completar la solicitud.",
      response.status,
    );
  return result;
}
