<div align="center">

<img width="100%" alt="Bank Ledger Backend banner" src="https://capsule-render.vercel.app/api?type=waving&color=0:14213D,100:0F7B5F&height=200&section=header&text=Bank%20Ledger%20Backend&fontColor=ffffff&fontSize=46&desc=Double-entry%20ledger%20%7C%20Idempotent%20transfers%20%7C%20MongoDB%20transactions&descSize=17&descAlignY=62&fontAlignY=38" />

[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A520.19-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com)
[![MongoDB](https://img.shields.io/badge/MongoDB-Replica%20Set-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com)
[![Mongoose](https://img.shields.io/badge/Mongoose-9-880000?style=for-the-badge&logo=mongoose&logoColor=white)](https://mongoosejs.com)
[![JWT](https://img.shields.io/badge/JWT-Auth-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)](https://jwt.io)
[![Gmail](https://img.shields.io/badge/Gmail-OAuth2-EA4335?style=for-the-badge&logo=gmail&logoColor=white)](https://nodemailer.com)

A REST backend that records money movement as immutable DEBIT and CREDIT entries<br>and derives every balance from that ledger.

[Quick start](#installation-and-setup) · [Architecture](#system-architecture) · [Database](#database-design) · [API](#api-reference) · [Security](#security-architecture) · [Limitations](#limitations-and-future-scope)

</div>

> [!WARNING]
> **This is a learning and portfolio project. Do not use it to handle real money.** Testing found issues that include missing ownership checks on transfers, a concurrent overdraft race and plaintext password logging. See [Known limitations](#limitations-and-future-scope).

> [!IMPORTANT]
> On case-sensitive file systems (Linux, most containers) the server does not start without a one-line workaround. See [step 3 of setup](#3-fix-the-file-name-case-on-linux).

---

## Table of Contents

- [Project Overview](#project-overview)
- [Technology Stack](#technology-stack)
- [Software Requirements Specification](#software-requirements-specification)
- [System Architecture](#system-architecture)
- [Database Design](#database-design)
- [Transaction Lifecycle](#transaction-lifecycle)
- [Sequence Diagrams](#sequence-diagrams)
- [Data Flow Diagrams](#data-flow-diagrams)
- [API Reference](#api-reference)
- [Security Architecture](#security-architecture)
- [Installation and Setup](#installation-and-setup)
- [Limitations and Future Scope](#limitations-and-future-scope)
- [Author](#author)

---

## Project Overview

Most simple banking demos keep a `balance` field and overwrite it. This project stores **no balance at all**. Each completed movement of money writes one transaction and two ledger entries, and a balance is computed on demand:

```text
balance = SUM(CREDIT entries) - SUM(DEBIT entries)
```

### Key features

| Capability | What the code does |
|---|---|
| Authentication | Register, login and logout with a 3-day JWT, sent as a cookie or Bearer token |
| Accounts | A user can open several accounts and list them |
| Ledger balance | MongoDB aggregation over ledger entries |
| Transfers | DEBIT and CREDIT written inside one MongoDB transaction |
| Initial funding | A system user issues money into any account |
| Idempotency | Unique `idempotencyKey` on every transaction |
| Ledger protection | Immutable fields and Mongoose hooks that block common updates and deletes |
| Token revocation | Blacklist collection with a 3-day TTL index |
| Email | Registration, login and transfer alerts through Gmail OAuth2 |

### Engineering highlights

- **Derived state:** there is no stored balance that can drift from the history.
- **Atomic writes:** a failed transfer leaves neither a transaction nor a half-posted ledger.
- **Database-enforced uniqueness:** the unique index rejects a duplicate key even when two requests arrive together.
- **Self-expiring blacklist:** MongoDB removes revoked tokens after the JWTs they hold have expired.

---

## Technology Stack

<p>
  <img src="https://cdn.jsdelivr.net/npm/devicon@2.16.0/icons/javascript/javascript-original.svg" height="46" alt="JavaScript" />&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/npm/devicon@2.16.0/icons/nodejs/nodejs-original.svg" height="46" alt="Node.js" />&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/npm/devicon@2.16.0/icons/mongodb/mongodb-original.svg" height="46" alt="MongoDB" />&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/npm/devicon@2.16.0/icons/mongoose/mongoose-original.svg" height="46" alt="Mongoose" />
</p>

| Layer | Technology | Locked version |
|---|---|---|
| Runtime | Node.js (CommonJS) | 20.19 or newer |
| Web framework | Express | 5.3.0 |
| Database and ODM | MongoDB, Mongoose | Mongoose 9.13.4 |
| Authentication | jsonwebtoken | 9.0.3 |
| Password hashing | bcryptjs (cost 10) | 3.0.3 |
| Cookies | cookie-parser | 1.4.7 |
| Email | Nodemailer | 10.6.7 |
| Configuration | dotenv | 18.0.10 |

---

## Software Requirements Specification

### 1. Introduction

This specification describes the behavior of the backend **as implemented**. Gaps between intended and actual behavior are listed under [Limitations](#limitations-and-future-scope).

### 2. Purpose

To give developers, reviewers and testers one reference for what the system does, the rules it applies and how to verify them.

### 3. Project scope

**In scope:** user authentication, account creation and listing, balance calculation, system-issued funds, account-to-account transfers and email alerts.

**Out of scope (not implemented):** front end, withdrawals, currency conversion, statements, transaction history API, reversal, account freeze or close APIs, password reset.

### 4. Definitions and terminology

| Term | Meaning |
|---|---|
| Account | A container for ledger entries, owned by one user |
| Transaction | A record of one movement from `fromAccount` to `toAccount` |
| Ledger entry | An immutable DEBIT (money out) or CREDIT (money in) line |
| Idempotency key | Client-chosen unique string that identifies one intended transaction |
| System user | A user whose `systemUser` flag is `true`; may issue funds |
| Atomicity | All writes in a unit succeed, or none do |
| TTL index | MongoDB index that deletes documents after a set age |

### 5. Overall system description

A single Node.js process serves a JSON API on port 3000. It stores data in MongoDB and sends email through Gmail. It has no other services.

### 6. User classes and actors

| Actor | Description |
|---|---|
| Visitor | Can register and log in |
| Authenticated user | Can create and list accounts, read own balances, request transfers, log out |
| System user | Has all user abilities and can issue initial funds |
| MongoDB | Persists data and provides transactions |
| Gmail | Delivers notification email |

### 7. Functional requirements

| ID | Requirement |
|---|---|
| FR-001 | The system shall register a user with email, name and password |
| FR-002 | The system shall reject registration of an existing email |
| FR-003 | The system shall authenticate a user and issue a JWT valid for 3 days |
| FR-004 | The system shall set the JWT in a `token` cookie and return it in the body |
| FR-005 | The system shall log out by clearing the cookie and blacklisting the token |
| FR-006 | The system shall reject missing, invalid, expired or blacklisted tokens on protected routes |
| FR-007 | The system shall create an account for the authenticated user |
| FR-008 | The system shall list the authenticated user's accounts |
| FR-009 | The system shall return the balance of an account only to its owner |
| FR-010 | The system shall transfer an amount between two ACTIVE accounts |
| FR-011 | The system shall reject a transfer that exceeds the sender's balance at check time |
| FR-012 | The system shall write one DEBIT and one CREDIT entry per completed transaction |
| FR-013 | The system shall not record a second transaction for a used idempotency key |
| FR-014 | The system shall let only a system user issue initial funds |
| FR-015 | The system shall email users on registration, login and successful transfer |

### 8. Non-functional requirements

| ID | Category | Requirement | How it is met |
|---|---|---|---|
| NFR-001 | Consistency | Transaction and ledger writes are atomic | MongoDB session transaction |
| NFR-002 | Integrity | Ledger entries resist modification | Immutable fields and query hooks |
| NFR-003 | Security | Passwords are stored hashed | bcrypt, cost 10 |
| NFR-004 | Security | Secrets stay outside source control | `.env` is in `.gitignore` |
| NFR-005 | Resilience | Email failure does not fail a request | Send errors are caught and logged |
| NFR-006 | Maintainability | Concerns are separated | Routes, middleware, controllers, models, services |
| NFR-007 | Storage hygiene | Revoked tokens are purged | TTL index |

No latency, throughput or availability targets are defined, and no load tests exist.

### 9. Business rules

| ID | Rule |
|---|---|
| BR-001 | Balance equals total credits minus total debits; an empty ledger is `0` |
| BR-002 | New accounts start `ACTIVE` with currency `INR` |
| BR-003 | Emails are stored trimmed and lowercased, and must be unique |
| BR-004 | Passwords have at least 6 characters |
| BR-005 | A transaction amount cannot be negative, and `0` is rejected as missing |
| BR-006 | Idempotency keys are unique across all users |
| BR-007 | Initial funding has no balance check, so the system account balance goes negative |
| BR-008 | `systemUser` cannot be changed through Mongoose after creation, and no API sets it |

### 10. System constraints

- MongoDB must run as a **replica set** or sharded cluster, because transactions require it.
- The port is fixed at `3000`. A `PORT` variable is ignored.
- Amounts are JavaScript `Number` values (floating point).
- The transfer handler includes an **artificial 15-second delay** between the DEBIT and CREDIT writes.

### 11. External interface requirements

| Interface | Detail |
|---|---|
| Client | HTTP with JSON bodies; no UI |
| Database | MongoDB connection string in `MONGO_URI` |
| Email | Gmail SMTP through Nodemailer with OAuth2 |

### 12. Security requirements

| ID | Requirement |
|---|---|
| SEC-001 | Protected routes shall require a valid, non-revoked JWT |
| SEC-002 | Password hashes and `systemUser` shall be excluded from queries by default |
| SEC-003 | Initial funding shall return `403` to ordinary users |
| SEC-004 | A user shall be able to debit only their own accounts (**not yet met**) |
| SEC-005 | Credentials shall never be logged (**not yet met**) |

### 13. Database requirements

| ID | Requirement |
|---|---|
| DB-001 | `users.email` shall be unique |
| DB-002 | `transactions.idempotencyKey` shall be unique |
| DB-003 | `tokenblacklists.token` shall be unique and expire after 3 days |
| DB-004 | Every ledger entry shall reference one account and one transaction |

### 14. Assumptions and dependencies

- MongoDB is reachable at startup; otherwise the process exits.
- Gmail OAuth2 credentials are valid if email delivery is wanted.
- An operator promotes one user to system user directly in the database, and that user opens an account.

### 15. Acceptance criteria

Results come from a local run against a MongoDB 8.0 replica set, with the [file-name workaround](#3-fix-the-file-name-case-on-linux) applied and email unreachable.

| ID | Criterion | Result |
|---|---|:---:|
| AC-001 | Duplicate email (any letter case) returns `422` | ✅ |
| AC-002 | Missing token returns `401` | ✅ |
| AC-003 | Ordinary user calling initial funds gets `403` | ✅ |
| AC-004 | Funding 1000 makes the receiver 1000 and the system account -1000 | ✅ |
| AC-005 | Another user's balance request returns `404` | ✅ |
| AC-006 | Overdraft by a single request returns `400` | ✅ |
| AC-007 | Repeating a completed key returns `200` without new entries | ✅ |
| AC-008 | A blacklisted token returns `401` | ✅ |
| AC-009 | Two concurrent transfers cannot overdraw an account | ❌ |
| AC-010 | A user cannot debit another user's account | ❌ |

These were manual checks. The repository has no automated test suite.

### 16. Limitations and future scope

See [Limitations and Future Scope](#limitations-and-future-scope).

---

## System Architecture

A layered monolith: one Express application, one database, one email provider.

### High-level view

```mermaid
flowchart LR
    C["Client<br/>curl, Postman, web app"] -->|"HTTP + JSON"| APP
    subgraph APP["Node.js + Express, port 3000"]
        R["Routes"] --> M["Auth middleware"]
        R --> CT["Controllers"]
        M --> CT
        CT --> MD["Mongoose models"]
        M --> MD
        CT --> ES["Email service"]
    end
    MD --> DB[("MongoDB<br/>replica set")]
    ES -->|"OAuth2"| G["Gmail"]
```

| Component | Files | Responsibility |
|---|---|---|
| Entry point | `server.js` | Loads `.env`, connects to MongoDB, listens |
| App | `src/app.js` | Registers JSON and cookie parsers, mounts routers |
| Routes | `src/routes/` | Map URLs to middleware and controllers |
| Middleware | `src/middlewares/auth.middleware.js` | Token checks and system-user authorization |
| Controllers | `src/controllers/` | Validation and business logic |
| Models | `src/models/` | Schemas, hooks, password and balance methods |
| Service | `src/services/email.service.js` | Email templates and delivery |

Business logic lives in the controllers. The only service module is email.

### Express request lifecycle

```mermaid
flowchart TD
    A["Request"] --> B["express.json()"]
    B --> C["cookieParser()"]
    C --> D{"Route matched?"}
    D -->|No| N["404 default page"]
    D -->|Yes| E{"Protected?"}
    E -->|No| H["Controller"]
    E -->|Yes| F["authMiddleware or<br/>authSystemUserMiddleware"]
    F -->|Rejected| X["401 or 403 JSON"]
    F -->|Accepted| H
    H --> I["Models and MongoDB"]
    I --> J["JSON response"]
```

`POST /api/auth/logout` has no middleware. Its controller reads the token itself.

### Authentication and authorization

```mermaid
flowchart TD
    A["Token from cookie,<br/>else Authorization header"] --> B{"Present?"}
    B -->|No| E1["401 token is missing"]
    B -->|Yes| C{"Blacklisted?"}
    C -->|Yes| E2["401 token is invalid"]
    C -->|No| D{"jwt.verify passes?"}
    D -->|No| E2
    D -->|Yes| U["Load user"]
    U --> S{"Route needs system user?"}
    S -->|No| OK["req.user set, next()"]
    S -->|Yes| T{"systemUser true?"}
    T -->|No| E3["403 Forbidden"]
    T -->|Yes| OK
```

### Error handling

There is no custom error middleware. Three behaviors exist:

```mermaid
flowchart LR
    A["Error"] --> B{"Where?"}
    B -->|"Expected check"| C["Controller returns JSON<br/>400, 401, 403, 404, 422"]
    B -->|"Transfer write block"| D["try/catch returns JSON 500<br/>with error message"]
    B -->|"Anything else thrown"| E["Express 5 default handler<br/>HTML error page"]
```

The default handler includes stack traces unless `NODE_ENV=production`.

### Project structure

```text
Bank-Ledger-Backend/
├── server.js
├── package.json
└── src/
    ├── app.js
    ├── config/db.js
    ├── controllers/    auth, account, transaction
    ├── middlewares/    auth.middleware.js
    ├── models/         user, account, transaction, ledger, blackList
    ├── routes/         auth, account, transaction
    └── services/       email.service.js
```

---

## Database Design

### Entity relationship diagram

```mermaid
erDiagram
    USER ||--o{ ACCOUNT : owns
    ACCOUNT ||--o{ TRANSACTION : "sends (fromAccount)"
    ACCOUNT ||--o{ TRANSACTION : "receives (toAccount)"
    ACCOUNT ||--o{ LEDGER : accumulates
    TRANSACTION ||--o{ LEDGER : "posts (two in app flow)"

    USER {
        ObjectId _id PK
        string email UK "required, lowercase, trimmed"
        string name "required"
        string password "required, hashed, hidden"
        boolean systemUser "default false, immutable, hidden"
        date createdAt
        date updatedAt
    }
    ACCOUNT {
        ObjectId _id PK
        ObjectId user FK "required, indexed"
        string status "ACTIVE, FROZEN, CLOSED"
        string currency "default INR"
        date createdAt
        date updatedAt
    }
    TRANSACTION {
        ObjectId _id PK
        ObjectId fromAccount FK "required, indexed"
        ObjectId toAccount FK "required, indexed"
        number amount "required, min 0"
        string status "default PENDING"
        string idempotencyKey UK "required"
        date createdAt
        date updatedAt
    }
    LEDGER {
        ObjectId _id PK
        ObjectId account FK "required, immutable"
        ObjectId transaction FK "required, immutable"
        number amount "required, immutable"
        string type "DEBIT or CREDIT, immutable"
    }
    TOKENBLACKLIST {
        ObjectId _id PK
        string token UK "required"
        date createdAt "TTL 3 days"
        date updatedAt
    }
```

`FK` marks a Mongoose `ref`. MongoDB does **not** enforce referential integrity.

### Relationships

| Relationship | Cardinality | Notes |
|---|---|---|
| User → Account | 1 to 0..n | A user may have no account |
| Account → Transaction (as sender) | 1 to 0..n | Via `fromAccount` |
| Account → Transaction (as receiver) | 1 to 0..n | Via `toAccount` |
| Account → Ledger | 1 to 0..n | Source of the balance |
| Transaction → Ledger | 1 to 2 by application logic | The schema does not enforce two |

There are no one-to-one relationships. `TokenBlacklist` is standalone.

### Entity responsibilities

| Entity | Responsibility |
|---|---|
| **User** | Identity, credentials and the system-user flag |
| **Account** | Ownership, status and currency; provides `getBalance()` |
| **Transaction** | The intent and outcome of one movement; holds the idempotency key |
| **Ledger** | The permanent record of each side of a movement; has no timestamps |
| **TokenBlacklist** | Revoked JWTs |

### Indexes and constraints

| Collection | Index | Type |
|---|---|---|
| `users` | `email` | Unique |
| `accounts` | `user` | Single field |
| `accounts` | `user, status` | Compound |
| `transactions` | `fromAccount`, `toAccount` | Single field each |
| `transactions` | `idempotencyKey` | Unique |
| `ledgers` | `account`, `transaction` | Single field each |
| `tokenblacklists` | `token` | Unique |
| `tokenblacklists` | `createdAt` | TTL, 259200 seconds |

---

## Transaction Lifecycle

### Initial fund allocation

```mermaid
flowchart TD
    A["POST /api/transaction/system/initial-funds"] --> B{"System user?"}
    B -->|No| B1["401 or 403"]
    B -->|Yes| C{"toAccount, amount,<br/>idempotencyKey present?"}
    C -->|No| C1["400"]
    C -->|Yes| D{"Receiver and system<br/>accounts exist?"}
    D -->|No| D1["400"]
    D -->|Yes| E["Start session transaction"]
    E --> F["DEBIT system account"]
    F --> G["CREDIT receiver"]
    G --> H["Save transaction as COMPLETED"]
    H --> I["Commit, 201"]
```

This path has no balance check, status check or idempotency pre-check. A reused key fails on the unique index at save time and returns `500`; nothing is committed.

### Account-to-account transfer: validation

```mermaid
flowchart TD
    A["POST /api/transaction"] --> B{"All four fields?"}
    B -->|No| B1["400"]
    B -->|Yes| C{"Both accounts exist?"}
    C -->|No| C1["400"]
    C -->|Yes| D{"Key already used?"}
    D -->|Yes| D1["Reply from stored status"]
    D -->|No| E{"Both ACTIVE?"}
    E -->|No| E1["400"]
    E -->|Yes| F{"Sender balance<br/>covers amount?"}
    F -->|No| F1["400"]
    F -->|Yes| G["Atomic write"]
```

### Account-to-account transfer: atomic write

```mermaid
flowchart TD
    S["startSession, startTransaction"] --> T["Create transaction: PENDING"]
    T --> D["Create DEBIT on sender"]
    D --> W["Wait 15 s (artificial)"]
    W --> C["Create CREDIT on receiver"]
    C --> U["Set status COMPLETED"]
    U --> K["commitTransaction"]
    K --> E["Send email"]
    E --> R["201"]
    T & D & C & U & K -.->|"error"| X["500, never committed"]
```

### How money moves

A user with account **A** (balance 1000) sends 100 to account **B** (balance 0):

```mermaid
flowchart LR
    T["Transaction T1<br/>A to B, 100"] --> D["Ledger: DEBIT 100<br/>account A"]
    T --> C["Ledger: CREDIT 100<br/>account B"]
    D --> BA["A = 1000 - 100 = 900"]
    C --> BB["B = 100 - 0 = 100"]
```

Nothing is "moved" on the account documents. Only new ledger rows are added, and `getBalance()` aggregates them:

```js
[
  { $match: { account: this._id } },
  { $group: {
      _id: null,
      totalDebit:  { $sum: { $cond: [{ $eq: ["$type", "DEBIT"] },  "$amount", 0] } },
      totalCredit: { $sum: { $cond: [{ $eq: ["$type", "CREDIT"] }, "$amount", 0] } }
  } },
  { $project: { _id: 0, balance: { $subtract: ["$totalCredit", "$totalDebit"] } } }
]
```

### Status transitions

```mermaid
stateDiagram-v2
    [*] --> PENDING : created inside session
    PENDING --> COMPLETED : commit
    PENDING --> [*] : not committed, document discarded
    COMPLETED --> [*]
```

`FAILED` and `REVERSED` exist in the schema, but **no code assigns them**. `PENDING` is never visible outside its own database transaction.

> [!NOTE]
> The `201` response of a transfer shows `"status": "PENDING"` although the stored document is `COMPLETED`. The returned object is not refreshed after the update.

### Idempotency and duplicate prevention

```mermaid
flowchart TD
    A["Request with idempotencyKey"] --> B{"Transaction with this key?"}
    B -->|No| N["Process. Unique index<br/>guards the insert"]
    B -->|COMPLETED| C["200 Already Processed"]
    B -->|PENDING| P["200 Still processing"]
    B -->|FAILED or REVERSED| F["500"]
```

The `PENDING`, `FAILED` and `REVERSED` branches are coded but not reachable through the current write paths. When two requests with the same new key arrive together, one succeeds and the other gets `500`. Retrying it then returns `200`.

### Sessions, commit and rollback

| Step | Behavior |
|---|---|
| `startTransaction` | Writes are invisible to other operations until commit |
| `commitTransaction` | Transaction and both ledger entries become visible together |
| Rollback | No explicit `abortTransaction` call. MongoDB discards a failed or abandoned transaction, at the latest when its lifetime limit expires (60 s by default) |

### Failure scenarios

| Scenario | Response | Data written |
|---|---|---|
| Insufficient balance | `400` | None |
| Inactive account | `400` | None |
| Negative amount (transfer) | `500` JSON | None |
| Negative amount (initial funds) | `500` HTML | None |
| Concurrent same key | `500` for the loser | One transaction |
| Error or crash before commit | `500` or dropped connection | None |
| Email fails after commit | `201` | Committed |
| Concurrent transfers, different keys | Both can return `201` | ⚠️ Both committed, balance can go negative |

---

## Sequence Diagrams

### User registration

```mermaid
sequenceDiagram
    actor C as Client
    participant A as Auth controller
    participant U as User model
    participant DB as MongoDB
    participant E as Email service
    C->>A: POST /api/auth/register
    A->>U: findOne(email)
    U->>DB: query
    alt email exists
        A-->>C: 422
    else new user
        A->>U: create(email, password, name)
        U->>U: pre-save bcrypt hash
        U->>DB: insert
        A->>A: jwt.sign, expires in 3d
        A-->>C: 201 user, token, cookie
        A->>E: sendRegistrationEmail
    end
```

### User login

```mermaid
sequenceDiagram
    actor C as Client
    participant A as Auth controller
    participant U as User model
    participant E as Email service
    C->>A: POST /api/auth/login
    A->>U: findOne(email) with password
    U-->>A: user or null
    A->>U: comparePassword
    alt unknown email or wrong password
        A-->>C: 401
    else valid
        A-->>C: 200 user, token, cookie
        A->>E: sendLoginEmail
    end
```

### JWT authentication

```mermaid
sequenceDiagram
    actor C as Client
    participant M as Auth middleware
    participant B as Blacklist model
    participant U as User model
    participant H as Controller
    C->>M: request with token
    M->>B: findOne(token)
    alt revoked
        M-->>C: 401
    else not revoked
        M->>M: jwt.verify
        alt invalid or expired
            M-->>C: 401
        else valid
            M->>U: findById(userId)
            M->>H: req.user, next()
            H-->>C: response
        end
    end
```

### Logout and token blacklisting

```mermaid
sequenceDiagram
    actor C as Client
    participant A as Auth controller
    participant B as Blacklist model
    C->>A: POST /api/auth/logout
    alt no token
        A-->>C: 400
    else token present
        A->>A: clearCookie
        A->>B: create(token)
        A-->>C: 200
    end
    Note over B: TTL index removes the entry after 3 days
```

### Account creation

```mermaid
sequenceDiagram
    actor C as Client
    participant M as Auth middleware
    participant A as Account controller
    participant DB as Account model
    C->>M: POST /api/accounts
    M->>A: req.user
    A->>DB: create(user)
    DB-->>A: ACTIVE, INR account
    A-->>C: 201
```

### Initial fund allocation

```mermaid
sequenceDiagram
    actor S as System user
    participant M as System middleware
    participant T as Transaction controller
    participant DB as MongoDB
    S->>M: POST initial-funds
    M->>T: systemUser verified
    T->>DB: find receiver and system accounts
    T->>DB: startTransaction
    T->>DB: insert DEBIT (system)
    T->>DB: insert CREDIT (receiver)
    T->>DB: save transaction COMPLETED
    T->>DB: commitTransaction
    T-->>S: 201
```

### Fund transfer

```mermaid
sequenceDiagram
    actor C as Client
    participant M as Auth middleware
    participant T as Transaction controller
    participant DB as MongoDB
    participant E as Email service
    C->>M: POST /api/transaction
    M->>T: req.user
    T->>DB: find both accounts
    T->>DB: find idempotencyKey
    T->>DB: aggregate sender ledger
    T->>DB: startTransaction
    T->>DB: insert transaction PENDING
    T->>DB: insert DEBIT
    Note over T: 15 s artificial delay
    T->>DB: insert CREDIT
    T->>DB: update to COMPLETED
    T->>DB: commitTransaction
    T->>E: sendTransactionEmail
    E-->>T: sent or error logged
    T-->>C: 201
```

### Balance calculation

```mermaid
sequenceDiagram
    actor C as Client
    participant M as Auth middleware
    participant A as Account controller
    participant AM as Account model
    participant L as Ledger model
    C->>M: GET /api/accounts/balance/:accountID
    M->>A: req.user
    A->>AM: findOne(id, owner)
    alt not found or not owner
        A-->>C: 404
    else owned
        A->>AM: getBalance()
        AM->>L: aggregate
        L-->>AM: credits minus debits
        A-->>C: 200 accountID, balance
    end
```

---

## Data Flow Diagrams

Rectangles are external actors, rounded shapes are processes and cylinders are data stores.

### Level 0: context

```mermaid
flowchart LR
    U["User"] -->|"credentials, account and<br/>transfer requests"| S(["0. Bank Ledger Backend"])
    S -->|"token, accounts, balances, results"| U
    SU["System user"] -->|"funding request"| S
    S -->|"funding result"| SU
    S -->|"notifications"| G["Gmail"]
```

### Level 1: identity

```mermaid
flowchart LR
    U["User"] -->|"email, name, password"| P1(["1. Register and login"])
    P1 -->|"user record, password hash"| D1[("D1 Users")]
    D1 -->|"stored hash"| P1
    P1 -->|"JWT"| U
    P1 -->|"email address, name"| G["Gmail"]
    U -->|"JWT"| P2(["2. Authenticate and logout"])
    P2 <-->|"revoked tokens"| D2[("D2 Token blacklist")]
    D1 -->|"identity, systemUser"| P2
    P2 -->|"authenticated user"| OUT(["Processes 3 to 6"])
```

### Level 1: accounts and balances

```mermaid
flowchart LR
    U["User"] -->|"account request"| P3(["3. Manage accounts"])
    P3 <--> D3[("D3 Accounts")]
    U -->|"account ID"| P4(["4. Calculate balance"])
    D3 -->|"ownership"| P4
    D5[("D5 Ledger")] -->|"entries"| P4
    P4 -->|"balance"| U
```

### Level 1: transfers

```mermaid
flowchart LR
    U["User"] -->|"transfer details, key"| P5(["5. Transfer funds"])
    D3[("D3 Accounts")] -->|"status"| P5
    P5 <-->|"record, key"| D4[("D4 Transactions")]
    D5[("D5 Ledger")] -->|"sender entries"| P5
    P5 -->|"DEBIT, CREDIT"| D5
    P5 -->|"alert"| G["Gmail"]
```

### Level 1: initial funding

```mermaid
flowchart LR
    SU["System user"] -->|"funding details, key"| P6(["6. Issue initial funds"])
    D3[("D3 Accounts")] -->|"account IDs"| P6
    P6 -->|"COMPLETED record"| D4[("D4 Transactions")]
    P6 -->|"DEBIT, CREDIT"| D5[("D5 Ledger")]
```

---

## API Reference

**Base URL:** `http://localhost:3000`

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | None | Create a user |
| `POST` | `/api/auth/login` | None | Get a token |
| `POST` | `/api/auth/logout` | Token | Revoke the token |
| `POST` | `/api/accounts` | User | Open an account |
| `GET` | `/api/accounts` | User | List own accounts |
| `GET` | `/api/accounts/balance/:accountID` | User | Read own balance |
| `POST` | `/api/transaction` | User | Transfer funds |
| `POST` | `/api/transaction/system/initial-funds` | System user | Issue funds |

**Headers**

```http
Content-Type: application/json
Authorization: Bearer <token>
```

The `token` cookie works instead of `Authorization`, and takes precedence when both are sent.

**Common errors on protected routes**

```json
{ "message": "Unauthorized access, token is missing" }
```

```json
{ "message": "Unauthorized access, token is invalid" }
```

Both use status `401`. Unhandled errors return `500` as an **HTML** page, not JSON.

<details>
<summary><b>POST /api/auth/register</b></summary>

No path or query parameters.

| Body field | Type | Required | Rules |
|---|---|:---:|---|
| `email` | string | Yes | Valid format, unique |
| `name` | string | Yes | |
| `password` | string | Yes | At least 6 characters |

```json
{ "email": "asha@example.com", "name": "Asha", "password": "example-password" }
```

**201** (also sets the `token` cookie)

```json
{
  "user": { "_id": "<userId>", "email": "asha@example.com", "name": "Asha" },
  "token": "<jwt>"
}
```

**422**

```json
{ "message": "User already exists with email", "status": "failed" }
```

**500** (HTML) for missing or invalid fields.

</details>

<details>
<summary><b>POST /api/auth/login</b></summary>

Body: `email` (string), `password` (string).

```json
{ "email": "asha@example.com", "password": "example-password" }
```

**200** has the same shape as registration and sets the cookie.

**401**

```json
{ "message": "email or password is invalid" }
```

**500** (HTML) if the password is omitted for an existing email.

</details>

<details>
<summary><b>POST /api/auth/logout</b></summary>

No body. Send the token as a cookie or Bearer header. The token is not verified before it is blacklisted.

**200**

```json
{ "message": "User logged out successfully" }
```

**400**

```json
{ "message": "Token not found" }
```

**500** (HTML) if the token is already blacklisted.

</details>

<details>
<summary><b>POST /api/accounts</b></summary>

No parameters. Any body is ignored.

**201**

```json
{
  "account": {
    "_id": "<accountId>",
    "user": "<userId>",
    "status": "ACTIVE",
    "currency": "INR",
    "createdAt": "<ISO date>",
    "updatedAt": "<ISO date>",
    "__v": 0
  }
}
```

**401** as above.

</details>

<details>
<summary><b>GET /api/accounts</b></summary>

No parameters or body.

**200**

```json
{
  "accounts": [
    {
      "_id": "<accountId>",
      "user": "<userId>",
      "status": "ACTIVE",
      "currency": "INR",
      "createdAt": "<ISO date>",
      "updatedAt": "<ISO date>",
      "__v": 0
    }
  ]
}
```

**401** as above.

</details>

<details>
<summary><b>GET /api/accounts/balance/:accountID</b></summary>

| Path parameter | Description |
|---|---|
| `accountID` | ObjectId of an account you own |

**200**

```json
{ "accountID": "<accountId>", "balance": 900 }
```

**404**

```json
{ "message": "Account not found" }
```

**401** as above. **500** (HTML) for a malformed ID.

</details>

<details>
<summary><b>POST /api/transaction</b></summary>

| Body field | Type | Required |
|---|---|:---:|
| `fromAccount` | ObjectId string | Yes |
| `toAccount` | ObjectId string | Yes |
| `amount` | number, greater than 0 | Yes |
| `idempotencyKey` | unique string | Yes |

```json
{
  "fromAccount": "<accountId>",
  "toAccount": "<accountId>",
  "amount": 100,
  "idempotencyKey": "transfer-0001"
}
```

**201** (arrives after at least 15 seconds)

```json
{
  "message": "Transaction completed successfully",
  "transaction": {
    "fromAccount": "<accountId>",
    "toAccount": "<accountId>",
    "amount": 100,
    "idempotencyKey": "transfer-0001",
    "status": "PENDING",
    "_id": "<transactionId>",
    "createdAt": "<ISO date>",
    "updatedAt": "<ISO date>",
    "__v": 0
  }
}
```

**200**, key already completed

```json
{ "message": "Transaction Already Processed", "transaction": { "status": "COMPLETED" } }
```

(`transaction` is abbreviated here; the full document is returned.)

| Status | `message` |
|---|---|
| 200 | `Transaction is still processing` |
| 400 | `fromAccount, toAccount, amount and idempotencyKey are required` |
| 400 | `Inavlid fromAccount or toAccount` |
| 400 | `Both fromAccount and toAccount must be ACTIVE to process transaction` |
| 400 | `Insufficeint balance. Current balance is X. Requested amount is Y` |
| 500 | `Transaction Processing Failed` |
| 500 | `Transaction was reversed , Please retry` |
| 500 | `Transaction is pending due to some issue. Please retry after some time` (with `error`) |

Messages are copied from the source, including their spelling. A malformed account ID returns `500` HTML.

</details>

<details>
<summary><b>POST /api/transaction/system/initial-funds</b></summary>

| Body field | Type | Required |
|---|---|:---:|
| `toAccount` | ObjectId string | Yes |
| `amount` | number, greater than 0 | Yes |
| `idempotencyKey` | unique string | Yes |

The sender is an account owned by the system user.

```json
{ "toAccount": "<accountId>", "amount": 10000, "idempotencyKey": "fund-0001" }
```

**201**

```json
{
  "message": "Initial funds transaction completed successfully",
  "transaction": {
    "fromAccount": "<systemAccountId>",
    "toAccount": "<accountId>",
    "amount": 10000,
    "idempotencyKey": "fund-0001",
    "status": "COMPLETED",
    "_id": "<transactionId>",
    "createdAt": "<ISO date>",
    "updatedAt": "<ISO date>",
    "__v": 0
  }
}
```

| Status | `message` or cause |
|---|---|
| 400 | `toAccount, amount and idempotencyKey are required` |
| 400 | `Invalid toAccount` |
| 400 | `System user account not found` |
| 403 | `Forbidden access, user is not a system user` |
| 500 | HTML page: reused key, negative amount or malformed ID |

</details>

---

## Security Architecture

```mermaid
flowchart TD
    R["Request"] --> A["JWT signature and expiry"]
    R --> B["Blacklist lookup"]
    A --> C["Role check: systemUser"]
    B --> C
    C --> D["Input and balance checks"]
    D --> E["Atomic database transaction"]
    E --> F["Unique idempotency key"]
    E --> G["Immutable ledger"]
```

| Control | Implementation | Gap |
|---|---|---|
| **JWT** | Signed with `JWT_SECRET`, payload `userId`, 3-day expiry | Cookie lacks `httpOnly`, `secure` and `sameSite` |
| **Password hashing** | bcrypt cost 10 in a pre-save hook; hash hidden by default | `comparePassword` logs the plaintext password and hash |
| **Token blacklist** | Checked before JWT verification; TTL matches token lifetime | Logout accepts any string as a token |
| **System user** | Separate middleware returns `403` | Flag is set manually in the database |
| **Protected routes** | Account and transaction routes use middleware | No ownership check on `fromAccount` |
| **Ledger immutability** | `immutable: true` plus update and delete hooks | `replaceOne`, `bulkWrite` and direct database access bypass it |
| **Idempotency** | Unique index | Keys are global, and a match is not compared with the request |
| **Transaction safety** | MongoDB session transactions | Balance is checked outside the transaction |
| **Secrets** | Read from `.env`, which is git-ignored | No startup validation |

---

## Installation and Setup

### Prerequisites

- Node.js **20.19+** and npm
- Git
- MongoDB as a **replica set** (MongoDB Atlas works out of the box)
- Optional: Gmail OAuth2 credentials for email

### 1. Clone

```bash
git clone https://github.com/shubhamsharma0805/Bank-Ledger-Backend.git
cd Bank-Ledger-Backend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Fix the file-name case (on Linux)

The model file is `blackList.model.js`, but the code imports `blacklist.model`. Until that is fixed in the source, create a local copy:

```bash
cp src/models/blackList.model.js src/models/blacklist.model.js
```

This is not needed on the default, case-insensitive file systems of Windows and macOS.

### 4. Configure the environment

Create `.env` in the project root:

```env
MONGO_URI=mongodb://127.0.0.1:27017/bank-ledger?replicaSet=rs0
JWT_SECRET=replace_with_a_long_random_string

# Email (Gmail OAuth2)
EMAIL_USER=your_address@gmail.com
CLIENT_ID=your_google_client_id
CLIENT_SECRET=your_google_client_secret
REFRESH_TOKEN=your_google_refresh_token
```

Without valid email values the API still works and logs email errors.

### 5. Configure the database

For a local single-node replica set:

```bash
mkdir -p data
mongod --dbpath ./data --replSet rs0
# in a second terminal, once only
mongosh --eval "rs.initiate()"
```

Keep the `data` directory out of commits. For Atlas, use its connection string as `MONGO_URI`.

### 6. Run

```bash
npm run dev    # nodemon through npx
npm start      # plain node
```

### 7. Try it

**Create a system user and its account**

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"system@example.com","name":"System","password":"example-password"}'

mongosh "mongodb://127.0.0.1:27017/bank-ledger?replicaSet=rs0" --eval \
  'db.users.updateOne({email:"system@example.com"},{$set:{systemUser:true}})'

curl -X POST http://localhost:3000/api/accounts \
  -H "Authorization: Bearer $SYSTEM_TOKEN"
```

Set `SYSTEM_TOKEN` to the `token` returned by registration.

**Create a normal user and account** the same way with another email, then save `USER_TOKEN` and `ACCOUNT_ID`.

**Fund and check the account**

```bash
curl -X POST http://localhost:3000/api/transaction/system/initial-funds \
  -H "Authorization: Bearer $SYSTEM_TOKEN" -H "Content-Type: application/json" \
  -d "{\"toAccount\":\"$ACCOUNT_ID\",\"amount\":10000,\"idempotencyKey\":\"fund-0001\"}"

curl http://localhost:3000/api/accounts/balance/$ACCOUNT_ID \
  -H "Authorization: Bearer $USER_TOKEN"
```

**Transfer** (needs a second account ID)

```bash
curl -X POST http://localhost:3000/api/transaction \
  -H "Authorization: Bearer $USER_TOKEN" -H "Content-Type: application/json" \
  -d "{\"fromAccount\":\"$ACCOUNT_ID\",\"toAccount\":\"$OTHER_ACCOUNT_ID\",\"amount\":100,\"idempotencyKey\":\"transfer-0001\"}"
```

---

## Limitations and Future Scope

### Known limitations

| Priority | Limitation | Suggested fix |
|---|---|---|
| 🔴 Critical | Transfers do not verify that the caller owns `fromAccount` | Query by `_id` and `user: req.user._id` |
| 🔴 Critical | Concurrent transfers can overdraw an account | Check the balance inside the transaction and write to the sender account document to force a conflict |
| 🔴 Critical | Passwords and hashes are printed to logs | Remove the `console.log` in `comparePassword` |
| 🟠 High | Server fails to start on case-sensitive systems | Rename the model file or fix both imports |
| 🟠 High | Cookie has no security flags; no rate limiting | Set `httpOnly`, `secure`, `sameSite`; add a limiter |
| 🟠 High | 15-second delay in every transfer | Remove the test delay |
| 🟡 Medium | No central error handler; inconsistent `500` responses | Add JSON error middleware and input validation |
| 🟡 Medium | Sessions are not aborted or ended on failure | Use `session.withTransaction()` and `finally` |
| 🟡 Medium | Transfer response reports `PENDING` | Return the updated document |
| 🟡 Medium | Floating-point money | Store integer minor units |
| 🟡 Medium | Self-transfers are accepted; currencies are not compared | Validate both |
| 🟡 Medium | Initial funding ignores account status | Require `ACTIVE` |
| 🟢 Low | Emails show `$` although accounts default to `INR` | Format from account currency |
| 🟢 Low | Re-saving an existing user without a password change throws | Use `return` instead of `return next()` |
| 🟢 Low | `sendTransactionFailureEmail` is never called | Wire it into the failure path |

### Future scope

- Transaction history and account statements
- Reversal and reconciliation workflows that use `REVERSED` and `FAILED`
- Account freeze and close endpoints
- Automated tests and CI
- OpenAPI (Swagger) documentation
- Email dispatch through a background queue

---

## Author

**Shubham Sharma**<br>
B.Tech, Artificial Intelligence and Data Science<br>
GitHub: [@shubhamsharma0805](https://github.com/shubhamsharma0805)

`package.json` declares the ISC license. The repository has no separate `LICENSE` file.

---

<div align="center">

If you find this project interesting, consider giving it a ⭐

</div>