import rateLimit from "express-rate-limit";

const body = (message: string) => ({ error: { code: "RATE_LIMITED", message } });

export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: body("Too many requests — slow down a little."),
});

export const submissionLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 15,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: body("Too many submissions from this network. Try again in an hour."),
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: body("Too many login attempts. Try again in 15 minutes."),
});

export const trackingLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: body("Too many requests."),
});

export const visitLimiter = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: body("Too many requests."),
});
