const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { transactionModel } = require("../models/transaction.model.js");
const ledgerModel = require("../models/ledger.model.js");
const accountModel = require("../models/account.model.js");
const userModel = require("../models/user.model.js");
const emailService = require("../services/email.service.js");
const accoutnModel = require("../models/account.model.js");

async function requirePinVerification(req, res) {
  const userDoc = await userModel.findById(req.user._id).select("+balancePin");
  if (!userDoc?.balancePin) {
    res.status(403).json({
      message: "Please set a UPI PIN before sending money.",
      code: "PIN_NOT_SET",
    });
    return false;
  }

  const pinToken = req.headers["x-pin-token"];
  if (!pinToken) {
    res.status(403).json({
      message: "Enter your UPI PIN to authorize this transfer.",
      code: "PIN_REQUIRED",
    });
    return false;
  }

  try {
    const decoded = jwt.verify(pinToken, process.env.JWT_SECRET);
    if (
      decoded.purpose !== "pin_verified" ||
      String(decoded.userId) !== String(req.user._id)
    ) {
      res.status(403).json({
        message: "UPI PIN verification is invalid. Please try again.",
        code: "PIN_REQUIRED",
      });
      return false;
    }
    return true;
  } catch {
    res.status(403).json({
      message: "UPI PIN session expired. Please enter your PIN again.",
      code: "PIN_REQUIRED",
    });
    return false;
  }
}

/**
 * - Create a new transaction
 * THE 10-STEP TRANSFER FLOW:
 * 1. Validate request
 * 2. Validate idempotency key
 * 3. Check account status
 * 4. Derive sender balance from ledger
 * 5. Create transaction (PENDING)
 * 6. Create DEBIT ledger entry
 * 7. Create CREDIT ledger entry
 * 8. Mark transaction COMPLETED
 * 9. Commit MongoDB session
 * 10. Send email notification
 */

async function createTransaction(req, res) {
  const pinOk = await requirePinVerification(req, res);
  if (!pinOk) return;

  /**
   * 1. Validate request
   */

  const { fromAccount, toAccount, amount, idempotencyKey } = req.body;

  if (!fromAccount || !toAccount || !amount || !idempotencyKey) {
    return res.status(400).json({
      message: "fromAccount, toAccount, amount and idempotencyKey are required",
    });
  }

  const fromUserAccount = await accoutnModel.findOne({
    _id: fromAccount,
  });
  const toUserAccount = await accoutnModel.findOne({
    _id: toAccount,
  });

  if (!fromUserAccount || !toUserAccount) {
    return res.status(400).json({
      message: "Inavlid fromAccount or toAccount",
    });
  }

  /*
   * 2. Validate idempotency key
   */

  const isTransactionAlreadyExists = await transactionModel.findOne({
    idempotencyKey: idempotencyKey,
  });

  if (isTransactionAlreadyExists) {
    if (isTransactionAlreadyExists.status === "COMPLETED") {
      return res.status(200).json({
        message: "Transaction Already Processed",
        transaction: isTransactionAlreadyExists,
      });
    }
    if (isTransactionAlreadyExists.status === "PENDING") {
      return res.status(200).json({
        message: "Transaction is still processing",
      });
    }
    if (isTransactionAlreadyExists.status === "FAILED") {
      return res.status(500).json({
        message: "Transaction Processing Failed",
      });
    }
    if (isTransactionAlreadyExists.status === "REVERSED") {
      return res.status(500).json({
        message: "Transaction was reversed , Please retry",
      });
    }
  }

  /**
   * 3. Check account status
   */

  if (
    fromUserAccount.status !== "ACTIVE" ||
    toUserAccount.status !== "ACTIVE"
  ) {
    return res.status(400).json({
      message:
        "Both fromAccount and toAccount must be ACTIVE to process transaction",
    });
  }

  /**
   * 4. Derive sender balance from ledger
   */
  const balance = await fromUserAccount.getBalance();

  if (balance < amount) {
    return res.status(400).json({
      message: `Insufficeint balance. Current balance is ${balance}. Requested amount is ${amount}`,
    });
  }

  /**
   * 5. Create transaction (PENDING)
   */
  let transaction;
  try {
    const session = await mongoose.startSession();
    session.startTransaction();

    transaction = (
      await transactionModel.create(
        [
          {
            fromAccount,
            toAccount,
            amount,
            idempotencyKey,
            status: "PENDING",
          },
        ],
        { session },
      )
    )[0];

    const debitLedgerEntry = await ledgerModel.create(
      [
        {
          account: fromAccount,
          amount: amount,
          transaction: transaction._id,
          type: "DEBIT",
        },
      ],
      { session },
    );

    // await (() => {
    //   return new Promise((resolve) => setTimeout(resolve, 15 * 1000));
    // })();

    const creditLedgerEntry = await ledgerModel.create(
      [
        {
          account: toAccount,
          amount: amount,
          transaction: transaction._id,
          type: "CREDIT",
        },
      ],
      { session },
    );

    await transactionModel.findOneAndUpdate(
      { _id: transaction.id },
      { status: "COMPLETED" },
      { session },
    );

    await session.commitTransaction();
    session.endSession();
  } catch (error) {
    return res.status(500).json({
      message:
        "Transaction is pending due to some issue. Please retry after some time",
      error: error.message,
    });
  }

  /**
   * 10. Send email notification
   */

  await emailService.sendTransactionEmail(
    req.user.email,
    req.user.name,
    amount,
    toAccount,
  );

  res.status(201).json({
    message: "Transaction completed successfully",
    transaction: transaction,
  });
}

