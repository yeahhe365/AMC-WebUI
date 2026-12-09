import type { ElementNode } from '@openuidev/lang-core';
import { getMarkdownCodeBlocks } from '@/utils/markdown/markdownCodeBlocks';
import { OPEN_UI_FENCE_LANGUAGE } from '@/utils/live-ui/openUiProtocol';
import { answerComponents } from './answerLibrary';
import { readAnswerProgram, readComparison } from './answerProgram';

const list = (items: string[]) => items.map((item) => '- ' + item).join('\n');

function formatPart(node: ElementNode): string {
  switch (node.typeName) {
    case 'Text':
      return answerComponents.Text.props.parse(node.props).text;
    case 'KeyPoints': {
      const { heading, points } = answerComponents.KeyPoints.props.parse(node.props);
      return heading + '\n' + list(points);
    }
    case 'Metric': {
      const { label, value, detail } = answerComponents.Metric.props.parse(node.props);
      return [label + ' — ' + value, detail].filter(Boolean).join('\n');
    }
    case 'Comparison': {
      const table = readComparison(node.props);
      if (!table) return '';
      return [table.columns, ...table.rows].map((row) => row.join(' | ')).join('\n');
    }
    case 'Flow':
      return answerComponents.Flow.props
        .parse(node.props)
        .steps.map((step, index) => index + 1 + '. ' + step)
        .join('\n');
    case 'Branches': {
      const { cause, outcomes } = answerComponents.Branches.props.parse(node.props);
      return cause + '\n' + list(outcomes.map(({ label, outcome }) => label + ' — ' + outcome));
    }
    case 'Bars': {
      const { label, unit, items } = answerComponents.Bars.props.parse(node.props);
      return label + '\n' + list(items.map((item) => item.label + ' — ' + [item.value, unit].join(' ').trim()));
    }
    case 'Checklist':
      return list(answerComponents.Checklist.props.parse(node.props).items);
    case 'FollowUp':
      return answerComponents.FollowUp.props.parse(node.props).label;
    case 'Form': {
      const { title, fields } = answerComponents.Form.props.parse(node.props);
      return (
        title +
        '\n' +
        list(fields.map(({ label, options }) => (options ? label + ' (' + options.join(', ') + ')' : label)))
      );
    }
    default:
      return '';
  }
}

export function formatOpenUiAsText(content: string): string {
  let formatted = content;
  for (const block of getMarkdownCodeBlocks(content).toReversed()) {
    if (!block.topLevel || !block.closed || block.language.toLowerCase() !== OPEN_UI_FENCE_LANGUAGE) continue;
    const answer = readAnswerProgram(block.code);
    if (!answer) continue;
    const text = [answer.title, answer.summary, ...answer.children.map(formatPart)].filter(Boolean).join('\n\n');
    formatted = formatted.slice(0, block.start) + text + formatted.slice(block.end);
  }
  return formatted;
}
