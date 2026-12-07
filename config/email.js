
const nodemailer = require("nodemailer");

// Connect to Gmail using SMTP
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_APP_PASSWORD
    }
});

// Send an email verification code
const sendVerificationEmail = async (email, code) => {

    // Validate verification code format
    if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
        throw new Error("Invalid verification code format.");
    }

    const mailOptions = {
        from: `"Dossier" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "Your Dossier Verification Code",
        text: `Welcome to Dossier!

Your verification code is: ${code}

This code expires in 10 minutes.

Enter this code on the Dossier verification page.

Do not share this code with anyone.

If you did not request this code, you can ignore this email.`
    };

    await transporter.sendMail(mailOptions);
};

module.exports = {
    sendVerificationEmail
};
