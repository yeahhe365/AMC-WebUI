import { createContext, useContext, useId, useMemo, type ReactNode } from 'react';
import { isReadyPart, MAX_PROGRAM_LENGTH, readAnswerProgram, readComparison } from '@/features/open-ui/answerProgram';
import { Renderer, type ComponentRenderProps, type ComponentRenderer } from '@openuidev/react-lang';
import { Card } from '@openuidev/react-ui/Card';
import { CardHeader } from '@openuidev/react-ui/CardHeader';
import { FollowUpItem } from '@openuidev/react-ui/FollowUpItem';
import { Steps, StepsItem } from '@openuidev/react-ui/Steps';
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@openuidev/react-ui/Table';
import { TextContent } from '@openuidev/react-ui/TextContent';
import '@openuidev/react-ui/layered/styles/card.css';
import '@openuidev/react-ui/layered/styles/cardHeader.css';
import '@openuidev/react-ui/layered/styles/followUpItem.css';
import '@openuidev/react-ui/layered/styles/steps.css';
import '@openuidev/react-ui/layered/styles/table.css';
import '@openuidev/react-ui/layered/styles/textContent.css';
import { ArrowRight, PanelRightOpen } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import {
  answerComponents,
  answerHeaderSchema,
  ANSWER_ROOT_NAME,
  createAnswerLibrary,
  MAX_OPEN_UI_COMPONENTS,
  readOpenUiForm,
  type AnswerPartName,
} from '@/features/open-ui/answerLibrary';
import type { LiveArtifactFollowupPayload } from '@/utils/live-ui/liveUiFollowup';
import { OpenUiFormControls } from './OpenUiFormControls';
import { AnswerPartKey, useAnswerDraft } from '@/features/open-ui/answerDrafts';
import type { LiveArtifactInteractionProperty } from '@/utils/live-ui/liveUiInteraction';
import styles from './OpenUiAnswerBlock.module.css';
import { TableBlock } from './TableBlock';
import {
  ChatPreviewContext,
  type OpenUiPreviewRequest,
  type OpenUiVisualPart,
} from '@/components/layout/chat-preview/ChatPreviewContext';

interface OpenUiAnswerBlockProps {
  cacheKey?: string;
  code: string;
  isLoading: boolean;
  isInteractive: boolean;
  baseFontSize?: number;
  onFollowUp?: (payload: LiveArtifactFollowupPayload) => void;
  fallback: ReactNode;
}

type AnswerInteraction = Pick<OpenUiAnswerBlockProps, 'isInteractive' | 'onFollowUp' | 'baseFontSize' | 'cacheKey'>;
const AnswerInteractionContext = createContext<AnswerInteraction>({ isInteractive: false });

function OpenUiVisual({
  part,
  label,
  value,
  children,
}: {
  part: OpenUiVisualPart;
  label: string;
  value: unknown;
  children: ReactNode;
}) {
  const openChatPreview = useContext(ChatPreviewContext)?.open;
  const { isInteractive, baseFontSize } = useContext(AnswerInteractionContext);
  const { t } = useI18n();
  if (!isInteractive || !openChatPreview) return children;
  const previewLabel = `${t('openVisualPreview')} · ${label}`;

  return (
    <div className={styles.visual}>
      <button
        type="button"
        className={styles.previewButton}
        aria-label={previewLabel}
        title={previewLabel}
        onClick={(event) =>
          openChatPreview({ kind: 'openui', part, value, fontSize: baseFontSize }, event.currentTarget)
        }
      >
        <PanelRightOpen size={15} aria-hidden="true" />
      </button>
      {children}
    </div>
  );
}

