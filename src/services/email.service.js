const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    type: "OAuth2",
    user: process.env.EMAIL_USER,
    clientId: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    refreshToken: process.env.REFRESH_TOKEN,
  },
});

// Verify the connection configuration
transporter.verify((error, success) => {
  if (error) {
    console.error("Error connecting to email server:", error);
  } else {
    console.log("Email server is ready to send messages");
  }
});

// Function to send email
const sendEmail = async (to, subject, text, html) => {
  try {
    const info = await transporter.sendMail({
      from: `"Backend Ledger" <${process.env.EMAIL_USER}>`, // sender address
      to, // list of receivers
      subject, // Subject line
      text, // plain text body
      html, // html body
    });

    console.log("Message sent: %s", info.messageId);
    console.log("Preview URL: %s", nodemailer.getTestMessageUrl(info));
  } catch (error) {
    console.error("Error sending email:", error);
  }
};

async function sendRegistrationEmail(userEmail, name) {
  const esc = (s = "") =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const safeName = esc(name);
  const safeEmail = esc(userEmail);
  const openedOn = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const subject = `Welcome to Backend Ledger, ${name}`;

  const text = `Hello ${name},

Thank you for registering at Backend Ledger. Your account is open and ready to use.

Name:   ${name}
Email:  ${userEmail}
Opened: ${openedOn}
Status: Active

We're excited to have you on board!

Best regards,
The Backend Ledger Team`;

  const row = (label, value, last = false) => `
        <tr>
          <td style="padding:12px 0;${last ? "" : "border-bottom:1px dashed #C9D1DD;"}font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#5B677A;">${label}</td>
          <td align="right" style="padding:12px 0;${last ? "" : "border-bottom:1px dashed #C9D1DD;"}font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#14213D;font-weight:bold;">${value}</td>
        </tr>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Backend Ledger</title>
</head>
<body style="margin:0;padding:0;background-color:#E9EDF3;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Your account is open and ready to use.
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#E9EDF3">
    <tr>
      <td align="center" style="padding:32px 16px;">

        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0"
               style="width:100%;max-width:560px;background-color:#FFFFFF;border-radius:10px;overflow:hidden;">

          <!-- Header -->
          <tr>
            <td bgcolor="#14213D" style="padding:28px 40px;border-bottom:4px solid #0F7B5F;">
              <span style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:bold;color:#FFFFFF;">
                Backend Ledger
              </span>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding:40px 40px 8px;">
              <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:38px;font-weight:normal;color:#14213D;">
                Your account is open, ${safeName}.
              </h1>
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:26px;color:#3D485A;">
                Thank you for registering at Backend Ledger. Everything is set up, and your first entry in the ledger has been recorded.
              </p>
            </td>
          </tr>

          <!-- Ledger entry -->
          <tr>
            <td style="padding:24px 40px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                     style="background-color:#F5F7FA;border-left:4px solid #0F7B5F;border-radius:4px;">
                <tr>
                  <td style="padding:8px 24px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      ${row("Name", safeName)}
                      ${row("Email", safeEmail)}
                      ${row("Opened", openedOn)}
                      ${row("Status", '<span style="display:inline-block;padding:3px 12px;background-color:#D8F1E8;color:#0B5E48;border-radius:12px;font-size:13px;">Active</span>', true)}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Sign-off -->
          <tr>
            <td style="padding:28px 40px 40px;">
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:26px;color:#3D485A;">
                We're excited to have you on board!
              </p>
              <p style="margin:16px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:24px;color:#14213D;">
                Best regards,<br>The Backend Ledger Team
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td bgcolor="#F5F7FA" style="padding:20px 40px;border-top:1px solid #E1E6EE;">
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#7A8597;">
                You received this email because ${safeEmail} was used to register at Backend Ledger.
                If this wasn't you, you can safely ignore this message.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendEmail(userEmail, subject, text, html);
}

async function sendLoginEmail(userEmail, name) {
  const esc = (s = "") =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const safeName = esc(name);
  const safeEmail = esc(userEmail);
  const loggedInAt =
    new Date().toLocaleString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    }) + " UTC";

  const subject = "New login to your Backend Ledger account";

  const text = `Hello ${name},

We noticed a new login to your Backend Ledger account.

Account: ${userEmail}
Time:    ${loggedInAt}

If this was you, no action is needed.
If you don't recognize this login, please change your password right away.

Best regards,
The Backend Ledger Team`;

  const row = (label, value, last = false) => `
        <tr>
          <td style="padding:12px 0;${last ? "" : "border-bottom:1px dashed #C9D1DD;"}font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#5B677A;">${label}</td>
          <td align="right" style="padding:12px 0;${last ? "" : "border-bottom:1px dashed #C9D1DD;"}font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#14213D;font-weight:bold;">${value}</td>
        </tr>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New login to Backend Ledger</title>
</head>
<body style="margin:0;padding:0;background-color:#E9EDF3;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    A new login was recorded on your account.
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#E9EDF3">
    <tr>
      <td align="center" style="padding:32px 16px;">

        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0"
               style="width:100%;max-width:560px;background-color:#FFFFFF;border-radius:10px;overflow:hidden;">

          <!-- Header -->
          <tr>
            <td bgcolor="#14213D" style="padding:28px 40px;border-bottom:4px solid #0F7B5F;">
              <span style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:bold;color:#FFFFFF;">
                Backend Ledger
              </span>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding:40px 40px 8px;">
              <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:38px;font-weight:normal;color:#14213D;">
                Welcome back, ${safeName}.
              </h1>
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:26px;color:#3D485A;">
                A new login was recorded on your Backend Ledger account. Here are the details for your records.
              </p>
            </td>
          </tr>

          <!-- Login entry -->
          <tr>
            <td style="padding:24px 40px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                     style="background-color:#F5F7FA;border-left:4px solid #0F7B5F;border-radius:4px;">
                <tr>
                  <td style="padding:8px 24px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      ${row("Account", safeEmail)}
                      ${row("Time", loggedInAt)}
                      ${row("Event", '<span style="display:inline-block;padding:3px 12px;background-color:#D8F1E8;color:#0B5E48;border-radius:12px;font-size:13px;">Login successful</span>', true)}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Security note -->
          <tr>
            <td style="padding:24px 40px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                     style="background-color:#FFF6E5;border-left:4px solid #E0A526;border-radius:4px;">
                <tr>
                  <td style="padding:16px 20px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;color:#6B4A07;">
                    <strong>Wasn't you?</strong> If you don't recognize this login, change your password right away to keep your account secure.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Sign-off -->
          <tr>
            <td style="padding:28px 40px 40px;">
              <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:24px;color:#14213D;">
                Best regards,<br>The Backend Ledger Team
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td bgcolor="#F5F7FA" style="padding:20px 40px;border-top:1px solid #E1E6EE;">
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#7A8597;">
                You received this email because a login was recorded for ${safeEmail} at Backend Ledger.
                If this was you, no action is needed.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendEmail(userEmail, subject, text, html);
}

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

