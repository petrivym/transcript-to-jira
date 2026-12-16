---
name: react-testing
description: Use when creating, updating, debugging, or maintaining tests
  for application-owned React components, custom hooks, helpers,
  utilities, forms, business logic, and user-facing workflows.
  Use Vitest and React Testing Library to verify user behavior,
  validation, async operations, file handling, error states,
  and component interactions. Test application functionality,
  not the internal implementation of ready-made ELEKS UI components.
---

# React Testing

Use this skill when testing this React and TypeScript application. Follow the existing test setup and conventions. Use **Vitest** as the test runner and **React Testing Library (RTL)** for React behavior tests. Prefer `.ts` / `.tsx` test files co-located with the code under test.

## 1. Scope and core principles

- Test the functionality and behavior implemented by this application, not the implementation of the ELEKS UI library.
- Test what users can observe and do through the DOM: entering text, selecting files, clicking buttons, seeing validation messages, loading states, notifications, and navigation.
- Test application-owned helpers, custom hooks, and business logic separately when they contain meaningful logic.
- Do not inspect internal props, state, hooks, render counts, CSS classes, or private implementation details of ready-made ELEKS UI components.
- Use real ELEKS UI components when testing their integration with application code. Assert the resulting accessible behavior; do not write unit tests for the library components themselves.
- Prefer a small number of focused tests that cover important behavior and edge cases over tests that mirror every line of implementation.

## 2. Test the right layer

| Code under test | Preferred approach |
| --- | --- |
| Pure helper or validator | Direct Vitest unit test |
| Application custom hook | RTL `renderHook`, testing its public behavior |
| Application form or feature component | RTL render and user interactions |
| Network-backed UI (when HTTP clients exist) | RTL with MSW network handlers, only if MSW is already in the project |
| Real layout, browser APIs, or complete user journey | Browser-based test such as Playwright, only if already configured or explicitly required |
| ELEKS UI component internals | Do not test in this application |

Do not add browser E2E tooling for a small feature unless JSDOM cannot verify the required behavior or the user flow needs a real browser.

## 3. Queries and user interactions

Prefer accessible queries in this order:

1. `getByRole` and `getByLabelText`.
2. `getByPlaceholderText`, `getByText`, or `getByDisplayValue` when appropriate.
3. `getByTestId` only when there is no meaningful accessible query.

Use the query variants correctly:

- `getBy*` when the element should already exist; it throws if not found.
- `queryBy*` when asserting that an element is absent.
- `findBy*` when an element appears asynchronously.

Prefer `userEvent` over `fireEvent` for user interactions. Create one `user` instance per test and await its actions.

```tsx
const user = userEvent.setup();
render(<TranscriptStep />);

await user.type(
  screen.getByRole('textbox', { name: /transcript/i }),
  'Meeting notes',
);
await user.click(screen.getByRole('button', { name: /next/i }));

expect(screen.getByText(/review outcomes/i)).toBeInTheDocument();
```

## 4. Async behavior and files

- Use `findBy*`, `waitFor`, or `waitForElementToBeRemoved` for asynchronous UI changes.
- Do not use arbitrary `setTimeout` delays in tests.
- Test loading, success, empty, and error states when they are part of the feature requirements.
- For file inputs, use `user.upload` with a browser `File` object. Cover accepted files, unsupported formats, empty files, read failures, and the resulting UI state when relevant.
- Verify observable behavior after file upload, such as the file name being shown, manual input becoming unavailable, and the next-step action becoming enabled.

```tsx
const user = userEvent.setup();
const file = new File(['Meeting transcript'], 'meeting.txt', {
  type: 'text/plain',
});

render(<TranscriptStep />);
await user.upload(screen.getByLabelText(/upload transcript/i), file);

expect(await screen.findByText('meeting.txt')).toBeInTheDocument();
expect(screen.getByRole('button', { name: /next/i })).toBeEnabled();
```

## 5. Helpers, hooks, and business logic

- Test non-trivial pure helpers directly with input/output cases, including boundary values and invalid input.
- Test custom hooks through their public return values and actions using RTL `renderHook`.
- Wrap state-changing hook actions in `act` when required.
- Provide a wrapper only when the hook genuinely depends on a provider or context.
- Do not test trivial wrappers or implementation details that are already covered by a user-visible feature test.

```ts
describe('countWords', () => {
  it('counts words separated by whitespace', () => {
    expect(countWords('One two\nthree')).toBe(3);
  });

  it('returns zero for empty or whitespace-only input', () => {
    expect(countWords('  \n  ')).toBe(0);
  });
});
```

## 6. ELEKS UI boundaries

- Do not create tests for ELEKS UI Button, TextField, FileUpload, Toast, Dialog, or other library components in isolation.
- Do not assert their internal props, state, CSS class names, DOM structure, or implementation details.
- When an application feature uses ELEKS UI components, render the feature with those components and test the feature's user-visible behavior.
- Do not mock ELEKS UI components by default. Mock only an external boundary when necessary to isolate application behavior, and explain why.
- If a test fails because of an actual library limitation, report the limitation; do not rewrite the test to depend on private library details.

## 7. Providers and test setup

- Inspect the existing Vitest configuration and test utilities before adding setup code.
- Reuse the application's existing providers and test wrapper where needed (for example, `frontend/src/test/renderWithProviders.tsx`).
- Create a shared `renderWithProviders` utility only when multiple tests need the same application providers.
- Keep test setup minimal. Do not add a provider, mock, or testing dependency that the tested feature does not need.
- Use `@testing-library/jest-dom/vitest` for DOM matchers when it is installed and configured for Vitest.

## 8. Mocking and isolation

- Prefer testing real application logic. Mock only external boundaries such as network requests, browser APIs, or expensive third-party integrations when necessary.
- Prefer network-layer mocks (for example MSW) over mocking internal hooks or request functions — only when such tooling is already part of the project.
- Reset handlers and restore spies/mocks between tests.
- Do not share mutable test state between test cases.
- Do not mock React, React hooks, or child components by default.

## 9. Accessibility and snapshots

- Use accessible roles and labels in queries; tests should encourage accessible application interfaces.
- Add automated accessibility checks only if an appropriate tool is already configured or the task explicitly requires it. Do not add axe dependencies automatically.
- Avoid snapshots for interactive UI. Prefer assertions about visible content and behavior.
- JSDOM cannot verify real layout, visual contrast, scrolling, native drag-and-drop, or browser rendering. Use a real-browser test only when those behaviors matter.

## 10. Test quality and workflow

Prioritize tests for:

- Main user flows and important state transitions.
- Validation boundaries and invalid input.
- Loading, success, empty, and error states.
- File upload behavior and failure paths.
- Regressions introduced by the change.

For new or changed functionality:

1. Identify observable requirements and edge cases.
2. Add focused tests for the behavior that matters.
3. Run the relevant tests and confirm they fail for the expected reason when practical.
4. Implement or update the functionality.
5. Run the tests again, then run the available type-check, lint, and build commands when relevant.
6. Report what was tested and any checks that could not be run.

Do not chase arbitrary coverage percentages. Aim for meaningful coverage of important behavior. Do not claim tests passed unless they were executed successfully.

## 11. Vitest commands

Use the scripts already defined in `frontend/package.json`. Prefer project scripts over raw `npx`:

```bash
npm run test                 # watch mode (vitest)
npm run test:run             # one-shot run
npm run test:run -- path/to/file.test.tsx
npm run type-check
npm run lint
npm run validate             # lint + format check
```

Do not install or configure a new testing framework without checking the current project setup first.
