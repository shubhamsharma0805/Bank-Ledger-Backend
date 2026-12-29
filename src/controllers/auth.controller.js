const userModel = require("../models/user.model");
const jwt = require("jsonwebtoken");
const emailService = require("../services/email.service");
const tokenBlacklistModel = require("../models/blackList.model");

/**
 * - user register controller
 * - POST /api/auth/register
 */
async function userRegisterController(req, res) {
  const { email, name, password } = req.body;

  const isExists = await userModel.findOne({
    email: email,
  });

  if (isExists) {
    return res.status(422).json({
      message: "User already exists with email",
      status: "failed",
    });
  }

  const user = await userModel.create({
    email,
    password,
    name,
  });

  const token = jwt.sign(
    {
      userId: user._id,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "3d",
    },
  );

  res.cookie("token", token);

  res.status(201).json({
    user: {
      _id: user._id,
      email: user.email,
      name: user.name,
      systemUser: Boolean(user.systemUser),
      hasPin: false,
      pinLength: null,
    },
    token,
  });

  await emailService.sendRegistrationEmail(user.email, user.name);
}

/**
 * - user login controller
 * - POST /api/auth/login
 */

async function userLoginController(req, res) {
  const { email, password } = req.body;

  const user = await userModel
    .findOne({
      email,
    })
    .select("+password +systemUser +balancePin +pinLength");

  if (!user) {
    return res.status(401).json({
      message: "email or password is invalid",
    });
  }

  const isValidPassword = await user.comparePassword(password);

  if (!isValidPassword) {
    return res.status(401).json({
      message: "email or password is invalid",
    });
  }

  const token = jwt.sign(
    {
      userId: user._id,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "3d",
    },
  );

  res.cookie("token", token);

  res.status(200).json({
    user: {
      _id: user._id,
      email: user.email,
      name: user.name,
      systemUser: Boolean(user.systemUser),
      hasPin: Boolean(user.balancePin),
      pinLength: user.pinLength || null,
    },
    token,
  });

  await emailService.sendLoginEmail(user.email, user.name);
}

/**
 * - user logout controller
 * - POST /api/auth/logout
 * - protected route
 */

async function userLogoutController(req, res) {
  const token = req.cookies.token || req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(400).json({
      message: "Token not found",
    });
  }

  res.clearCookie("token")

  // Blacklist the token
  await tokenBlacklistModel.create({ 
    token:token 
    });
    res.status(200).json({
    message: "User logged out successfully",
  });
}

const PIN_REGEX = /^(\d{4}|\d{6})$/;
const MAX_PIN_ATTEMPTS = 5;
const PIN_LOCK_MS = 2 * 60 * 1000;
const PIN_TOKEN_TTL_SECONDS = 120;

function signPinToken(userId) {
  return jwt.sign(
    { userId: String(userId), purpose: "pin_verified" },
    process.env.JWT_SECRET,
    { expiresIn: PIN_TOKEN_TTL_SECONDS },
  );
}

/**
 * - GET /api/auth/pin/status
 * - Returns whether the logged-in user has configured a security PIN
 */
async function getPinStatusController(req, res) {
  const user = await userModel
    .findById(req.user._id)
    .select("+balancePin +pinLength +pinLockedUntil");

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  const isLocked =
    user.pinLockedUntil && new Date(user.pinLockedUntil).getTime() > Date.now();

  return res.status(200).json({
    hasPin: Boolean(user.balancePin),
    pinLength: user.pinLength || null,
    lockedUntil: isLocked ? user.pinLockedUntil : null,
  });
}

/**
 * - POST /api/auth/pin/set
 * - Sets a first-time PIN or updates an existing PIN (requires currentPin or currentPassword to change)
 */
async function setPinController(req, res) {
  const { pin, currentPin, currentPassword } = req.body || {};

  if (!pin || !PIN_REGEX.test(String(pin))) {
    return res.status(400).json({
      message: "UPI PIN must be exactly 4 or 6 digits.",
    });
  }

  const user = await userModel
    .findById(req.user._id)
    .select("+balancePin +pinLength +password +pinAttempts +pinLockedUntil");

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  if (user.balancePin) {
    let authorized = false;
    if (currentPin) {
      if (user.pinLockedUntil && new Date(user.pinLockedUntil).getTime() > Date.now()) {
        return res.status(429).json({
          message: "PIN is temporarily locked due to too many wrong attempts. Try again later or use your login password.",
          lockedUntil: user.pinLockedUntil,
        });
      }
      authorized = await user.comparePin(currentPin);
    } else if (currentPassword) {
      authorized = await user.comparePassword(currentPassword);
    } else {
      return res.status(400).json({
        message: "Enter your current PIN or login password to change your PIN.",
      });
    }

    if (!authorized) {
      return res.status(401).json({
        message: "Current PIN or password is incorrect.",
      });
    }
  }

  user.balancePin = String(pin);
  user.pinLength = String(pin).length;
  user.pinAttempts = 0;
  user.pinLockedUntil = null;
  await user.save();

  const pinToken = signPinToken(user._id);

  return res.status(200).json({
    message: "Security PIN saved successfully",
    hasPin: true,
    pinLength: user.pinLength,
    pinToken,
    expiresIn: PIN_TOKEN_TTL_SECONDS,
  });
}

/**
 * - POST /api/auth/pin/verify
 * - Verifies security PIN and issues a short-lived (2-minute) signed pinToken
 */
async function verifyPinController(req, res) {
  const { pin } = req.body || {};

  if (!pin || !PIN_REGEX.test(String(pin))) {
    return res.status(400).json({
      message: "Enter your 4 or 6 digit numeric UPI PIN.",
    });
  }

  const user = await userModel
    .findById(req.user._id)
    .select("+balancePin +pinLength +pinAttempts +pinLockedUntil");

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  if (!user.balancePin) {
    return res.status(403).json({
      message: "Please set a security PIN first.",
      code: "PIN_NOT_SET",
    });
  }

  const now = Date.now();
  if (user.pinLockedUntil && new Date(user.pinLockedUntil).getTime() > now) {
    const minsLeft = Math.max(
      1,
      Math.ceil((new Date(user.pinLockedUntil).getTime() - now) / 60000),
    );
    return res.status(429).json({
      message: `Too many wrong attempts. PIN is locked for ${minsLeft} minute${minsLeft === 1 ? "" : "s"}.`,
      lockedUntil: user.pinLockedUntil,
    });
  }

  const isMatch = await user.comparePin(pin);

  if (!isMatch) {
    const nextAttempts = (user.pinAttempts || 0) + 1;
    user.pinAttempts = nextAttempts;

    if (nextAttempts >= MAX_PIN_ATTEMPTS) {
      user.pinLockedUntil = new Date(now + PIN_LOCK_MS);
      await user.save();
      return res.status(429).json({
        message: "Too many wrong attempts. Your UPI PIN has been locked for 2 minutes.",
        lockedUntil: user.pinLockedUntil,
      });
    }

    await user.save();
    const remaining = MAX_PIN_ATTEMPTS - nextAttempts;
    return res.status(401).json({
      message: `Incorrect PIN. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
      remainingAttempts: remaining,
    });
  }

  user.pinAttempts = 0;
  user.pinLockedUntil = null;
  await user.save();

  const pinToken = signPinToken(user._id);

  return res.status(200).json({
    verified: true,
    pinToken,
    expiresIn: PIN_TOKEN_TTL_SECONDS,
  });
}

module.exports = {
  userRegisterController,
  userLoginController,
  userLogoutController,
  getPinStatusController,
  setPinController,
  verifyPinController,
};
