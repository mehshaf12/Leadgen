// The navbar and persistent dashboard widget are siblings. A mounted widget can
// handle the request in place, otherwise the link works as a normal deep link.
export const OPEN_CHAT = "leadgen:open-chat";
export const CHAT_URL = "/dashboard?chat=1";

export function consumeChatLink() {
  const url = new URL(window.location.href);
  if (url.searchParams.get("chat") !== "1") return false;
  url.searchParams.delete("chat");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  return true;
}

export function requestChat() {
  return !window.dispatchEvent(new Event(OPEN_CHAT, { cancelable: true }));
}
