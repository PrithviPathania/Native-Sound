# Contributing to Native Sound

Thanks for your interest in contributing to Native Sound. Contributions are welcome and are licensed under the [MIT License](LICENSE).

## Before You Code

- **Typos, docs updates, and small bug fixes:** Feel free to open a pull request directly.
- **New features or larger changes:** Open an issue first to discuss the approach before writing code.

## Local Setup & Checks

The Expo / React Native app lives in the `CODE/` directory (`.npmrc` already sets `legacy-peer-deps=true`). Run all commands from `CODE/`:

```bash
cd CODE
npm install
```

Run the app:

```bash
npm start          # Start Expo dev server
npm run android    # Launch on Android
npm run ios        # Launch on iOS
npm run web        # Launch in web browser
```

Run checks before opening a PR:

```bash
npm test           # Run the Vitest suite (uses jsdom with mocked native modules)
npx tsc --noEmit   # Run strict TypeScript type checking
```

No separate linter or formatter is currently configured in this repository; please match the style of surrounding files.

## Pull Requests

- **Target branch:** Open pull requests against `main`.
- **Checks:** There are currently no automated CI workflows, so make sure `npm test` and `npx tsc --noEmit` pass locally in `CODE/` and include relevant tests for behavior changes.
- **Commits & branches:** No strict commit format or branch naming convention is enforced—use clear, descriptive branch names and commit messages. Keep PRs focused on a single change.

## Reporting Issues

When filing a bug report, please include:

- **Steps to reproduce** the issue
- **Expected vs. actual behavior**
- **Environment details:** platform (iOS, Android, or web), OS/device version, and app/Expo or Node version
- Relevant error logs or screenshots, if applicable
