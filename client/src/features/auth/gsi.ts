export type GsiCredentialCallback = (response: { credential: string }) => void;

let initializedClientId: string | null = null;
let activeCallback: GsiCredentialCallback | null = null;

/**
 * Initializes Google Identity Services once per client ID and delegates
 * credentials to the active callback. Prevents duplicate initialize()
 * warnings under React StrictMode and across /login <-> /invite navigation.
 */
export function renderGoogleButtonOnce(
  container: HTMLElement,
  clientId: string,
  callback: GsiCredentialCallback,
  options: Record<string, unknown>
): boolean {
  const gsi = window.google?.accounts?.id;
  if (!gsi) return false;

  activeCallback = callback;

  if (initializedClientId !== clientId) {
    gsi.initialize({
      client_id: clientId,
      callback: (response: { credential: string }) => {
        activeCallback?.(response);
      },
    });
    initializedClientId = clientId;
  }

  container.innerHTML = "";
  gsi.renderButton(container, options);
  return true;
}

export function clearActiveGsiCallback(callback: GsiCredentialCallback) {
  if (activeCallback === callback) {
    activeCallback = null;
  }
}