// Shared layout: tables and inline styles for email client compatibility
function buildTransactionHtml({ name, amount, toAccount, title, icon, accent, tint, message, action, preview }) {
  const safeName = escapeHtml(name);
  const safeAmount = escapeHtml(amount);
  const safeAccount = escapeHtml(toAccount);
  const cell = 'padding:12px 0; border-bottom:1px solid #e3e7ee;';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
</head>
<body style="margin:0; padding:0; background-color:#eef1f5;">
  <div style="display:none; max-height:0; overflow:hidden;">${escapeHtml(preview)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#eef1f5;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px; background-color:#ffffff; border-radius:12px; overflow:hidden; font-family:${FONT};">
          <tr>
            <td style="background-color:#14213d; padding:20px 32px; color:#ffffff; font-size:18px; font-weight:700;">Backend Ledger</td>
          </tr>
          <tr>
            <td style="background-color:${tint}; padding:28px 32px; border-bottom:3px solid ${accent};">
              <div style="color:${accent}; font-size:15px; font-weight:600;">${icon}&nbsp; ${title}</div>
              <div style="color:#14213d; font-size:36px; font-weight:700; margin-top:8px;">$${safeAmount}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px; color:#3d4555; font-size:16px; line-height:1.6;">
              <p style="margin:0 0 16px;">Hello ${safeName},</p>
              <p style="margin:0 0 24px;">${message}</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e3e7ee; margin-bottom:24px;">
                <tr>
                  <td style="${cell} color:#6b7385;">Amount</td>
                  <td align="right" style="${cell} color:#14213d; font-weight:600;">$${safeAmount}</td>
                </tr>
                <tr>
                  <td style="${cell} color:#6b7385;">To account</td>
                  <td align="right" style="${cell} color:#14213d; font-weight:600; word-break:break-all;">${safeAccount}</td>
                </tr>
              </table>
              ${action ? `<p style="margin:0 0 24px;">${action}</p>` : ''}
              <p style="margin:0;">Best regards,<br><strong style="color:#14213d;">The Backend Ledger Team</strong></p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f7f8fa; padding:18px 32px; color:#6b7385; font-size:12px;">This is an automated alert about activity on your account.</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendTransactionEmail(userEmail, name, amount, toAccount) {
  const subject = `Transaction Alert: $${amount} sent to ${toAccount}`;
  const text = `Hello ${name},\n\nA transaction of $${amount} has been sent to ${toAccount}.\n\nBest regards,\nThe Backend Ledger Team`;
  const html = buildTransactionHtml({
    name, amount, toAccount,
    title: 'Money sent',
    icon: '&#10003;',
    accent: '#17663a',
    tint: '#e8f5ee',
    message: 'A transaction has been sent from your account.',
    preview: `$${amount} was sent to ${toAccount}.`,
  });

  await sendEmail(userEmail, subject, text, html);
}

async function sendTransactionFailureEmail(userEmail, name, amount, toAccount) {
  const subject = `Transaction Failure Alert: $${amount} to ${toAccount}`;
  const text = `Hello ${name},\n\nWe regret to inform you that your transaction of $${amount} to ${toAccount} has failed.\n\nPlease check your account and try again.\n\nBest regards,\nThe Backend Ledger Team`;
  const html = buildTransactionHtml({
    name, amount, toAccount,
    title: 'Transaction failed',
    icon: '&#10005;',
    accent: '#a61b1b',
    tint: '#fdecec',
    message: 'We regret to inform you that your transaction could not be completed.',
    action: 'Please check your account and try again.',
    preview: `Your $${amount} transaction to ${toAccount} failed.`,
  });

  await sendEmail(userEmail, subject, text, html);
}

module.exports = {
  sendRegistrationEmail,
  sendLoginEmail,
  sendTransactionEmail,
  sendTransactionFailureEmail,
};
