import { getMathRehypePlugins, mathRemarkPlugins } from '@/utils/markdown/markdownMathPlugins';
import 'katex/dist/katex.min.css';

export const mathPlugins = {
  remark: mathRemarkPlugins,
  rehype: getMathRehypePlugins(),
};
