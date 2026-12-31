const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const { formatUser } = require("../utils/formatUser");
const { notifyUser, trySendEmail } = require("../utils/notificationService");

const generateToken = (id) => {
    return jwt.sign(
        { id },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || "1h" }
    );
};

function getFrontendUrl() {
    return (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
}

function isLocalHost(host) {
    const value = String(host || "").toLowerCase();
    return value.startsWith("localhost") || value.startsWith("127.0.0.1");
}

function resolveFrontendOrigin(candidate) {
    const configured = getFrontendUrl();
    if (!candidate) {
        return configured;
    }

    const normalized = String(candidate).trim().replace(/\/$/, "");
    if (normalized === configured) {
        return normalized;
    }

    if (
        /^https:\/\/[a-z0-9-]+\.(vercel\.app|netlify\.app|onrender\.com)$/i.test(normalized) ||
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)
    ) {
        return normalized;
    }

    return configured;
}

function resolveGoogleCallbackUrl(req) {
    const configured = process.env.GOOGLE_CALLBACK_URL;
    const host = req.get("host");

    if (host && !isLocalHost(host) && (!configured || isLocalHost(configured.replace(/^https?:\/\//i, "")))) {
        const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
        const proto = forwardedProto || req.protocol || "https";
        return `${proto === "http" ? "https" : proto}://${host}/api/auth/google/callback`;
    }

    return configured;
}

function redirectWithAuthError(res, message, frontendUrl) {
    const targetBase = resolveFrontendOrigin(frontendUrl);
    const target = `${targetBase}/?authError=${encodeURIComponent(message)}`;
    return res.redirect(target);
}

exports.registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Please provide all required fields"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const existingUser = await User.findOne({ email: normalizedEmail });

        if (existingUser) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password,
            role: "customer",
            isActive: true,
            mustChangePassword: false
        });

        const token = generateToken(user._id);

        res.status(201).json({
            message: "Registration successful",
            token,
            user: formatUser(user)
        });
    } catch (error) {
        res.status(500).json({
            message: "Registration failed"
        });
    }
};

exports.loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        if (!user.password) {
            return res.status(401).json({
                message: "This account uses Google Sign-In. Please continue with Google or reset your password."
            });
        }

        if (!(await user.comparePassword(password))) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        if (user.isActive === false) {
            return res.status(403).json({
                message: "Account is deactivated. Please contact an administrator"
            });
        }

        const token = generateToken(user._id);

        res.status(200).json({
            message: "Login successful",
            token,
            user: formatUser(user)
        });
    } catch (error) {
        res.status(500).json({
            message: "Login failed"
        });
    }
};

exports.getProfile = (req, res) => {
    res.status(200).json({
        message: "Authenticated successfully",
        user: formatUser(req.user)
    });
};

exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!newPassword) {
            return res.status(400).json({
                message: "New password is required"
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                message: "New password must contain at least 8 characters"
            });
        }

        const user = await User.findById(req.user._id).select("+password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        if (user.password) {
            if (!currentPassword || !(await user.comparePassword(currentPassword))) {
                return res.status(401).json({
                    message: "Current password is incorrect"
                });
            }
        }

        user.password = newPassword;
        user.mustChangePassword = false;
        await user.save();

        await AuditLog.create({
            action: "PASSWORD_CHANGED",
            actor: user._id,
            targetUser: user._id
        });

        res.status(200).json({
            message: "Password updated successfully",
            user: formatUser(user)
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update password"
        });
    }
};

exports.forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email || !String(email).trim()) {
            return res.status(400).json({
                message: "Please provide your email address"
            });
        }

        const normalizedEmail = String(email).toLowerCase().trim();
        const user = await User.findOne({ email: normalizedEmail });

        const genericResponse = {
            message: "If an account exists for that email, a 6-digit password reset code has been sent."
        };

        if (!user || user.isActive === false) {
            return res.status(200).json(genericResponse);
        }

        const resetCode = String(crypto.randomInt(100000, 1000000));
        const resetHash = crypto.createHash("sha256").update(resetCode).digest("hex");

        user.resetPasswordTokenHash = resetHash;
        user.resetPasswordExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
        await user.save();

        const emailResult = await trySendEmail(
            user.email,
            "Northstar Banking - Password Reset Code",
            `Hello ${user.name},\n\nYour password reset code is: ${resetCode}\n\nThis code will expire in 15 minutes. If you did not request a password reset, please ignore this email.`
        );

        if (emailResult.emailStatus !== "sent") {
            user.resetPasswordTokenHash = null;
            user.resetPasswordExpiresAt = null;
            await user.save();
            return res.status(500).json({
                message: "Unable to send password reset email. Please try again later."
            });
        }

        await AuditLog.create({
            action: "PASSWORD_RESET_REQUESTED",
            actor: user._id,
            targetUser: user._id,
            details: { email: user.email }
        });

        res.status(200).json(genericResponse);
    } catch (error) {
        res.status(500).json({
            message: "Failed to process forgot password request"
        });
    }
};

