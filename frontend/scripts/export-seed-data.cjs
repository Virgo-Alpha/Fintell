const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const esbuild = require("esbuild");

const sourcePath = path.join(__dirname, "../src/services/mock/fixtures.ts");
const source = fs
  .readFileSync(sourcePath, "utf8")
  .replace(
    "import { computeReadingTime, createExcerpt } from '@/lib/markdown';",
    "",
  );
const compiled = esbuild.transformSync(source, {
  loader: "ts",
  format: "cjs",
}).code;
const fixtureExports = {};
const fixtureModule = { exports: fixtureExports };
const helpers = {
  computeReadingTime(markdown) {
    const words = markdown
      .replace(/[#>*_~`-]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 200));
  },
  createExcerpt(markdown) {
    return markdown
      .replace(/<[^>]*>/g, "")
      .replace(/[#>*_~`]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 280);
  },
};
vm.runInNewContext(compiled, {
  exports: fixtureExports,
  module: fixtureModule,
  ...helpers,
  Math,
  Date,
  Map,
});
const data = {
  credentials: fixtureModule.exports.SYNTHETIC_DEMO_CREDENTIALS,
  users: fixtureModule.exports.createSeedUsers(),
  posts: fixtureModule.exports.createSeedPosts(),
};
const output = path.join(
  __dirname,
  "../../backend/posts/fixtures/demo_data.json",
);
fs.writeFileSync(output, JSON.stringify(data, null, 2) + "\n");
console.log(
  `Wrote ${data.users.length} users and ${data.posts.length} posts to ${output}`,
);
