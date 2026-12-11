---
name: react-ts-design-patterns
description: Catalog of production React and TypeScript design patterns including discriminated unions, custom hook extraction, compound components, slot composition, strategy lookup maps, controlled/uncontrolled hybrids, and type-safe context. Use when designing components, refactoring complex UI logic, or modeling application state.
---

# React + TypeScript Design Patterns

Apply these battle-tested design patterns to keep React + TypeScript codebases composable, type-safe, and resilient to change.

---

## 1. Discriminated Unions for State Machines

Eliminate impossible UI states (e.g., `isLoading: true` and `error !== null` simultaneously) by modeling asynchronous workflows and multi-step flows as discriminated unions.

```ts
export type AsyncState<TData> =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'success'; readonly data: TData }
  | { readonly status: 'error'; readonly message: string; readonly retryable: boolean };
```

### Exhaustiveness Checking (`assertNever`)
Pair discriminated unions with an exhaustiveness helper so TypeScript flags unhandled cases at compile time:

```ts
export function assertNever(value: never, message = 'Unhandled discriminated union member'): never {
  throw new Error(`${message}: ${JSON.stringify(value)}`);
}
```

---

## 2. Custom Hook Extraction (Headless Logic Pattern)

Separate **how things work** (state, side effects, validation, transformations) from **how things look** (ELEKS UI markup and `sx` styling).

```ts
import { useCallback, useState } from 'react';
import type { AsyncState } from '../types/async';

export interface ParsedJiraTask {
  readonly id: string;
  readonly summary: string;
  readonly description: string;
}

export function useTranscriptAnalyzer() {
  const [transcript, setTranscript] = useState('');
  const [analysisState, setAnalysisState] = useState<AsyncState<readonly ParsedJiraTask[]>>({
    status: 'idle',
  });

  const canAnalyze = transcript.trim().length > 0 && analysisState.status !== 'loading';

  const analyze = useCallback(async () => {
    if (!transcript.trim()) return;
    setAnalysisState({ status: 'loading' });

    try {
      const tasks = await parseTranscriptToTasks(transcript);
      setAnalysisState({ status: 'success', data: tasks });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to analyze transcript';
      setAnalysisState({ status: 'error', message, retryable: true });
    }
  }, [transcript]);

  const reset = useCallback(() => {
    setTranscript('');
    setAnalysisState({ status: 'idle' });
  }, []);

  return {
    transcript,
    setTranscript,
    analysisState,
    canAnalyze,
    analyze,
    reset,
  };
}
```

---

## 3. Slot & Composition Pattern (Avoiding Boolean Prop Explosion)

Instead of adding 10 boolean flags (`showHeaderAction`, `hasFooterBadge`, `isCompactHeader`, etc.), accept `ReactNode` slots or compose subcomponents using `@eleks-ui/components` primitives.

```tsx
import type { ReactNode } from 'react';
import { Box, Card, CardContent, Divider, Heading, Stack } from '@eleks-ui/components';

export interface SectionPanelProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly headerActions?: ReactNode;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
}

export function SectionPanel({
  title,
  subtitle,
  headerActions,
  footer,
  children,
}: SectionPanelProps) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2.5}>
          <Heading
            variant="section"
            title={title}
            subtitle={subtitle}
            actions={headerActions}
            divider
          />

          <Box>{children}</Box>

          {footer && (
            <>
              <Divider />
              <Box>{footer}</Box>
            </>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
```

---

## 4. Strategy / Lookup Map Pattern

Replace sprawling `switch` or nested ternary chains in JSX with strongly typed `Record<Key, Config>` lookup maps.

```tsx
import { Chip } from '@eleks-ui/components';
import type { TicketPriority } from '../types/ticket';

interface PriorityBadgeConfig {
  readonly label: string;
  readonly color: 'default' | 'info' | 'warning' | 'error';
}

const PRIORITY_BADGE_MAP: Record<TicketPriority, PriorityBadgeConfig> = {
  low: { label: 'Low', color: 'default' },
  medium: { label: 'Medium', color: 'info' },
  high: { label: 'High', color: 'warning' },
  critical: { label: 'Critical', color: 'error' },
};

export function PriorityChip({ priority }: { readonly priority: TicketPriority }) {
  const config = PRIORITY_BADGE_MAP[priority];
  return <Chip label={config.label} color={config.color} size="small" />;
}
```

---

## 5. Type-Safe Context with Guarded Consumer Hook

When sharing state across a subtree, initialize context with `null` and expose a custom hook that throws a descriptive error if used outside its provider.

```tsx
import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

interface WorkspaceContextValue {
  readonly projectKey: string;
  readonly setProjectKey: (key: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { readonly children: ReactNode }) {
  const [projectKey, setProjectKey] = useState('JIRA');

  const value = useMemo(
    () => ({ projectKey, setProjectKey }),
    [projectKey],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a <WorkspaceProvider>');
  }
  return context;
}
```

---

## 6. Controlled / Uncontrolled Hybrid Pattern

For reusable interactive components (filters, steppers, expandable panels), support both controlled (`value` + `onChange`) and uncontrolled (`defaultValue`) modes cleanly:

```ts
import { useCallback, useState } from 'react';

export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
}: {
  readonly value?: T;
  readonly defaultValue: T;
  readonly onChange?: (next: T) => void;
}): readonly [T, (next: T) => void] {
  const [internalValue, setInternalValue] = useState<T>(defaultValue);
  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  const setValue = useCallback(
    (next: T) => {
      if (!isControlled) {
        setInternalValue(next);
      }
      onChange?.(next);
    },
    [isControlled, onChange],
  );

  return [currentValue, setValue] as const;
}
```

---

## Pattern Selection Matrix

| Problem / Smell | Recommended Pattern |
|---|---|
| Multiple boolean flags (`isLoading`, `isError`, `isSuccess`) | **Discriminated Union (`AsyncState<T>`)** |
| Component exceeds ~150 lines with mixed UI and state logic | **Custom Hook Extraction (Headless Logic)** |
| Component has >5 conditional layout booleans | **Slot & Composition Pattern (`ReactNode` props)** |
| Long `switch` or nested ternaries mapping status/type to UI | **Strategy / Lookup Map (`Record<K, V>`)** |
| Prop drilling across 3+ levels of a feature subtree | **Type-Safe Context + Guarded Hook** |
| Component needs to work standalone or parent-controlled | **`useControllableState` Hybrid Hook** |
