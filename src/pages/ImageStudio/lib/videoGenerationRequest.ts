export type VideoRequestIdentity = { key: string; requestId: string };

/** Reuse the same paid intent after a lost response; a changed source needs fresh consent. */
export function paidVideoRequest(
  input: { sourceId: string; sourceVersion: string; prompt: string; durationSec: number;aspect?:string;providerId?:string;modelId?:string },
  previous: VideoRequestIdentity | null,
  createId: () => string = () => crypto.randomUUID(),
) {
  if (!input.sourceVersion || !Number.isFinite(Date.parse(input.sourceVersion)))
    throw new Error('Reopen this image to confirm its saved version before generating video.');
  const key=JSON.stringify([input.sourceId,input.sourceVersion,input.prompt.trim(),input.durationSec,...(input.providerId?[input.providerId,input.modelId]:[]),...(input.aspect&&input.aspect!=='9:16'?[input.aspect]:[])]);
  const identity=previous?.key===key?previous:{key,requestId:createId()};
  return { identity, authorization: { allowPaidProvider: true as const, requestId:identity.requestId, expectedSourceVersion:input.sourceVersion } };
}
