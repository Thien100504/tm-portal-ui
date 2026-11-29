// crypto.randomUUID only exists in secure contexts (HTTPS, localhost): on a
// plain-HTTP deployment such as the VM it is undefined and every call throws.
// crypto.getRandomValues works everywhere, so ids are made from it.
export function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
}

// One id per browser tab, sent as X-Client-Id so WebSocket events can tell
// this tab apart from the same user's other tabs.
export const CLIENT_ID = randomId();
