# PromptToInvoice

Describe work in a sentence, review the invoice, and track it through draft, sent, paid, and overdue.

The sentence reader runs in the browser. It is not a remote model. Accounts, businesses, clients, and invoices are stored in Postgres. Plan changes are saved on the account and do not charge a card.

## Run

Postgres needs a database named `prompt_to_invoice`. This project’s local URL is in `.env`:

```bash
DATABASE_URL="postgresql://user@localhost:5432/prompt_to_invoice?schema=public"
```

```bash
npm install
npx prisma db push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and create an account. A new account starts on the Professional plan with the Northline Studio sample. Switch plans from the Plan page to see Starter limits.

```bash
npm test
```

Checks the sentence reader against the kinds of invoices the product is meant to draft.
