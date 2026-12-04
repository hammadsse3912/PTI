export function uid(prefix: string) {
  const cryptoApi = globalThis.crypto
  const id = cryptoApi?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `${prefix}_${id}`
}
