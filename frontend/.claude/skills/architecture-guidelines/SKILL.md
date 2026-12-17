---
name: architecture-guidelines
description: Helps choose where new code belongs, reuse existing components and logic, and maintain a simple feature-based architecture in React and TypeScript projects. Use when adding functionality, extracting shared code, or changing project structure.
---

# Architecture Guidelines

Use this skill for code organization and reuse decisions. The goal is to keep the architecture clear without introducing unnecessary folders, layers, or abstractions.

Hard conventions (barrels, named exports, arrow functions, feature folder names) live in the `project-architecture` rule — follow that rule; do not restate it here. — follow that rule; do not restate it here.

For UI component selection, ELEKS UI imports, theming, and styling, follow the `eleks-ui-design-system` skill.

## 1. Inspect the project first

Before making changes:

- Inspect the relevant feature, nearby files, and existing project conventions.
- Search for existing components, hooks, helpers, constants, and types that may already solve the problem.
- Reuse or extend an existing implementation when its purpose and behavior match the new requirement.
- Do not restructure the project merely to match examples in this skill.

Do not assume a file, module, or dependency exists until you have verified it.

## 2. Place code according to its responsibility

- **Components:** Keep feature-specific components inside their feature. Move a component to `shared/components/` only when it is genuinely used by multiple features. Do not create a component for every small JSX fragment.
- **Hooks:** Keep feature-specific hooks inside their feature. Create a custom hook when stateful logic is reused or extracting it materially simplifies a component. Do not extract a few lines just to create another file.
- **Helpers:** Put pure, feature-specific functions in that feature's `helpers/` directory. Move them to `shared/helpers/` when they are genuinely used by multiple features or belong to the application as a whole.
- **Constants:** Keep feature-specific values inside the feature. Use `shared/constants/` only for values genuinely shared across the application. Do not create a file for a one-off obvious value without a clear reason.
- **Types:** Keep types close to the code they describe. Move them to `shared/types/` only when they are genuinely shared.

Avoid dumping grounds such as `common/`, `misc/`, or generic `utils.ts` files without a clear responsibility. Prefer specific file names such as `countWords.ts` or `validateTranscript.ts`.

## 3. Reuse code without over-abstracting

Before creating a component, hook, or helper:

1. Search the project for similar implementations.
2. Check whether existing code can be reused without weakening its purpose.
3. If the logic is genuinely shared, extract it into a module with a clear responsibility.
4. If the similarity is only superficial, keep the implementations separate.

Do not create abstractions "for the future", generic helper frameworks, or extra layers (`services`, `repositories`, `adapters`, `factories`) without a concrete need. Do not add a dependency when existing tools or a small, clear function are sufficient.

## 4. Examples: request → expected architectural decision

Use these examples as guidance when making decisions. They are not instructions to create every listed file: inspect what already exists and create only what the current task needs.

### Example 1. Add transcript word counting

**Input:** "Add word counting to the transcript field. The limit is 300 words."

**Expected output:**

- Check whether a word-counting function already exists.
- If not, create a pure `countWords` function in `features/meeting-wizard/helpers/countWords.ts`.
- Put the limit, which is specific to this form, in `features/meeting-wizard/constants/`.
- Do not create `shared/helpers/`; the function currently belongs only to Meeting Wizard.
- Derive the word count from the text. Do not store it in separate state unless there is a specific need.

### Example 2. The same logic is needed by another feature

**Input:** "Word counting is now needed in both Meeting Wizard and the notes editor."

**Expected output:**

- Find the existing `countWords` function and check whether both features need the same counting rules.
- If the logic is genuinely universal, move it to `shared/helpers/countWords.ts` and update imports.
- Do not copy the function into the second feature.
- Do not move it to `shared` if the two features have different counting rules.

### Example 3. Add a feature-specific constant

**Input:** "Set the maximum transcript length to 300 words."

**Expected output:**

- Check whether the relevant constant already exists.
- If not, place `TRANSCRIPT_WORD_LIMIT` in `features/meeting-wizard/constants/`.
- Do not put it in global application constants because other features do not use it.

### Example 4. Two screens need the same component

**Input:** "Show the same selected-file information block on the transcript page and the import page."

**Expected output:**

- First, check whether an existing ELEKS UI component or project component already fits.
- If custom behavior is needed and the component is genuinely used by both features, create it in `shared/components/`.
- If it is needed by only one screen, keep it inside that feature.
- Do not duplicate the component or add a wrapper that provides no additional behavior.

### Example 5. Extract logic into a custom hook

**Input:** "The file upload and re-upload components need to manage reading, error, and success states in the same way."

**Expected output:**

- Check whether both components really share the same stateful logic.
- If they do, consider a feature-specific hook, such as `features/meeting-wizard/hooks/useTranscriptFile.ts`.
- Keep UI in the components and move file reading and state management into the hook.
- Do not create a hook if the difference is only a few simple lines or the logic is used once and does not make the component harder to understand.

### Example 6. Add a new wizard step

**Input:** "Add a Review step to Meeting Wizard."

**Expected output:**

- Place the step component in `features/meeting-wizard/components/`.
- Keep types and logic specific to the step inside this feature.
- Keep wizard step state in the nearest common owner that coordinates the steps.
- Do not add Redux or a global store for the state of a single wizard.

### Example 7. Show system errors consistently

**Input:** "After a file-reading error, show the same toast notification used for other errors."

**Expected output:**

- Find and reuse the existing toast/notification mechanism (`shared/toast`).
- Do not create a separate toast component or a second global provider.
- Display the error at the layer that has enough context to communicate it meaningfully to the user.
- Show field validation errors inline, if that matches the project's existing patterns.

### Example 8. Similar code, different behavior

**Input:** "File validation and manual-text validation both validate input. Combine them."

**Expected output:**

- Compare the actual rules and expected behavior, not just similar names or conditions.
- Extract independent checks that are genuinely shared.
- Keep file-specific and manual-input-specific checks separate.
- Do not create a universal validator with many flags if it makes the code harder to understand.

## 5. Keep state and error handling simple

- Start with local React state. Use `useReducer`, Context, or a global state library only when the complexity of transitions or shared state justifies it.
- Keep one primary source of truth. Derive values such as `isValid`, counters, and button states from existing state instead of storing duplicates.
- Do not use `useEffect` for values that can be calculated during render or logic that can run in an event handler.
- Reuse the existing error and notification mechanisms. Do not create a second toast system. Show validation errors inline and operational errors through the shared notification mechanism, if that is the project's convention.

## 6. Development workflow

For each task:

1. Identify the required behavior and the feature that should own the code.
2. Inspect existing implementations and decide what can be reused.
3. Choose the simplest appropriate location for new files; do not create unnecessary directories.
4. Implement the smallest complete change and avoid refactoring unrelated code.
5. Inspect `frontend/package.json` (or `backend/package.json`) first; do not invent script names. Prefer project scripts such as `npm run test:run`, `npm run type-check`, `npm run lint`, and `npm run validate` from the relevant package directory. Run only the checks relevant to the changed code (for example, targeted Vitest paths for the files you touched).
6. Briefly report what was created, what was reused, and which checks were actually run.

## Scope

This skill guides code organization and reuse; it does not perform code reviews. Do not impose a new architecture when the project's existing conventions are consistent and meet the current requirements.
