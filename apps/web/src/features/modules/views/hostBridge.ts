/**
 * Host Bridge for module apps (D-0031 phase 2, spec/11 §4.2). A module's `kind: "app"` page runs in an
 * iframe with `sandbox="allow-scripts"` (no same origin, no cookies, no storage) and a CSP that blocks
 * every network request. Its only way out is `postMessage` to this page, which answers with the same
 * checks as the REST API: data the module was granted, the module's own actions, its own modals.
 *
 * Wire format (both ways): `{ pactui: 1, id?, method?, args?, result?, error?, event?, data? }`.
 */

export const BRIDGE_VERSION = 1;
/** An app that has not said hello by then gets an error card. */
export const READY_TIMEOUT_MS = 5000;

export const BRIDGE_METHODS = [
  "data.read",
  "records.list",
  "actions.invoke",
  "ui.openModal",
  "ui.close",
  "ui.toast",
  "ui.setBadge",
  "theme.get",
  "context.get",
] as const;
export type BridgeMethod = (typeof BRIDGE_METHODS)[number];

export type BridgeRequest = { pactui: 1; id: number; method: BridgeMethod; args: unknown[] };
export type BridgeMessage = BridgeRequest | { pactui: 1; event: "ready" };

export function parseBridgeMessage(data: unknown): BridgeMessage | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (d.pactui !== BRIDGE_VERSION) return null;
  if (d.event === "ready") return { pactui: 1, event: "ready" };
  if (typeof d.id !== "number" || typeof d.method !== "string") return null;
  if (!(BRIDGE_METHODS as readonly string[]).includes(d.method)) return null;
  return { pactui: 1, id: d.id, method: d.method as BridgeMethod, args: Array.isArray(d.args) ? d.args : [] };
}

/** CSS custom properties the app gets as `host.theme.tokens`. */
export const THEME_TOKENS = [
  "--pactui-color-bg",
  "--pactui-color-surface",
  "--pactui-color-surface2",
  "--pactui-color-ink",
  "--pactui-color-ink2",
  "--pactui-color-line",
  "--pactui-color-accent",
  "--pactui-color-accent-ink",
  "--pactui-color-ok",
  "--pactui-color-warn",
  "--pactui-color-danger",
  "--pactui-color-info",
  "--pactui-font-ui",
  "--pactui-font-mono",
  "--pactui-radius-sm",
  "--pactui-radius-md",
  "--pactui-radius-lg",
] as const;

export function readTheme(el: Element = document.documentElement): { mode: "light" | "dark"; tokens: Record<string, string> } {
  const cs = getComputedStyle(el);
  const tokens: Record<string, string> = {};
  for (const t of THEME_TOKENS) tokens[t] = cs.getPropertyValue(t).trim();
  const scheme = (el as HTMLElement).style?.colorScheme || cs.colorScheme;
  const mode = scheme === "dark" ? "dark" : "light";
  return { mode, tokens };
}

/** Blocks fetch, XHR, WebSocket, images from the network, frames, forms and navigation inside the app. */
export const APP_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; form-action 'none'";

/**
 * The client half, injected before the app's own HTML. Defines `window.pactui`:
 * `pactui.call(method, ...args)`, `pactui.data.read`, `pactui.records.list`, `pactui.actions.invoke`,
 * `pactui.ui.openModal/close/toast/setBadge`, `pactui.theme` (`tokens`, `mode`, `onChange`),
 * `pactui.context`, and `pactui.ready` (a promise that resolves with the context).
 */
export const CLIENT_SCRIPT = `(function(){
var seq=0,pending={},themeCbs=[],resolveReady;
var ready=new Promise(function(r){resolveReady=r});
function call(method){var args=Array.prototype.slice.call(arguments,1);var id=++seq;
return new Promise(function(res,rej){pending[id]={res:res,rej:rej};parent.postMessage({pactui:1,id:id,method:method,args:args},"*")})}
function applyTheme(t){api.theme.mode=t.mode;api.theme.tokens=t.tokens;var r=document.documentElement;
for(var k in t.tokens){r.style.setProperty(k,t.tokens[k])}r.setAttribute("data-theme",t.mode);
themeCbs.forEach(function(cb){try{cb(t)}catch(e){}})}
var api={call:call,ready:ready,context:null,
data:{read:function(source,query){return call("data.read",source,query||{})}},
records:{list:function(collection,query){return call("records.list",collection,query||{})}},
actions:{invoke:function(name,input){return call("actions.invoke",name,input||{})}},
ui:{openModal:function(id,params){return call("ui.openModal",id,params||{})},close:function(){return call("ui.close")},
toast:function(o){return call("ui.toast",typeof o==="string"?{title:o}:o)},setBadge:function(n){return call("ui.setBadge",n)}},
theme:{mode:"light",tokens:{},onChange:function(cb){themeCbs.push(cb);return function(){themeCbs=themeCbs.filter(function(x){return x!==cb})}}}};
window.addEventListener("message",function(e){if(e.source!==parent)return;var d=e.data;if(!d||d.pactui!==1)return;
if(d.event==="init"){api.context=d.data.context;applyTheme(d.data.theme);resolveReady(api.context);return}
if(d.event==="theme"){applyTheme(d.data);return}
var p=pending[d.id];if(!p)return;delete pending[d.id];
if(d.error){var err=new Error(d.error.message);err.code=d.error.code;err.details=d.error.details;p.rej(err)}else p.res(d.result)});
window.pactui=api;
parent.postMessage({pactui:1,event:"ready"},"*");
})();`;

/** The iframe document: CSP and the client first, then the app's own HTML. */
export function appDocument(html: string): string {
  return `<meta http-equiv="Content-Security-Policy" content="${APP_CSP}"><script>${CLIENT_SCRIPT}</script>\n${html}`;
}

export interface BridgeError {
  code: string;
  message: string;
  details?: unknown;
}

export function toBridgeError(err: unknown): BridgeError {
  const e = err as { code?: unknown; message?: unknown; details?: unknown };
  return { code: typeof e?.code === "string" ? e.code : "app_error", message: typeof e?.message === "string" ? e.message : String(err), ...(e?.details !== undefined ? { details: e.details } : {}) };
}
