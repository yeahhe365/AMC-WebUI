import { createContext, useContext, useId, useMemo, type ReactNode } from 'react';
import { isReadyPart, readAnswerProgram, readComparison } from '@/features/open-ui/answerProgram';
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
import type { LiveArtifactInteractionProperty } from '@/utils/live-ui/liveUiInteraction';
import styles from './OpenUiAnswerBlock.module.css';
import { TableBlock } from './TableBlock';
import {
  ChatPreviewContext,
  type OpenUiPreviewRequest,
  type OpenUiVisualPart,
} from '@/components/layout/chat-preview/ChatPreviewContext';

interface OpenUiAnswerBlockProps {
  code: string;
  isLoading: boolean;
  isInteractive: boolean;
  baseFontSize?: number;
  onFollowUp?: (payload: LiveArtifactFollowupPayload) => void;
  fallback: ReactNode;
}

type AnswerInteraction = Pick<OpenUiAnswerBlockProps, 'isInteractive' | 'onFollowUp' | 'baseFontSize'>;
const AnswerInteractionContext = createContext<AnswerInteraction>({ isInteractive: false });

function OpenUiVisual({ part, value, children }: { part: OpenUiVisualPart; value: unknown; children: ReactNode }) {
  const openChatPreview = useContext(ChatPreviewContext)?.open;
  const { isInteractive, baseFontSize } = useContext(AnswerInteractionContext);
  const { t } = useI18n();
  if (!isInteractive || !openChatPreview) return children;

  return (
    <div className={styles.visual}>
      <button
        type="button"
        className={styles.previewButton}
        aria-label={t('openVisualPreview')}
        title={t('openVisualPreview')}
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

function renderComponent(name: AnswerPartName, value: unknown, { isInteractive, onFollowUp }: AnswerInteraction) {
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
      return (
        <div className={styles.comparison}>
          <TableBlock className="openui-comparison openui-table">
            <TableHeader>
              <TableRow>
                {columns.map((column, index) => (
                  <TableHead key={index} scope="col">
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
                      <TableCell key={columnIndex}>{cell}</TableCell>
                    ),
                  )}
                </TableRow>
              ))}
            </TableBody>
          </TableBlock>
        </div>
      );
    }
    case 'Flow': {
      const props = answerComponents.Flow.props.safeParse(value);
      if (!props.success) return null;
      return (
        <div className={styles.flow} role="list">
          <Steps>
            {props.data.steps.map((step, index) => (
              <div key={index} role="listitem">
                <StepsItem title={step} details={null} />
              </div>
            ))}
          </Steps>
        </div>
      );
    }
    case 'Branches': {
      const props = answerComponents.Branches.props.safeParse(value);
      if (!props.success) return null;
      return (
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
      );
    }
    case 'Bars': {
      const props = answerComponents.Bars.props.safeParse(value);
      if (!props.success) return null;
      const { label, unit, items } = props.data;
      const max = Math.max(...items.map(({ value }) => value));
      return (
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
                    style={{ inlineSize: max ? (value / max) * 100 + '%' : '0%' }}
                  />
                </span>
                <span className={styles.barValue}>
                  {value}
                  {unit && ' ' + unit}
                </span>
              </li>
            ))}
          </ul>
        </figure>
      );
    }
    case 'Checklist': {
      const props = answerComponents.Checklist.props.safeParse(value);
      if (!props.success) return null;
      return (
        <ul className={styles.checklist} role="list">
          {props.data.items.map((item, index) => (
            <li key={index}>
              <label className={styles.checklistItem}>
                <input type="checkbox" disabled={!isInteractive} />
                <span>{item}</span>
              </label>
            </li>
          ))}
        </ul>
      );
    }
    case 'FollowUp': {
      const props = answerComponents.FollowUp.props.safeParse(value);
      if (!props.success) return null;
      const { label, instruction } = props.data;
      return (
        <FollowUpItem
          type="button"
          disabled={!isInteractive || !onFollowUp}
          onClick={() => onFollowUp?.({ instruction, source: 'openui-follow-up' })}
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

function AnswerPart({ name, value }: { name: AnswerPartName; value: unknown }) {
  const interaction = useContext(AnswerInteractionContext);
  const rendered = renderComponent(name, value, interaction);
  if (rendered && (name === 'Bars' || name === 'Branches' || name === 'Comparison' || name === 'Flow')) {
    return (
      <OpenUiVisual part={name} value={value}>
        {rendered}
      </OpenUiVisual>
    );
  }
  return rendered;
}

export function OpenUiVisualPreview({ part, value, fontSize }: OpenUiPreviewRequest) {
  return (
    <section
      data-openui-visual-preview=""
      data-openui-answer="true"
      className={styles.answer}
      style={fontSize ? { fontSize } : undefined}
    >
      {renderComponent(part, value, { isInteractive: false })}
    </section>
  );
}

function Answer({ props, renderNode }: ComponentRenderProps) {
  const { t } = useI18n();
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
        <div className={styles.content}>{renderNode(children)}</div>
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
  code,
  isLoading,
  isInteractive,
  baseFontSize,
  onFollowUp,
  fallback,
}: OpenUiAnswerBlockProps) {
  const { t } = useI18n();
  const canRender = useMemo(() => readAnswerProgram(code, isLoading) !== null, [code, isLoading]);
  const interaction = useMemo(
    () => ({ isInteractive: isInteractive && !isLoading, onFollowUp, baseFontSize }),
    [isInteractive, isLoading, onFollowUp, baseFontSize],
  );
  if (!isLoading && !canRender) return fallback;

  return (
    <section
      data-openui-answer="true"
      aria-busy={isLoading || undefined}
      className={styles.answer}
      style={baseFontSize ? { fontSize: baseFontSize } : undefined}
    >
      {canRender ? (
        <AnswerInteractionContext.Provider value={interaction}>
          <Renderer response={code} library={library} isStreaming={isLoading} publishObservability={false} />
        </AnswerInteractionContext.Provider>
      ) : (
        <small>{t('thinkingText')}</small>
      )}
    </section>
  );
}
