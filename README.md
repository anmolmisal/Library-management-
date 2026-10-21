# Library Management

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `LIBRARY_ADMIN_USERNAME` and `LIBRARY_ADMIN_PASSWORD` to private values.
3. Start the app with `npm run dev`.

The `.env` file is intentionally ignored by Git. Do not commit real credentials.

## Features

- Search the collection by title, author, or category, and filter by available categories.
- Browse illustrated book covers generated locally in the app.
- Get a one-time in-app reminder when a borrowed book is due within three days or overdue.
- Export the book catalog and loan records as CSV from their respective pages.
- Switch between light and dark themes; the selected theme is saved in this browser.