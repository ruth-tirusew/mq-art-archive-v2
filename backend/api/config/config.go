package config

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	AppEnv             string
	DatabaseURL        string
	HTTPPort           int
	JWTSecret          string
	JWTAccessTTL       time.Duration
	CORSOrigins        []string
	GoogleClientID     string
	GoogleClientSecret string
	OAuthCallbackURL   string
	AuthCookieName     string
	AuthDevMode        bool
	// TrustedProxies are the proxy addresses whose X-Forwarded-For is believed. Anything else
	// connecting directly is identified by its own address.
	TrustedProxies []string
	// BootstrapAdminEmail names the account (registered and verified) made admin on startup while
	// there is no admin yet. It does nothing once an admin exists.
	BootstrapAdminEmail string
	ResendAPIKey        string
	MailFrom            string
	// SMTP, when SMTPHost is set, takes precedence over Resend. SMTPPort defaults to 587
	// (STARTTLS); 465 uses implicit TLS.
	SMTPHost     string
	SMTPPort     int
	SMTPUsername string
	SMTPPassword string
	WebAppURL    string
	// AdminAppURL is where the admin app lives, for links in staff emails (moderator invites).
	AdminAppURL string
	// PublicAPIURL is this API's own externally-reachable base URL — needed for links the
	// API embeds in outbound content that point back at itself, like a digest email's
	// unsubscribe link (GET {PublicAPIURL}/unsubscribe), as opposed to WebAppURL, which
	// points at the SvelteKit frontend.
	PublicAPIURL        string
	ErrorMonitorDSN     string
	CloudinaryCloudName string
	CloudinaryAPIKey    string
	CloudinaryAPISecret string
	CloudinaryFolder    string

	// Scrape / RSS
	ScrapeEnabled   bool
	ScrapeSources   []string
	ScrapeUserAgent string
	ScrapeTimeout   time.Duration
	ScrapeInterval  time.Duration

	// Telegram MTProto
	TelegramEnabled     bool
	TelegramAPIID       int
	TelegramAPIHash     string
	TelegramSessionPath string
	TelegramChannels    []string
	TelegramKeywords    []string
	TelegramFetchLimit  int

	// Telegram Bot API — a separate credential from the MTProto session above, used to
	// message individual subscribers (digest delivery, account linking) rather than to
	// scrape channels.
	TelegramBotToken    string
	TelegramBotUsername string

	// Weekly digest schedule (cmd/digest). A fixed weekday/hour rather than an interval —
	// see docs/operations.md on why a plain ticker isn't appropriate for a "every Monday
	// at 9am" expectation.
	DigestWeekday time.Weekday
	DigestHour    int
}

func Load() Config {
	port, _ := strconv.Atoi(getEnv("HTTP_PORT", "8080"))
	apiID, _ := strconv.Atoi(getEnv("TELEGRAM_API_ID", "0"))
	fetchLimit, _ := strconv.Atoi(getEnv("TELEGRAM_FETCH_LIMIT", "50"))
	if fetchLimit <= 0 {
		fetchLimit = 50
	}

	smtpPort, err := strconv.Atoi(getEnv("SMTP_PORT", "587"))
	if err != nil || smtpPort <= 0 || smtpPort > 65535 {
		smtpPort = 587
	}

	smtpUser := getEnv("SMTP_USERNAME", getEnv("SMTP_USER", ""))
	// Most SMTP providers only accept mail from the logged-in account's own address, so that is
	// the sensible sender when MAIL_FROM is not set.
	mailFrom := getEnv("MAIL_FROM", "Artiv <noreply@artiv.studio>")
	if os.Getenv("MAIL_FROM") == "" && strings.Contains(smtpUser, "@") {
		mailFrom = "Artiv <" + smtpUser + ">"
	}

	webAppURL := getEnv("WEB_APP_URL", "http://localhost:5173")
	corsOrigins := mergeCORSOrigins(splitCSV(getEnv("CORS_ORIGINS", "http://localhost:5173,http://localhost:5174")), webAppURL)

	digestWeekday := parseWeekday(getEnv("DIGEST_WEEKDAY", "monday"), time.Monday)
	digestHour, err := strconv.Atoi(getEnv("DIGEST_HOUR", "9"))
	if err != nil || digestHour < 0 || digestHour > 23 {
		digestHour = 9
	}

	return Config{
		AppEnv:              getEnv("APP_ENV", "development"),
		DatabaseURL:         getEnv("DATABASE_URL", "postgres://mq:mq@localhost:5432/mq?sslmode=disable"),
		HTTPPort:            port,
		JWTSecret:           getEnv("JWT_SECRET", "change-me-in-production"),
		JWTAccessTTL:        parseDuration(getEnv("JWT_ACCESS_TTL", "1h"), time.Hour),
		CORSOrigins:         corsOrigins,
		GoogleClientID:      getEnv("GOOGLE_CLIENT_ID", ""),
		GoogleClientSecret:  getEnv("GOOGLE_CLIENT_SECRET", ""),
		OAuthCallbackURL:    getEnv("OAUTH_CALLBACK_URL", "http://localhost:8080/api/v1/auth/google/callback"),
		AuthCookieName:      getEnv("AUTH_COOKIE_NAME", "mq_access_token"),
		AuthDevMode:         getEnv("AUTH_DEV_MODE", "false") == "true",
		TrustedProxies:      parseTrustedProxies(getEnv("TRUSTED_PROXIES", "")),
		BootstrapAdminEmail: getEnv("BOOTSTRAP_ADMIN_EMAIL", ""),
		ResendAPIKey:        getEnv("RESEND_API_KEY", ""),
		MailFrom:            mailFrom,
		SMTPHost:            getEnv("SMTP_HOST", ""),
		SMTPPort:            smtpPort,
		SMTPUsername:        smtpUser,
		SMTPPassword:        getEnv("SMTP_PASSWORD", getEnv("SMTP_PASS", "")),
		WebAppURL:           webAppURL,
		AdminAppURL:         getEnv("ADMIN_APP_URL", "http://localhost:5174"),
		PublicAPIURL:        getEnv("PUBLIC_API_URL", fmt.Sprintf("http://localhost:%d", port)),
		ErrorMonitorDSN:     getEnv("ERROR_MONITOR_DSN", ""),
		CloudinaryCloudName: getEnv("CLOUDINARY_CLOUD_NAME", ""),
		CloudinaryAPIKey:    getEnv("CLOUDINARY_API_KEY", ""),
		CloudinaryAPISecret: getEnv("CLOUDINARY_API_SECRET", ""),
		CloudinaryFolder:    getEnv("CLOUDINARY_FOLDER", "mq"),

		ScrapeEnabled:   getEnv("SCRAPE_ENABLED", "false") == "true",
		ScrapeSources:   splitCSV(getEnv("SCRAPE_SOURCES", "")),
		ScrapeUserAgent: getEnv("SCRAPE_USER_AGENT", "mq-scraper/1.0"),
		ScrapeTimeout:   parseDuration(getEnv("SCRAPE_TIMEOUT", "30s"), 30*time.Second),
		ScrapeInterval:  parseDuration(getEnv("SCRAPE_INTERVAL", "6h"), 6*time.Hour),

		TelegramEnabled:     getEnv("TELEGRAM_ENABLED", "false") == "true",
		TelegramAPIID:       apiID,
		TelegramAPIHash:     getEnv("TELEGRAM_API_HASH", ""),
		TelegramSessionPath: getEnv("TELEGRAM_SESSION_PATH", "data/telegram.session"),
		TelegramChannels:    splitCSV(getEnv("TELEGRAM_CHANNELS", "")),
		TelegramKeywords:    splitCSV(getEnv("TELEGRAM_KEYWORDS", "")),
		TelegramFetchLimit:  fetchLimit,

		TelegramBotToken:    getEnv("TELEGRAM_BOT_TOKEN", ""),
		TelegramBotUsername: getEnv("TELEGRAM_BOT_USERNAME", ""),

		DigestWeekday: digestWeekday,
		DigestHour:    digestHour,
	}
}

