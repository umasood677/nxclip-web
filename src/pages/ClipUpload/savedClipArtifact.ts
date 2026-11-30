interface SavedClipExportState {
  title?: string;
  clipExportReady?: boolean;
  clipDraftHash?: string;
  renderJobId?: string;
}
interface ExportReaders {
  readSaved: (id: string) => Promise<SavedClipExportState>;
  readArtifact: (id: string) => Promise<Blob>;
}
/** Verify the current saved snapshot before and after reading the artifact.
 * This helper never renders, generates, retries jobs or changes draft state. */
export async function readCurrentClipArtifact(
  id: string,
  readers: ExportReaders,
) {
  const before = await readers.readSaved(id);
  if (!before.clipExportReady || !before.renderJobId || !before.clipDraftHash)
    throw new Error(
      "Review and render the current saved version before exporting.",
    );
  const blob = await readers.readArtifact(id);
  if (!blob.size || !blob.type.startsWith("video/"))
    throw new Error("The saved video artifact is unavailable.");
  const after = await readers.readSaved(id);
  if (
    !after.clipExportReady ||
    after.renderJobId !== before.renderJobId ||
    after.clipDraftHash !== before.clipDraftHash
  )
    throw new Error(
      "The saved clip changed while preparing export. Review its current version and try again.",
    );
  return {
    blob,
    fileName: `${(before.title || "nxclip").replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-").slice(0, 100)}.mp4`,
  };
}
