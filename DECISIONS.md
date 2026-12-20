# Decisions

Why this project is built the way it is, in the owner's own words. Each
`<!-- OWNER: ... -->` block is for you to replace with your answer.


## Money type

Chosen: `amount` is `Float` / `DOUBLE PRECISION`.

The question:
Which type you store and return amounts as, and why; what the
README output would look like with the other option?

The answer:
Type was saved as Float like in the template, which corresponds to DOUBLE PRECISION in PostgreSQL.
GraphQL returns money amount in Float type.
But in the calculations cents were used because float numbers can cause a rounding errors.
For example 0.1 + 0.2 can be 0.30000000000000004. Numbers like these would be seen in the output for queries if we leave it like that.
And (10 + 20) / 100 = 0.3 precisely. So this option was used.

In other option we can use Decimal for Prisma and NUMERIC for PostgreSQL.

## Primary keys and seed data

Chosen: `SERIAL` ids.

The question:
What happens on the first insert after the seed, and how you
handled it?

The answer:
On the first insert there would be an error, because id = 1 transaction already exists.
So there was another migration added '20261201132418_fix_sequences'.
So the function setval helps to find the MAX id and increase it by 1 after the insert operation.
Migration calls a function setval in three tables: 'users', 'accounts' and 'transactions'.

## Balance and available

Chosen: Single capture model

The question:
Which transactions count towards balance and towards available
(statuses, holds, parent_id), with an example from the data

The answer:
1) COMPLETED transaction affects balance and available.
Incoming transaction increases balance and available.
Outgoing transaction decreases balance and available.
2) FAILED transaction doesn't affect balance, it can close available HELD parent operation
3) Incoming HELD doesn't increase balance or available
4) HELD outgoing transaction decreases available, but doesn't affect balance
5) If COMPLETED or FAILED transaction has HELD parent - this COMPLETED or FAILED transaction closes the HELD operation.
This corresponds to single capture model and this model is used for another payment systems like Stripe

Example for single capture for transactions 23 and 24:
  (23, 101, 801, 80.00, 'HELD', NULL, '2026-03-06 10:00:00+00'),
  (24, 101, 801, 64.50, 'COMPLETED', 23, '2026-03-07 10:00:00+00'),
The first transaction is HELD. It decreases available by 80.
The second transaction is COMPLETED. It increases available by 15.50.
So the second transaction decreases balance by 64.50 closing the HELD 80.

## Monthly stats

The question:
How months are cut (time zone), what counts as income and
expense (own-account transfers, refunds, chargebacks), and what you do about
accounts in different currencies.

The answer:
1) For date UTC time zone is used as universal time zone
2) Only COMPLETED transactions were included as we gather statistics
3) Transactions between different accounts of the same user are not included.
Because income/expense is calculating for user, not for one account
4) Statistics is calculated for different currencies separately because there is no way now to transfer money from one currency to another.
Otherwise we should add currency rates to make these transactions possible.
5) Refunds decreases the amount for the createdAt datetime. So the statistics will not be recalculated for the past months.
Also refunds are calculated with the category that was in it's parent transaction.
If there are several parents - for refunds the category will be considered by the original parent transaction

## Mutations and concurrency

The question:
What stops two concurrent withdrawals or transfers from
overdrawing an account when the app runs in two replicas

The answer:
1) $transaction() combines check and withdrawal in one transaction
2) SELECT ... FOR UPDATE blocks the account until the transaction will be committed or rolled back
3) ORDER BY id blocks the account in the same order each time so there will be no deadlocks in the future (if there are two transfers between accounts)

## Nested data in GraphQL

The question:
How user -> accounts -> transactions / monthlyStats are loaded,
and what queries hit the database for the README query (without
transactions)

The answer:
Prisma makes queries
1) Get user by its name
2) Get users accounts
3) Get all user's accounts outgoing transactions
4) Get all user's accounts incoming transactions
Then UsersService calculates balance, available and monthlyStats.
Even if user doesn't load transactions Prisma loads it to calculate monthlyStats

## Database initialization

The question:
How and where migrations run, what happens when two replicas
start at the same time, and how you would make them run exactly once

The answer:
1) PostgreSQL becomes available
2) One container 'migrate' starts and executes migrations, then shuts down
3) After migrations two replicas start
Two replicas starts only after condition 'service_completed_successfully' in docker-compose.yml.
Prisma saves in table '_prisma_migrations' applied migrations. So it will not be executed again after the next launch.

## Dockerfile

The question:
What ends up in the final image and why; its size and start
time.

The answer:
The Dockerfile uses a multi-stage build with three stages:

1. Build: installs dependencies, generates Prisma Client and compiles TypeScript.
2. Production-deps: removes development dependencies.
3. Runtime: contains the compiled JavaScript and production dependencies.

The application runs as a non-root user on Node.js 24 Alpine.

The build stage is also used by the separate migration container, which requires Prisma CLI.

The application image size is about 799 MB.
The migration image size is about 913 MB.
The measured application startup time is approximately 1.5–1.7 seconds per replica.
Startup time was measured between 'docker inspect --format='{{.State.StartedAt}}' template-319-copy-app-1' time
and log 'Nest application successfully started'

## Template conventions

The question:
Which conventions from .claude/skills you kept, changed or
removed, and why.

The answer:

1. I chose a modular monolith because the wallet is a relatively small
   application. NestJS modules provide sufficient separation of
   responsibilities without the additional complexity of microservices
   and CQRS.

2. I used a multi-stage Docker build to reduce the final image size and
   separate development dependencies from production dependencies.

3. Database migrations are executed by a separate migration container.
   Both application replicas start after the migrations are completed.

4. I chose PostgreSQL row-level locks to ensure concurrency safety
   across multiple application replicas.

5. Balances are calculated from current transaction data. In-memory
   caching could lead to inconsistent balances across replicas.

6. Prisma Client is generated during the build to ensure that it
   corresponds to the current Prisma schema.

7. I use explicit GraphQL Int and Float types because monetary amounts
   can contain decimal values, while account IDs and transaction counts
   must be integers.

8. I kept Prisma include for loading related data because it provides
   a simple implementation and avoids individual database queries
   for each account.

9. I preserved existing migrations and created a separate migration
   to fix the database sequences.

## What I delegated

The question:
What you wrote or decided yourself, what you delegated to a
tool, and how you checked the result

The answer:
I used AI for code review, configuration examples, testing assistance and documentation.

1. AI helped define the `AccountWithTransactions` type based on the
   generated `Prisma.AccountGetPayload` type in
   `src/generated/prisma/models/Account.ts` (line 670), including the
   `incoming` and `outgoing` relations.

2. During the deposit mutation code review, AI suggested adding
   `!Number.isSafeInteger(Math.round(amount * 100))` to validate the safe
   representation of monetary amounts in cents.

3. During the transfer mutation code review, AI suggested adding
   `ORDER BY id` before `FOR UPDATE` to lock accounts in a consistent
   order and prevent deadlocks during concurrent transfers.

4. AI provided Dockerfile, Docker Compose and Makefile configuration
   examples that I used in the project and helped troubleshoot dependency
   installation timeouts during `npm ci`.

5. AI helped compare the conventions in `.claude/skills` with my
   implementation and prepare the corresponding documentation.

6. AI measured Docker image sizes and container startup times.

I made implementation decisions, wrote, edited and saved the project files, and executed the application build and database migrations myself.

I verified the results using GraphQL queries and mutations, concurrent withdrawal tests across two application replicas, and initialization of an empty database.