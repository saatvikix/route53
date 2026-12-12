
import os


SESSION_SECRET = os.getenv(
    "SESSION_SECRET",
    "route53-local-development-only",
)

SESSION_COOKIE_NAME = "route53_session"

SESSION_MAX_AGE = 7 * 24 * 60 * 60

SESSION_COOKIE_SECURE = (
    os.getenv("SESSION_COOKIE_SECURE", "false")
    .lower() == "true"
)