func (c Config) Validate() error {
	// Images live in Cloudinary in every environment, so a missing setting stops the API at start
	// instead of surfacing later as a broken upload.
	if c.CloudinaryCloudName == "" || c.CloudinaryAPIKey == "" || c.CloudinaryAPISecret == "" || c.CloudinaryFolder == "" {
		return fmt.Errorf("CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET and CLOUDINARY_FOLDER are required")
	}
	if strings.ToLower(c.AppEnv) != "production" {
		return nil
	}
	if strings.TrimSpace(c.DatabaseURL) == "" {
		return fmt.Errorf("DATABASE_URL is required in production")
	}
	secret := strings.TrimSpace(c.JWTSecret)
	if secret == "" || strings.Contains(strings.ToLower(secret), "change-me") {
		return fmt.Errorf("JWT_SECRET must be changed in production")
	}
	for _, origin := range c.CORSOrigins {
		lower := strings.ToLower(origin)
		if origin == "*" || strings.Contains(lower, "localhost") || strings.Contains(lower, "127.0.0.1") {
			return fmt.Errorf("unsafe CORS origin %q in production", origin)
		}
	}
	if c.AuthDevMode {
		return fmt.Errorf("AUTH_DEV_MODE must be false in production")
	}
	return nil
}

// defaultTrustedProxies are private and loopback ranges: the hops a platform load balancer
// (Render, Fly, a local reverse proxy) connects from. A client on the public internet connects
// from a public address, so its own X-Forwarded-For is never trusted.
var defaultTrustedProxies = []string{"127.0.0.0/8", "::1/128", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "fc00::/7"}

func parseTrustedProxies(raw string) []string {
	raw = strings.TrimSpace(raw)
	switch strings.ToLower(raw) {
	case "":
		return defaultTrustedProxies
	case "none":
		return []string{}
	}
	return splitCSV(raw)
}

// DeriveKey returns a key for one specific purpose from the master secret, so the same JWT_SECRET
// is never used directly to sign unrelated things. A value signed for one purpose (an OAuth state,
// an unsubscribe link) cannot be replayed as another, and leaking one does not expose the session key.
func DeriveKey(secret, purpose string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte("artiv/key/v1/" + purpose))
	return hex.EncodeToString(mac.Sum(nil))
}

func parseWeekday(raw string, fallback time.Weekday) time.Weekday {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "sunday":
		return time.Sunday
	case "monday":
		return time.Monday
	case "tuesday":
		return time.Tuesday
	case "wednesday":
		return time.Wednesday
	case "thursday":
		return time.Thursday
	case "friday":
		return time.Friday
	case "saturday":
		return time.Saturday
	default:
		return fallback
	}
}

func parseDuration(raw string, fallback time.Duration) time.Duration {
	d, err := time.ParseDuration(raw)
	if err != nil {
		return fallback
	}
	return d
}

func splitCSV(raw string) []string {
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p != "" {
			out = append(out, p)
		}
	}
	return out
}

// mergeCORSOrigins ensures the public web app origin can call the API with credentials.
func mergeCORSOrigins(origins []string, webAppURL string) []string {
	webAppURL = strings.TrimSpace(webAppURL)
	if webAppURL == "" {
		return origins
	}
	for _, origin := range origins {
		if origin == webAppURL {
			return origins
		}
	}
	return append(origins, webAppURL)
}
