import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { roleFromCookie } from "../../features/trip-guide/server";
import { duoOperations, loadDuo, updateDuo } from "../../features/trip-guide/duo.server";
import { requireBlogDb } from "../../lib/d1.server";
import { loadGuestSettings } from "../../features/trip-guide/guest-policy.server";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });

export async function loader({ request, context }: LoaderFunctionArgs) {
  const authenticatedRole = await roleFromCookie(request, context);
  if (!authenticatedRole) return reply({ error: "請重新開啟專屬連結。" }, 403);
  const role = authenticatedRole === "owner" && new URL(request.url).searchParams.get("preview") === "guest" ? "guest" : authenticatedRole;
  const db = requireBlogDb(context);
  return reply({ duo: await loadDuo(db, role, await loadGuestSettings(db)) });
}
export async function action({ request, context }: ActionFunctionArgs) {
  if (new URL(request.url).searchParams.get("preview") === "guest") return reply({ error: "預覽模式無法操作。" }, 403);
  if (request.method !== "POST" ||
    (request.headers.get("origin") !== new URL(request.url).origin && request.headers.get("sec-fetch-site") !== "same-origin"))
    return reply({ error: "來源驗證失敗。" }, 403);
  const role = await roleFromCookie(request, context);
  if (!role) return reply({ error: "請重新開啟專屬連結。" }, 403);
  if (Number(request.headers.get("content-length") || 0) > 24000) return reply({ error: "內容過長。" }, 413);
  let form: FormData;
  try { form = await request.formData(); } catch { return reply({ error: "資料格式不正確。" }, 400); }
  const op = String(form.get("op") ?? "");
  if (!(duoOperations as readonly string[]).includes(op)) return reply({ error: "不支援此操作。" }, 400);
  if (op === "duoReset" && role !== "owner") return reply({ error: "僅管理旅人可重置卡片進度。" }, 403);
  const db = requireBlogDb(context);
  const settings = await loadGuestSettings(db);
  const result = await updateDuo(db, op, form, role, settings);
  const duo = await loadDuo(db, role, settings);
  return result.error ? reply({ error: result.error, duo }, result.status) : reply({ duo });
}