function Checklist({ items, disabled, signature }: { items: string[]; disabled: boolean; signature: string }) {
  const { t } = useI18n();
  const [checked, update] = useAnswerDraft('checklists', signature, () => ({}));
  const completed = items.filter((_, index) => checked[index]).length;
  return (
    <div>
      {items.length >= 3 && (
        <div className={styles.progress} role="status">
          {t('openUiChecklistProgress', { completed, total: items.length })}
          <span className={styles.progressTrack} aria-hidden="true">
            <span style={{ inlineSize: `${(completed / items.length) * 100}%` }} />
          </span>
        </div>
      )}
      <ul className={styles.checklist} role="list">
        {items.map((item, index) => (
          <li key={index}>
            <label className={styles.checklistItem}>
              <input
                type="checkbox"
                disabled={disabled}
                checked={checked[index] === true}
                onChange={(event) => update(String(index), event.currentTarget.checked)}
              />
              <span>{item}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Only align whole numeric columns. Identifiers in the first column stay with their row labels.
const numericCell = /^[+−-]?[¥￥€$£]?\s*\d[\d.,\u00a0\u202f]*\s*(?:%|％|[KMGT]i?B)?$/i;

function AnswerPart({ name, value }: { name: AnswerPartName; value: unknown }) {
  const { isInteractive, onFollowUp } = useContext(AnswerInteractionContext);
  const { language } = useI18n();
  switch (name) {
    case 'Text': {
      const props = answerComponents.Text.props.safeParse(value);
      return props.success ? (
        <TextContent variant="clear">
          <p className={styles.text}>{props.data.text}</p>
        </TextContent>
      ) : null;
    }
    case 'KeyPoints': {
      const props = answerComponents.KeyPoints.props.safeParse(value);
      if (!props.success) return null;
      return (
        <TextContent className={styles.keyPoints}>
          <h4>{props.data.heading}</h4>
          <ul>
            {props.data.points.map((point, index) => (
              <li key={index}>{point}</li>
            ))}
          </ul>
        </TextContent>
      );
    }
    case 'Metric': {
      const props = answerComponents.Metric.props.safeParse(value);
      if (!props.success) return null;
      const { label, value: metricValue, detail } = props.data;
      return (
        <dl className={styles.metric}>
          <dt className={styles.metricLabel}>{label}</dt>
          <dd className={styles.metricValue}>{metricValue}</dd>
          {detail && <dd className={styles.metricDetail}>{detail}</dd>}
        </dl>
      );
    }
    case 'Comparison': {
      const comparison = readComparison(value);
      if (!comparison) return null;
      const { columns, rows } = comparison;
      const numeric = columns.map((_, index) => index > 0 && rows.every((row) => numericCell.test(row[index].trim())));
      return (
        <OpenUiVisual part={name} label={columns.slice(0, 2).join(' / ')} value={value}>
          <div className={styles.comparison}>
            <TableBlock className="openui-comparison openui-table">
              <TableHeader>
                <TableRow>
                  {columns.map((column, index) => (
                    <TableHead key={index} scope="col" align={numeric[index] ? 'right' : undefined}>
                      {column}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, rowIndex) => (
                  <TableRow key={rowIndex}>
                    {row.map((cell, columnIndex) =>
                      columnIndex === 0 ? (
                        <th key={columnIndex} className="openui-table-cell" scope="row">
                          {cell}
                        </th>
                      ) : (
                        <TableCell key={columnIndex} align={numeric[columnIndex] ? 'right' : undefined}>
                          {cell}
                        </TableCell>
                      ),
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </TableBlock>
          </div>
        </OpenUiVisual>
      );
    }
    case 'Flow': {
      const props = answerComponents.Flow.props.safeParse(value);
      if (!props.success) return null;
      return (
        <OpenUiVisual part={name} label={props.data.steps[0]} value={value}>
          <div className={styles.flow} role="list">
            <Steps>
              {props.data.steps.map((step, index) => (
                <div key={index} role="listitem">
                  <StepsItem title={step} details={null} />
                </div>
              ))}
            </Steps>
          </div>
        </OpenUiVisual>
      );
    }
    case 'Branches': {
      const props = answerComponents.Branches.props.safeParse(value);
      if (!props.success) return null;
      return (
        <OpenUiVisual part={name} label={props.data.cause} value={value}>
          <figure className={styles.figure}>
            <figcaption className={styles.caption}>{props.data.cause}</figcaption>
            <ul className={styles.branches} role="list">
              {props.data.outcomes.map(({ label, outcome }, index) => (
                <li key={index} className={styles.branch}>
                  <span className={styles.branchLabel}>{label}</span>
                  <span className={styles.branchOutcome}>{outcome}</span>
                </li>
              ))}
            </ul>
          </figure>
        </OpenUiVisual>
      );
    }
    case 'Bars': {
      const props = answerComponents.Bars.props.safeParse(value);
      if (!props.success) return null;
      const { label, unit, items } = props.data;
      const max = Math.max(...items.map(({ value }) => value));
      const formatter = new Intl.NumberFormat(language, { maximumSignificantDigits: 21 });
      return (
        <OpenUiVisual part={name} label={label} value={value}>
          <figure className={styles.figure}>
            <figcaption className={styles.caption}>{label}</figcaption>
            <ul className={styles.bars} role="list">
              {items.map(({ label: itemLabel, value }, index) => (
                <li key={index} className={styles.barRow}>
                  <span>{itemLabel}</span>
                  <span aria-hidden="true" className={styles.barTrack}>
                    <span
                      className={styles.barFill}
                      data-max={value === max || undefined}
                      style={{ inlineSize: value ? 'max(2px, ' + (value / max) * 100 + '%)' : '0%' }}
                    />
                  </span>
                  <span className={styles.barValue}>
                    {String(value).includes('e') ? value : formatter.format(value)}
                    {unit && ' ' + unit}
                  </span>
                </li>
              ))}
            </ul>
          </figure>
        </OpenUiVisual>
      );
    }
    case 'Checklist': {
      const props = answerComponents.Checklist.props.safeParse(value);
      if (!props.success) return null;
      const signature = JSON.stringify(props.data.items);
      return <Checklist key={signature} signature={signature} items={props.data.items} disabled={!isInteractive} />;
    }
    case 'FollowUp': {
      const props = answerComponents.FollowUp.props.safeParse(value);
      if (!props.success) return null;
      const { label, instruction } = props.data;
      return (
        <FollowUpItem
          type="button"
          disabled={!isInteractive || !onFollowUp}
          onClick={() => onFollowUp?.({ title: label, instruction, source: 'openui-follow-up' })}
          className={styles.followUp}
          text={label}
          icon={<ArrowRight aria-hidden="true" size={15} />}
        />
      );
    }
    case 'Form': {
      const form = readOpenUiForm(value);
      if (!form) return null;

      const properties = Object.fromEntries(
        form.fields.map(({ key, label, kind, options }): [string, LiveArtifactInteractionProperty] => [
          key,
          {
            title: label,
            type: kind === 'number' ? 'number' : kind === 'checkbox' ? 'boolean' : 'string',
            ...(kind === 'textarea' || kind === 'date' ? { format: kind } : {}),
            ...(kind === 'select' ? { enum: options } : {}),
          },
        ]),
      );

      return (
        <OpenUiFormControls
          spec={{
            version: 1,
            title: form.title,
            instruction: form.instruction,
            submitLabel: form.submitLabel,
            schema: {
              type: 'object',
              properties,
              required: form.fields.filter(({ required }) => required).map(({ key }) => key),
            },
          }}
          onFollowUp={isInteractive ? onFollowUp : undefined}
        />
      );
    }
  }
}

export function OpenUiVisualPreview({ part, value, fontSize }: OpenUiPreviewRequest) {
  return (
    <section
      data-openui-visual-preview=""
      data-openui-answer="true"
      className={styles.answer}
      style={fontSize ? { fontSize } : undefined}
    >
      <AnswerPart name={part} value={value} />
    </section>
  );
}

function Answer({ props, renderNode }: ComponentRenderProps) {
  const { t } = useI18n();
  const { cacheKey } = useContext(AnswerInteractionContext);
  const headingId = useId();
  const header = answerHeaderSchema.safeParse(props);
  const { title, summary } = header.data ?? {};
  const children = Array.isArray(props.children)
    ? props.children.slice(0, MAX_OPEN_UI_COMPONENTS).filter(isReadyPart)
    : [];
  const hasCard = title || summary || children.some(({ typeName }) => !['Text', 'FollowUp'].includes(typeName));

  return (
    <Card variant={hasCard ? 'sunk' : 'clear'} width="full" className={hasCard ? styles.card : styles.plainCard}>
      {(title || summary) && (
        <header aria-labelledby={title ? headingId : undefined}>
          <CardHeader
            title={title && <h3 id={headingId}>{title}</h3>}
            subtitle={summary && <p className={styles.summary}>{summary}</p>}
          />
        </header>
      )}
      {children.length ? (
        <div className={styles.content}>
          {children.map((part, index) => (
            <AnswerPartKey.Provider key={index} value={cacheKey && `${cacheKey}:${index}`}>
              {renderNode(part)}
            </AnswerPartKey.Provider>
          ))}
        </div>
      ) : (
        <small>{t('thinkingText')}</small>
      )}
    </Card>
  );
}

const library = createAnswerLibrary<ComponentRenderer>((name) => {
  if (name === ANSWER_ROOT_NAME) return Answer;
  return function RenderAnswerPart({ props }) {
    return <AnswerPart name={name} value={props} />;
  };
});

export function OpenUiAnswerBlock({
  cacheKey,
  code,
  isLoading,
  isInteractive,
  baseFontSize,
  onFollowUp,
  fallback,
}: OpenUiAnswerBlockProps) {
  const { t } = useI18n();
  // Renderer incrementally parses the stream. Validate the complete program once at the end.
  const canRender = useMemo(
    () => (isLoading ? code.length <= MAX_PROGRAM_LENGTH : readAnswerProgram(code) !== null),
    [code, isLoading],
  );
  const interaction = useMemo(
    () => ({ isInteractive: isInteractive && !isLoading, onFollowUp, baseFontSize, cacheKey }),
    [isInteractive, isLoading, onFollowUp, baseFontSize, cacheKey],
  );
  if (!isLoading && !canRender) return fallback;

  return (
    <section
      data-openui-answer="true"
      aria-busy={isLoading || undefined}
      className={styles.answer}
      style={baseFontSize ? { fontSize: baseFontSize } : undefined}
    >
      {canRender && (
        <AnswerInteractionContext.Provider value={interaction}>
          <Renderer response={code} library={library} isStreaming={isLoading} publishObservability={false} />
        </AnswerInteractionContext.Provider>
      )}
      {isLoading && <small className={styles.waiting}>{t('thinkingText')}</small>}
    </section>
  );
}