async function createInitialFundsTransaction(req, res) {
  const pinOk = await requirePinVerification(req, res);
  if (!pinOk) return;

  const { toAccount, amount, idempotencyKey } = req.body;

  if (!toAccount || !amount || !idempotencyKey) {
    return res.status(400).json({
      message: "toAccount, amount and idempotencyKey are required",
    });
  }

  const toUserAccount = await accountModel.findOne({
    _id: toAccount,
  });

  if (!toUserAccount) {
    return res.status(400).json({
      message: "Invalid toAccount",
    });
  }

  const fromUserAccount = await accountModel.findOne({
    user: req.user._id,
  });

  if (!fromUserAccount) {
    return res.status(400).json({
      message: "System user account not found",
    });
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  const transaction = new transactionModel({
    fromAccount: fromUserAccount._id,
    toAccount,
    amount,
    idempotencyKey,
    status: "PENDING",
  });

  const debitLedgerEntry = await ledgerModel.create(
    [
      {
        account: fromUserAccount._id,
        amount: amount,
        transaction: transaction._id,
        type: "DEBIT",
      },
    ],
    { session },
  );

  const creditLedgerEntry = await ledgerModel.create(
    [
      {
        account: toAccount,
        amount: amount,
        transaction: transaction._id,
        type: "CREDIT",
      },
    ],
    { session },
  );

  transaction.status = "COMPLETED";
  await transaction.save({ session });

  await session.commitTransaction();
  session.endSession();

  return res.status(201).json({
    message: "Initial funds transaction completed successfully",
    transaction: transaction,
  });
}

async function getTransactionHistory(req, res) {
  const userAccounts = await accountModel
    .find({ user: req.user._id })
    .select("_id");

  const accountIds = userAccounts.map((a) => a._id);
  const ownedSet = new Set(accountIds.map((id) => String(id)));

  if (accountIds.length === 0) {
    return res.status(200).json({ transactions: [] });
  }

  const docs = await transactionModel
    .find({
      $or: [
        { fromAccount: { $in: accountIds } },
        { toAccount: { $in: accountIds } },
      ],
    })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate({
      path: "fromAccount",
      select: "_id status currency user",
      populate: { path: "user", select: "name email" },
    })
    .populate({
      path: "toAccount",
      select: "_id status currency user",
      populate: { path: "user", select: "name email" },
    });

  const transactions = docs.map((doc) => {
    const fromId = String(doc.fromAccount?._id || doc.fromAccount);
    const toId = String(doc.toAccount?._id || doc.toAccount);
    const ownsFrom = ownedSet.has(fromId);
    const ownsTo = ownedSet.has(toId);
    const direction =
      ownsFrom && ownsTo ? "SELF" : ownsFrom ? "DEBIT" : "CREDIT";

    return {
      _id: doc._id,
      fromAccount: fromId,
      toAccount: toId,
      fromUserName: doc.fromAccount?.user?.name || null,
      fromUserEmail: doc.fromAccount?.user?.email || null,
      toUserName: doc.toAccount?.user?.name || null,
      toUserEmail: doc.toAccount?.user?.email || null,
      amount: doc.amount,
      status: doc.status,
      direction,
      idempotencyKey: doc.idempotencyKey,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  });

  return res.status(200).json({ transactions });
}

module.exports = {
  createTransaction,
  createInitialFundsTransaction,
  getTransactionHistory,
};
