export function clipPreviewGains(input: {
  rendered: boolean;
  previewMuted: boolean;
  master: number;
  clip: number;
  music: number;
  masterMuted: boolean;
  clipMuted: boolean;
  musicMuted: boolean;
  hasMusic: boolean;
}) {
  if (input.rendered)
    return {
      master: input.previewMuted ? 0 : 1,
      clip: 1,
      music: 0,
      musicOn: false,
    };
  return {
    master: input.previewMuted || input.masterMuted ? 0 : input.master,
    clip: input.clipMuted ? 0 : input.clip,
    music: input.musicMuted ? 0 : input.music,
    musicOn: input.hasMusic,
  };
}
