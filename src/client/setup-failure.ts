import { RequestError } from "./api";

export type SetupFailure = {
  kind: "alreadySaved" | "signedOut" | "offline" | "server" | "refused";
  message: string;
};

// Why the opening balances were not saved, in words that tell the clerk what to do next. The messages are English
// here and translated by runtimeText, like every other runtime message.
export function setupFailure(error: unknown): SetupFailure {
  if (!(error instanceof RequestError))
    return { kind: "offline", message: "No connection. Your numbers are still here. Check the internet and press Save again." };
  if (error.status === 401)
    return { kind: "signedOut", message: "Your session has ended. Note your numbers, then sign in again." };
  if (error.status === 409 && error.detail.message.startsWith("Opening balances have already been set"))
    return { kind: "alreadySaved", message: "Opening balances for this Anchal are already saved." };
  if (error.status >= 500)
    return { kind: "server", message: "The portal could not save just now. Your numbers are still here. Try again in a minute." };
  return { kind: "refused", message: error.detail.message };
}
