import { Composition } from 'remotion';
import { Explainer } from './Explainer';
import { FPS, totalFrames } from './script';

export const SHORT_SCALE = 0.6;

export function Root() {
  return (
    <>
      <Composition id="GymmigoExplainer" component={Explainer} defaultProps={{ layout: 'wide' as const, scale: 1 }} durationInFrames={totalFrames()} fps={FPS} width={1920} height={1080} />
      <Composition id="GymmigoShort" component={Explainer} defaultProps={{ layout: 'tall' as const, scale: SHORT_SCALE }} durationInFrames={totalFrames(SHORT_SCALE)} fps={FPS} width={1080} height={1920} />
    </>
  );
}
