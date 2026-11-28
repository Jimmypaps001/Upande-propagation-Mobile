/**
 * An id for one action on the phone, sent with every write.
 *
 * The server does a write once per id and hands the first answer back to any
 * repeat, so a tap that is retried after a dropped signal -- or tapped twice --
 * cannot record the same count, delivery or dispatch twice. One id is made per
 * action and travels with that action's retries, never shared between two.
 */
export function newClientId(): string {
  const rand = () => Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}-${rand()}-${rand()}`;
}

/** The body of a write, carrying an id unless the caller already gave one. */
export function withClientId<T extends Record<string, unknown>>(data: T): T & { client_id: string } {
  return { ...data, client_id: (data.client_id as string) || newClientId() };
}
