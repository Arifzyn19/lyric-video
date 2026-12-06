import { Composition } from "remotion";
import { DumesVideo } from "./DumesVideo";
import { validateConfig } from "./config";
import { exampleConfig } from "./config.example";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Dumes"
      component={DumesVideo}
      durationInFrames={1}
      fps={60}
      width={1080}
      height={1920}
      defaultProps={{ config: exampleConfig }}
      calculateMetadata={({ props }) => {
        const c = validateConfig(props.config);
        return {
          durationInFrames: Math.round(c.meta.durationInSeconds * c.meta.fps),
          fps: c.meta.fps,
          width: c.meta.width,
          height: c.meta.height,
          props: { config: c },
        };
      }}
    />
  );
};