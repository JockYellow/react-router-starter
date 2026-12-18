import { readFile } from "node:fs/promises";
import { getRaceSearch, parseSnapshot, raceSearch } from "../../app/features/tracking/tracking.ts";

const base = "https://react-router-starter.jockhuang77.workers.dev";
const route = base + "/api/tracking/publish";
const paths = process.argv.slice(2);
if (paths.length === 0) throw new Error("Choose at least one snapshot file");
const requestUrl = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
requestUrl.searchParams.set("audience", "tracking-publish");
async function freshToken(){
const id = await fetch(requestUrl, {
  headers:{ Authorization:"Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN },
  redirect:"error", signal:AbortSignal.timeout(10000),
});
if (!id.ok) throw new Error("GitHub identity unavailable: " + id.status);
const {value: token} = await id.json();
if (typeof token !== "string" || !token) throw new Error("Missing GitHub identity");
return token;
}
const noAuth = await fetch(route, {
  method:"POST", headers:{"Content-Type":"application/json"}, body:"{}", redirect:"error",
  signal:AbortSignal.timeout(15000),
});
if (noAuth.status !== 401) throw new Error("Expected 401 without authorization, received " + noAuth.status);

for (const path of paths) {
  const body = await readFile(path, "utf8");
  const snapshot = parseSnapshot(JSON.parse(body));
  if (!snapshot || path !== "tracking-data/" + snapshot.category + ".json" || Buffer.byteLength(body) > 65536) {
    throw new Error("Invalid public snapshot: " + path);
  }
  if (snapshot.items.some(row=>row.groups)) {
    let ready = false;
    for (let tryNo = 0; tryNo < 42; tryNo++) {
      const page = await fetch(base + "/tracking/" + snapshot.category, {
        redirect:"error", signal:AbortSignal.timeout(10000), headers:{"Cache-Control":"no-cache"},
      }).catch(() => null);
      if (page?.ok && /data-tracking-search="v(?:[2-9]|[1-9][0-9]+)"/.test(await page.text())) {
        ready = true; break;
      }
      await new Promise(resolve => setTimeout(resolve,10000));
    }
    if (!ready) throw new Error("Production tracking search deployment is not live; previous D1 snapshot unchanged");
  }
  const token = await freshToken();
  for (let i=0; i<2; i++) {
    const response = await fetch(route, {
      method:"POST", headers:{"Content-Type":"application/json", Authorization:"Bearer "+token},
      body, redirect:"error", signal:AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error("Website rejected " + snapshot.category + " with HTTP " + response.status);
    const saved = await response.json();
    if (saved.category !== snapshot.category || saved.updatedAt !== snapshot.updatedAt ||
        saved.items !== snapshot.items.length || (i === 1 && saved.changed !== false)) throw new Error("Write/retry did not match");
  }
  const page = await fetch(base + "/tracking/" + snapshot.category, {redirect:"error", signal:AbortSignal.timeout(20000)});
  if (!page.ok) throw new Error("Public page unavailable");
  const html = await page.text();
  if (!html.includes(snapshot.updatedAt) || snapshot.items.some(row => !html.includes('id="tracking-item-' + row.id + '"'))) {
    throw new Error("Public page readback did not match D1 snapshot");
  }
  if (snapshot.category === "running" && snapshot.items.some(item => item.groups)) {
    const cases = [
      "maxFee=1000&startTo=07%3A00&distance=half&sort=price",
      "sort=date",
      "sort=startDesc",
      "q=宜蘭",
    ];
    for (const query of cases) {
      const actual = await fetch(base + "/tracking/running?" + query, {redirect:"error", signal:AbortSignal.timeout(20000)});
      const rendered = await actual.text();
      const ids = [...rendered.matchAll(/id="tracking-item-([a-z0-9-]+)"/g)].map(x => x[1]);
      const expected = raceSearch(snapshot.items,getRaceSearch(new URLSearchParams(query)),Date.now()).map(x=>x.item.id);
      if (!actual.ok || JSON.stringify(ids) !== JSON.stringify(expected)) throw new Error("Filter/sort readback differed: "+query);
    }
    console.log("Live fee, start, date sort and keyword verified");
  }
  console.log("Published and verified " + snapshot.items.length + " public items for " + snapshot.category);
}
