type AuthUser = { app_metadata?: Record<string, unknown> } | null;

export function isOrnovaStaff(user: AuthUser): boolean {
  return user?.app_metadata?.ornova_role === "staff";
}

type PricingAccessClient = {
  rpc(name: "is_ornova_pricing_owner"): PromiseLike<{ data: unknown; error: unknown }>;
};

export async function isOrnovaPricingOwner(client: PricingAccessClient, user: AuthUser) {
  if (!isOrnovaStaff(user)) return false;
  try {
    const { data, error } = await client.rpc("is_ornova_pricing_owner");
    return error === null && data === true;
  } catch {
    return false;
  }
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
