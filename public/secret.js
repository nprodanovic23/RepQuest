// Passwords and private chats. Everything here happens on the phone: the server never sees a password, a private key or a message.
const enc = new TextEncoder(), EC = { name: "ECDH", namedCurve: "P-256" }, { subtle } = crypto;
const b64 = (buf) => { let s = ""; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

// Two keys from one password: "key" proves who you are, "lock" locks the chat key and never leaves the phone. Neither gives away the other.
// Slow on purpose, so a stolen database can't be used to guess passwords quickly.
export async function passKeys(login, password) {
  const base = await subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const make = (use) => subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: enc.encode(`${use}:${login.trim().toLowerCase()}`) }, base, 256);
  const [key, lock] = await Promise.all([make("repquest"), make("repquest-chat")]);
  return { key: b64(key), lock };
}
const aes = (raw, use) => subtle.importKey("raw", raw, "AES-GCM", false, [use]);
async function lockUp(raw, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return `${b64(iv)}.${b64(await subtle.encrypt({ name: "AES-GCM", iv }, await aes(raw, "encrypt"), data))}`;
}
// A chat key is kept on the phone as { pub, own }, and on the server only as pub and the locked vault.
export async function newChatKey(lock) {
  const pair = await subtle.generateKey(EC, true, ["deriveBits"]);
  const mine = { pub: b64(await subtle.exportKey("raw", pair.publicKey)), own: b64(await subtle.exportKey("pkcs8", pair.privateKey)) };
  return { mine, vault: await lockAgain(mine, lock) };
}
export const lockAgain = (mine, lock) => lockUp(lock, unb64(mine.own));
export async function openVault(pub, vault, lock) {
  const [iv, data] = vault.split(".").map(unb64);
  return { pub, own: b64(await subtle.decrypt({ name: "AES-GCM", iv }, await aes(lock, "decrypt"), data)) };
}

// Both phones work out the same secret from their own private key and the other's public key.
const pairs = new Map();
function between(mine, theirs) {
  const id = `${mine.pub}:${theirs}`;
  if (!pairs.has(id)) pairs.set(id, (async () => {
    const own = await subtle.importKey("pkcs8", unb64(mine.own), EC, false, ["deriveBits"]);
    const shared = await subtle.deriveBits({ name: "ECDH", public: await subtle.importKey("raw", unb64(theirs), EC, false, []) }, own, 256);
    const key = await subtle.importKey("raw", shared, "HKDF", false, ["deriveKey"]);
    return subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode([mine.pub, theirs].sort().join()), info: enc.encode("repquest chat 1") }, key, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  })().catch((e) => { pairs.delete(id); throw e; }));
  return pairs.get(id);
}
// The sender is part of the seal, so nobody can send your own words back to you as theirs.
export async function seal(mine, theirs, words) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return `1.${b64(iv)}.${b64(await subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(mine.pub) }, await between(mine, theirs), enc.encode(words)))}`;
}
export async function unseal(mine, theirs, fromMe, text) {
  const [, iv, data] = text.split(".");
  return new TextDecoder().decode(await subtle.decrypt({ name: "AES-GCM", iv: unb64(iv), additionalData: enc.encode(fromMe ? mine.pub : theirs) }, await between(mine, theirs), unb64(data)));
}
// The same number on both phones, as long as nobody swapped a key in between.
export async function safetyNumber(a, b) {
  const h = new Uint8Array(await subtle.digest("SHA-256", enc.encode([a, b].sort().join())));
  return Array.from({ length: 6 }, (_, i) => String(((h[i * 3] << 16) | (h[i * 3 + 1] << 8) | h[i * 3 + 2]) % 100000).padStart(5, "0")).join(" ");
}
