import { contentApi } from "@/services/apiClient";
import { buildGatewayProxyUrl } from "@/lib/authenticatedMediaUrl";
import { readCurrentClipArtifact } from "./savedClipArtifact";
/** Download an existing, current render only. This action never renders or generates. */
export async function exportSavedClip(id: string) {
  const { blob, fileName } = await readCurrentClipArtifact(id, {
    readSaved: (contentId) =>
      contentApi.getUserContentById(contentId, { cacheBust: true }),
    readArtifact: async (contentId) => {
      const response = await fetch(
        buildGatewayProxyUrl(`/content/${contentId}/media?variant=render`),
        { cache: "no-store" },
      );
      if (!response.ok)
        throw new Error("The saved MP4 could not be downloaded.");
      return response.blob();
    },
  });
  const url = URL.createObjectURL(blob),
    anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
