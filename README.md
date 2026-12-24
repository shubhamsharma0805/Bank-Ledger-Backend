# Bank Ledger Backend

A bank-like backend application built with Node.js, Express.js, and MongoDB. This project handles user accounts, fund transfers, and transaction records using a ledger-based approach.

## Features

- **User Authentication:** Secure authentication using JWT.
- **Password Security:** Password hashing with bcrypt.
- **Account Management:** Create and manage bank accounts.
- **Fund Transfers:** Transfer funds between accounts using debit and credit ledger entries.
- **System Account:** Dedicated system user for initializing funds.
- **Transaction Tracking:** Maintain transaction statuses such as PENDING, COMPLETED, FAILED, and REVERSED.
- **Idempotency:** Use unique idempotency keys to prevent duplicate transactions.
- **Database Transactions:** Use MongoDB sessions to maintain consistency during transfers.
- **Email Notifications:** Send transaction-related emails using Nodemailer.
- **Immutable Ledger:** Prevent modification or deletion of ledger entries.

## Tech Stack

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| Express.js | REST API framework |
| MongoDB | Database |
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

### 2. Navigate to the project

```bash
cd Bank-Ledger-Backend
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file in the root directory and add your configuration:

```env
PORT=3000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

Add any additional environment variables required by your database connection and email service.

**Note:** Use the exact environment variable names expected by your application. Never commit your `.env` file or expose credentials.

### 5. Start the server

Development mode:

```bash
npm run dev
```

Production mode:

```bash
npm start
```

The server will run at:

```text
http://localhost:3000
```

## Transaction Flow

The fund transfer process follows these steps:

1. Validate the transaction request.
2. Check the idempotency key.
3. Verify sender and receiver accounts.
4. Check account status and available balance.
5. Create a transaction with PENDING status.
6. Create a DEBIT ledger entry for the sender.
7. Create a CREDIT ledger entry for the receiver.
8. Mark the transaction as COMPLETED.
9. Commit the MongoDB transaction.
10. Send an email notification.

## Initial Funds API

Initialize funds in a user account through the system account.

**Endpoint:**

```http
POST /api/transaction/system/initial-funds
```

**Request Body:**

```json
{
  "toAccount": "YOUR_ACCOUNT_ID",
  "amount": 10000,
  "idempotencyKey": "unique-uuid-value"
}
```

The request requires the appropriate system-user authentication.

## Database Design

The application uses three main models:

- **User:** Stores user information and authentication details.
- **Account:** Associates users with their bank accounts, including account status and currency.
- **Transaction:** Stores transfer details, account references, amount, status, and idempotency key.
- **Ledger:** Stores immutable debit and credit entries associated with transactions.

## Key Concepts

**Ledger-Based Accounting**

Instead of relying only on a stored balance, account activity is represented through debit and credit entries.

**Idempotency**

Unique idempotency keys help prevent the same transaction request from being processed multiple times.

**MongoDB Transactions**

Database sessions help ensure that related transaction and ledger operations are committed together or rolled back on failure.

## Future Improvements

- Transaction history and account statements.
- Balance enquiry APIs.
- Improved transaction validation and error handling.
- Role-based authorization.
- Automated testing.
- Rate limiting and additional security controls.

## Author

**Shubham Sharma**

B.Tech – Artificial Intelligence and Data Science

- GitHub: [@shubhamsharma0805](https://github.com/shubhamsharma0805)

---

If you find this project useful, consider giving the repository a ⭐.
