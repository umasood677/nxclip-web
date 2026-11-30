/** Only a confirmed dispatch rejection should replace an uncertain waiting state. */
export function renderDispatchFailureMessage(error: unknown): string | null {
  const message=error instanceof Error?error.message:'';
  return message.includes('Media Worker authentication failed')
    ? 'The render could not start. Restart Media Worker with the current local configuration, then recover this saved render. Your edits are safe.'
    : null;
}
