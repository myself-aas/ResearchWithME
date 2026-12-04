import { Config } from '@remotion/cli/config';

/**
 * Remotion CLI configuration for the videos/ pipeline.
 *
 * The remotion-render skill's default strategy applies: rendering uses
 * Remotion's bundled browser (downloaded on first render), and neither
 * `browserExecutable` nor `chromeMode` may be set unless the owner explicitly
 * requests a different browser. Standard H.264 MP4 output stays the default;
 * transparent-video workflows (ProRes 4444 / VP9 WebM) are per-render CLI
 * flags — see videos/README.md.
 */
Config.setEntryPoint('./videos/remotion/index.ts');
