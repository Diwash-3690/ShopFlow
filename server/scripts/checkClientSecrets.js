const fs = require("fs");
const path = require("path");

const CLIENT_DIR = path.resolve(__dirname, "../../client");
const SECRET_ENV_PATTERN = /VITE_[A-Z0-9_]*(SECRET|PASSWORD|PRIVATE|SERVICE_ROLE|DATABASE_URL|API_KEY|ACCESS_KEY|TOKEN)/i;
const HARDCODED_SECRET_PATTERNS = [
  /sk_live_[A-Za-z0-9]{16,}/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /ghp_[A-Za-z0-9]{36}/,
  /postgres(?:ql)?:\/\/[^/\s]+:[^@\s]+@/,
  /mongodb\+srv:\/\/[^/\s]+:[^@\s]+@/,
];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", ".git"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(js|jsx|ts|tsx|mjs|html|env|json)$/i.test(entry.name) && !entry.name.endsWith("package-lock.json")) {
      out.push(full);
    }
  }
  return out;
}

const violations = [];
for (const file of walk(CLIENT_DIR)) {
  const rel = path.relative(CLIENT_DIR, file);
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    // Allow .env.example placeholder documentation lines with empty values
    if (rel.endsWith(".env.example")) return;
    if (SECRET_ENV_PATTERN.test(line)) {
      violations.push(`${rel}:${idx + 1}: forbidden secret-like VITE_* variable reference`);
    }
    for (const pattern of HARDCODED_SECRET_PATTERNS) {
      if (pattern.test(line)) {
        violations.push(`${rel}:${idx + 1}: potential hardcoded secret detected (${pattern})`);
      }
    }
  });
}

if (violations.length > 0) {
  console.error("Client secret exposure check FAILED:");
  violations.forEach((v) => console.error("  -", v));
  process.exit(1);
}

console.log("Client secret exposure check PASSED: zero API keys or secrets found in client/.");
