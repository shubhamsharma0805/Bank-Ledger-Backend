# Bank Ledger Backend

A secure, ledger-based banking backend built using **Node.js, Express.js, and MongoDB**. This project simulates core banking operations such as account management, fund transfers, balance calculation, and transaction tracking while maintaining financial consistency and data integrity.

## Features

- **User Authentication:** JWT-based authentication.
- **Password Security:** Secure password hashing using bcrypt.
- **Account Management:** Create and manage user bank accounts.
- **Ledger-Based Balance:** Calculate account balances dynamically using debit and credit entries.
- **Fund Transfers:** Transfer funds between accounts with corresponding debit and credit ledger entries.
- **System Account:** Dedicated system account for initializing user funds.
- **Transaction Lifecycle:** Manage transaction states such as PENDING, COMPLETED, FAILED, and REVERSED.
- **Idempotency:** Prevent duplicate transactions using unique idempotency keys.
- **Atomic Database Transactions:** Use MongoDB sessions to ensure consistency across related database operations.
- **Email Notifications:** Send transaction-related notifications using Nodemailer.
- **Immutable Ledger:** Prevent modification or deletion of existing ledger entries to maintain financial records.

## Tech Stack

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| Express.js | REST API framework |
| MongoDB | NoSQL database |
| Mongoose | MongoDB object modeling |
| JWT | Authentication |
| bcryptjs | Password hashing |
| Nodemailer | Email notifications |
| dotenv | Environment configuration |

## Project Structure

```text
Bank-Ledger-Backend/
│
├── src/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middlewares/
│   └── services/
│
├── server.js
├── package.json
├── package-lock.json
└── .gitignore
```

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/shubhamsharma0805/Bank-Ledger-Backend.git
```

### 2. Navigate to the project directory

```bash
cd Bank-Ledger-Backend
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file in the root directory:

```env
PORT=3000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

Add other environment variables required by your email service and application configuration.

**Note:** Use the exact variable names expected by your source code. Never commit your `.env` file or expose sensitive credentials.

### 5. Start the application

Development mode:

```bash
npm run dev
```

Production mode:

```bash
npm start
```

The server will be available at:

```text
http://localhost:3000
```

## Transaction Flow

The fund transfer process follows a structured workflow:

1. Validate the incoming transaction request.
2. Check the idempotency key to prevent duplicate processing.
3. Verify sender and receiver accounts.
4. Validate account status and available balance.
5. Create a transaction with PENDING status.
6. Generate a DEBIT ledger entry for the sender.
7. Generate a CREDIT ledger entry for the receiver.
8. Update the transaction status to COMPLETED.
9. Commit the MongoDB transaction.
10. Trigger transaction-related email notifications.

Related database operations are handled using MongoDB sessions to maintain consistency.

## Initial Funds API

The system account can initialize funds in a user's account.

**Endpoint**

```http
POST /api/transaction/system/initial-funds
```

**Request Body**

```json
{
  "toAccount": "YOUR_ACCOUNT_ID",
  "amount": 10000,
  "idempotencyKey": "unique-uuid-value"
}
```

The endpoint requires appropriate system-user authentication.

## Database Design

The application uses four main models:

- **User:** Stores user information and authentication credentials.
- **Account:** Maintains user account details, account status, and currency.
- **Transaction:** Records transfer information, account references, amount, transaction status, and idempotency key.
- **Ledger:** Stores immutable DEBIT and CREDIT entries associated with transactions.

## Key Technical Concepts

**1. Ledger-Based Accounting**

Account balances are calculated using ledger entries rather than relying solely on a manually updated balance field.

```text
Account Balance = Total Credits - Total Debits
```

**2. Idempotency**

Every transaction request uses a unique idempotency key to prevent accidental duplicate transfers when clients retry requests.

**3. Atomicity with MongoDB Transactions**

MongoDB sessions ensure that related transaction and ledger operations succeed or roll back together, preventing partially completed transfers.

**4. Immutable Financial Records**

Ledger entries are protected against modification and deletion to preserve transaction history and maintain financial integrity.

## Future Improvements

- Transaction history and account statements.
- Automated test coverage.
- Enhanced role-based authorization.
- Rate limiting and security enhancements.
- Transaction reversal and reconciliation workflows.
- API documentation using Swagger.

## Author

**Shubham Sharma**

B.Tech – Artificial Intelligence and Data Science

- GitHub: [@shubhamsharma0805](https://github.com/shubhamsharma0805)

---

If you find this project interesting, consider giving the repository a ⭐ on GitHub!
