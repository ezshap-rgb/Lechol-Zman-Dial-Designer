import workbenchScene1 from '../../assets/atelier/workbench-scene-1.jpg';
import workbenchScene2 from '../../assets/atelier/workbench-scene-2.jpg';
import collectorBox from '../../assets/atelier/collector-box.jpg';
import collectorBoxCloseup from '../../assets/atelier/collector-box-closeup.jpg';
import benchBackdrop from '../../assets/atelier/bench-backdrop.jpg';
import storyAlumaRuth from '../../assets/atelier/story-aluma-ruth.jpg';
import storyMachloket from '../../assets/atelier/story-machloket.jpg';
import storyMidnightMacro from '../../assets/atelier/story-midnight-macro.jpg';
import storyMidnightWrist from '../../assets/atelier/story-midnight-wrist.jpg';
import storyMidnightTable from '../../assets/atelier/story-midnight-table.jpg';
import storyZayde from '../../assets/atelier/story-zayde.jpg';
import sampleWatchTable from '../../assets/atelier/sample-watch-table.jpg';
import sampleWatchWrist from '../../assets/atelier/sample-watch-wrist.jpg';
import anatomyDiagram from '../../assets/atelier/anatomy-diagram.png';
import toolsDiagram from '../../assets/atelier/tools-diagram.jpg';
import besimchaLogo from '../../assets/atelier/besimcha-logo.png';

export const ATELIER_ASSETS = {
  'workbench-scene-1': workbenchScene1,
  'workbench-scene-2': workbenchScene2,
  'collector-box': collectorBox,
  'collector-box-closeup': collectorBoxCloseup,
  'bench-backdrop': benchBackdrop,
  'story-aluma-ruth': storyAlumaRuth,
  'story-machloket': storyMachloket,
  'story-midnight-macro': storyMidnightMacro,
  'story-midnight-wrist': storyMidnightWrist,
  'story-midnight-table': storyMidnightTable,
  'story-zayde': storyZayde,
  'sample-watch-table': sampleWatchTable,
  'sample-watch-wrist': sampleWatchWrist,
  'anatomy-diagram': anatomyDiagram,
  'tools-diagram': toolsDiagram,
  'besimcha-logo': besimchaLogo,
};

export const BENCH_BACKDROP_SRC = benchBackdrop;
export const BESIMCHA_LOGO_SRC = besimchaLogo;

export function resolveAtelierImage(src) {
  if (!src) return '';
  if (typeof src === 'string' && src.startsWith('asset:')) {
    const key = src.slice(6);
    return ATELIER_ASSETS[key] || '';
  }
  return src;
}
