const fs = require("fs/promises");
const path = require("path");
const sharp = require("sharp");

const TARGET_EXTS = new Set([".png", ".jpg", ".jpeg"]);

async function walk(dir) {
  const results = [];
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await walk(full)));
    } else if (TARGET_EXTS.has(path.extname(entry.name).toLowerCase())) {
      results.push(full);
    }
  }
  return results;
}

async function main() {
  const targetDir = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.resolve(__dirname, "../../client/src/assets");

  const files = await walk(targetDir);
  if (files.length === 0) {
    console.log(`No PNG/JPG images found under ${targetDir}`);
    return;
  }

  let totalBefore = 0;
  let totalAfter = 0;

  for (const file of files) {
    const input = await fs.readFile(file);
    const outPath = file.replace(/\.(png|jpe?g)$/i, ".webp");
    const [lossy, lossless] = await Promise.all([
      sharp(input).rotate().webp({ quality: 75, effort: 6 }).toBuffer(),
      sharp(input).rotate().webp({ lossless: true, effort: 6 }).toBuffer(),
    ]);
    const output = lossy.length <= lossless.length ? lossy : lossless;
    const mode = lossy.length <= lossless.length ? "lossy" : "lossless";

    await fs.writeFile(outPath, output);
    totalBefore += input.length;
    totalAfter += output.length;
    const savings = (((input.length - output.length) / input.length) * 100).toFixed(1);
    console.log(
      `Converted (${mode}): ${path.relative(process.cwd(), file)} -> ${path.basename(outPath)} (${input.length}B -> ${output.length}B, ${savings}% saved)`
    );
  }

  const totalSavings = totalBefore > 0 ? (((totalBefore - totalAfter) / totalBefore) * 100).toFixed(1) : "0.0";
  console.log(`Total: ${totalBefore}B -> ${totalAfter}B (${totalSavings}% saved)`);
}

main().catch((err) => {
  console.error("WebP conversion failed:", err.message);
  process.exit(1);
});