exports.resetPassword = async (req, res) => {
    try {
        const { email, code, newPassword } = req.body;

        if (!email || !code || !newPassword) {
            return res.status(400).json({
                message: "Email, reset code, and new password are required"
            });
        }

        if (String(newPassword).length < 8) {
            return res.status(400).json({
                message: "New password must contain at least 8 characters"
            });
        }

        const normalizedEmail = String(email).toLowerCase().trim();
        const hashedCode = crypto.createHash("sha256").update(String(code).trim()).digest("hex");

        const user = await User.findOne({
            email: normalizedEmail,
            resetPasswordTokenHash: hashedCode,
            resetPasswordExpiresAt: { $gt: new Date() }
        }).select("+resetPasswordTokenHash +resetPasswordExpiresAt");

        if (!user) {
            return res.status(400).json({
                message: "Invalid or expired reset code"
            });
        }

        if (user.isActive === false) {
            return res.status(403).json({
                message: "Account is deactivated. Please contact an administrator"
            });
        }

        user.password = newPassword;
        user.mustChangePassword = false;
        user.resetPasswordTokenHash = null;
        user.resetPasswordExpiresAt = null;
        await user.save();

        await AuditLog.create({
            action: "PASSWORD_RESET_COMPLETED",
            actor: user._id,
            targetUser: user._id
        });

        await notifyUser({
            userId: user._id,
            email: user.email,
            title: "Password Reset Successful",
            message: "Your Northstar Banking account password was recently reset. If this was not you, contact support immediately.",
            type: "security"
        });

        res.status(200).json({
            message: "Password reset successful. You can now sign in with your new password."
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to reset password"
        });
    }
};

exports.googleAuthRedirect = (req, res) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const callbackUrl = resolveGoogleCallbackUrl(req);
    const frontendUrl = resolveFrontendOrigin(req.query.frontendUrl);

    if (!clientId || !process.env.GOOGLE_CLIENT_SECRET || !callbackUrl) {
        return redirectWithAuthError(res, "Google Sign-In is not configured on the server", frontendUrl);
    }

    const state = jwt.sign(
        { purpose: "google_oauth", nonce: crypto.randomBytes(8).toString("hex"), frontendUrl },
        process.env.JWT_SECRET,
        { expiresIn: "10m" }
    );

    const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: callbackUrl,
        response_type: "code",
        scope: "openid email profile",
        state,
        prompt: "select_account"
    });

    return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
};

exports.googleAuthCallback = async (req, res) => {
    try {
        const { code, state, error } = req.query;

        if (error) {
            return redirectWithAuthError(res, "Google Sign-In was canceled or denied");
        }

        if (!code || !state) {
            return redirectWithAuthError(res, "Missing Google authorization parameters");
        }

        let decodedState;
        try {
            decodedState = jwt.verify(String(state), process.env.JWT_SECRET);
        } catch {
            return redirectWithAuthError(res, "Invalid or expired Google Sign-In state");
        }

        if (decodedState.purpose !== "google_oauth") {
            return redirectWithAuthError(res, "Invalid Google Sign-In state");
        }

        const frontendUrl = resolveFrontendOrigin(decodedState.frontendUrl);
        const callbackUrl = resolveGoogleCallbackUrl(req);

        const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                code: String(code),
                client_id: process.env.GOOGLE_CLIENT_ID,
                client_secret: process.env.GOOGLE_CLIENT_SECRET,
                redirect_uri: callbackUrl,
                grant_type: "authorization_code"
            }).toString()
        });

        const tokenData = await tokenResponse.json().catch(() => ({}));
        if (!tokenResponse.ok || !tokenData.access_token) {
            return redirectWithAuthError(res, "Unable to exchange Google authorization code", frontendUrl);
        }

        const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
            headers: {
                Authorization: `Bearer ${tokenData.access_token}`
            }
        });

        const profile = await profileResponse.json().catch(() => ({}));
        if (!profileResponse.ok || !profile.email || profile.email_verified === false) {
            return redirectWithAuthError(res, "Google account email is missing or unverified", frontendUrl);
        }

        const normalizedEmail = String(profile.email).toLowerCase().trim();
        let user = await User.findOne({
            $or: [{ googleId: profile.sub }, { email: normalizedEmail }]
        });

        if (user) {
            if (user.isActive === false) {
                return redirectWithAuthError(res, "Account is deactivated. Please contact an administrator", frontendUrl);
            }

            if (!user.googleId) {
                user.googleId = profile.sub;
                await user.save();
            }
        } else {
            user = await User.create({
                name: String(profile.name || normalizedEmail.split("@")[0]).trim(),
                email: normalizedEmail,
                googleId: profile.sub,
                authProvider: "google",
                role: "customer",
                isActive: true,
                mustChangePassword: false
            });
        }

        await AuditLog.create({
            action: "GOOGLE_LOGIN",
            actor: user._id,
            targetUser: user._id,
            details: { email: user.email }
        });

        const appToken = generateToken(user._id);
        return res.redirect(`${frontendUrl}/auth/google-success#token=${encodeURIComponent(appToken)}`);
    } catch (err) {
        return redirectWithAuthError(res, "Google Sign-In failed. Please try again.");
    }
};
