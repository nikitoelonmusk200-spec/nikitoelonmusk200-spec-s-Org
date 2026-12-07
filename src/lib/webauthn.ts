import { browserSupportsWebAuthn, platformAuthenticatorIsAvailable } from '@simplewebauthn/browser';

export function isRunningInsideIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function checkBiometricAvailability(): Promise<{
  supported: boolean;
  platformAvailable: boolean;
  insideIframe: boolean;
}> {
  const insideIframe = isRunningInsideIframe();
  const supported = browserSupportsWebAuthn();
  if (!supported) {
    return { supported: false, platformAvailable: false, insideIframe };
  }
  try {
    const platformAvailable = await platformAuthenticatorIsAvailable();
    return { supported: true, platformAvailable, insideIframe };
  } catch {
    return { supported: true, platformAvailable: false, insideIframe };
  }
}

export function formatWebAuthnError(err: unknown): string {
  if (err instanceof Error) {
    const name = err.name || '';
    const msg = err.message || '';
    if (
      msg.toLowerCase().includes('publickey-credentials') ||
      msg.toLowerCase().includes('permissions policy') ||
      name === 'SecurityError'
    ) {
      return 'O sensor biométrico está bloqueado nesta janela de pré-visualização. Abra o app instalado no telemóvel ou o link direto para usar a impressão digital.';
    }
    if (name === 'NotAllowedError') {
      return isRunningInsideIframe()
        ? 'Leitura biométrica cancelada ou bloqueada na janela do editor. Abra o app instalado no telefone (ou link direto) e tente novamente.'
        : 'Leitura da impressão digital cancelada ou tempo esgotado. Tente novamente.';
    }
    if (name === 'InvalidStateError') {
      return 'Este aparelho já tem uma impressão digital registada para esta conta.';
    }
    if (name === 'NotSupportedError') {
      return 'Este aparelho ou navegador não suporta autenticação biométrica segura.';
    }
    return err.message;
  }
  return 'Não foi possível concluir a verificação biométrica.';
}
