import type { ActionFunctionArgs } from "react-router";
import { requireBlogDb } from "../../lib/d1.server";
import { authenticated } from "../../features/tracking/github.server";
import { limitedJson, saveSnapshot } from "../../features/tracking/storage.server";
import { parseSnapshot } from "../../features/tracking/tracking";

const reply = (status: number, data: object) => Response.json(data, {status, headers: {"Cache-Control": "no-store"}});
export const loader = () => reply(405, {error: "method_not_allowed"});
export async function action({request, context}: ActionFunctionArgs) {
  if (request.method !== "POST") return reply(405, {error: "method_not_allowed"});
  if (new URL(request.url).hostname !== "react-router-starter.jockhuang77.workers.dev") {
    return reply(404, {error: "not_found"});
  }
  if (!(await authenticated(request.headers.get("Authorization")).catch(() => false))) {
    return reply(401, {error: "unauthorized"});
  }
  if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") {
    return reply(415, {error: "expected_json"});
  }
  let payload: unknown;
  try { payload = await limitedJson(request); }
  catch (error) { return reply(error instanceof Response ? error.status : 400, {error: "invalid_body"}); }
  const snapshot = parseSnapshot(payload);
  if (!snapshot || Date.parse(snapshot.updatedAt) > Date.now() + 5*60*1000) return reply(422, {error:"invalid_snapshot"});
  try {
    const result = await saveSnapshot(requireBlogDb(context), snapshot);
    if (!result.matches) return reply(409, {error:"older_or_conflicting_snapshot"});
    return reply(200, {category:snapshot.category, updatedAt:snapshot.updatedAt, items:snapshot.items.length, changed:result.changed});
  } catch {
    return reply(503, {error:"storage_unavailable"});
  }
}
