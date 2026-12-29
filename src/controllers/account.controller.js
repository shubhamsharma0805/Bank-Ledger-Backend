const jwt = require("jsonwebtoken");
const accountModel = require("../models/account.model");
const userModel = require("../models/user.model");

async function createAccountController(req,res) {
    
    const user = req.user;

    const account = await accountModel.create({
        user: user._id
    })

    res.status(201).json({
        account
    })

}

async function getUserAccountsController(req,res) {
    const accounts = await accountModel.find({
        user: req.user._id
    })
    res.status(200).json({
        accounts
    })
}

async function getAccountBalanceController(req,res){

    const { accountID } = req.params;

    // Enforce server-side security PIN verification before revealing any balance
    const userDoc = await userModel.findById(req.user._id).select("+balancePin");
    if (!userDoc?.balancePin) {
        return res.status(403).json({
            message: "Please set a security PIN before checking your balance.",
            code: "PIN_NOT_SET"
        });
    }

    const pinToken = req.headers["x-pin-token"];
    if (!pinToken) {
        return res.status(403).json({
            message: "Enter your security PIN to view balance.",
            code: "PIN_REQUIRED"
        });
    }

    try {
        const decoded = jwt.verify(pinToken, process.env.JWT_SECRET);
        if (
            decoded.purpose !== "pin_verified" ||
            String(decoded.userId) !== String(req.user._id)
        ) {
            return res.status(403).json({
                message: "Security PIN session is invalid. Please re-enter your PIN.",
                code: "PIN_REQUIRED"
            });
        }
    } catch {
        return res.status(403).json({
            message: "Security PIN session expired. Please re-enter your PIN.",
            code: "PIN_REQUIRED"
        });
    }

    const account = await accountModel.findOne({
        _id: accountID,
        user: req.user._id
    })

    if(!account){
        return res.status(404).json({
            message: "Account not found"
        })
    }

    const balance = await account.getBalance();

    return res.status(200).json({
        accountID: account._id,
        balance: balance
    })

}

module.exports = { 
    createAccountController,
    getUserAccountsController,
    getAccountBalanceController
}