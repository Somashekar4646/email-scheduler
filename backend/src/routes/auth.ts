import { Router } from "express";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { config } from "../config";
import { requireAuth } from "../middleware/auth";

const router = Router();

const oauthClient = new OAuth2Client(
  config.google.clientId,
  config.google.clientSecret,
  config.google.redirectUri
);

// Step 1: redirect the browser to Google's consent screen.
router.get("/google", (_req, res) => {
  const url = oauthClient.generateAuthUrl({
    access_type: "online",
    scope: ["openid", "email", "profile"],
    prompt: "consent",
  });
  res.redirect(url);
});

// Step 2: Google redirects back here with a `code`.
router.get("/google/callback", async (req, res) => {
  const code = req.query.code as string | undefined;
  if (!code) return res.status(400).send("Missing OAuth code");

  try {
    const { tokens } = await oauthClient.getToken(code);
    const ticket = await oauthClient.verifyIdToken({
      idToken: tokens.id_token!,
      audience: config.google.clientId,
    });
    const payload = ticket.getPayload();
    if (!payload?.email) throw new Error("Google did not return an email");

    const sessionToken = jwt.sign(
      { email: payload.email, name: payload.name, picture: payload.picture },
      config.jwtSecret,
      { expiresIn: "7d" }
    );

    res.cookie("session", sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.redirect(`${config.frontendUrl}/dashboard`);
  } catch (err) {
    console.error("Google OAuth error:", err);
    res.redirect(`${config.frontendUrl}/login?error=oauth_failed`);
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.post("/logout", (_req, res) => {
  res.clearCookie("session");
  res.json({ ok: true });
});

export default router;
