const {readFileSync, writeFileSync} = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const file = path.resolve(__dirname, "../src/lib/lora-protocol.ts");
const source = readFileSync(file, "utf8");
const build = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
});
writeFileSync(path.join(__dirname, "protocol.generated.cjs"), build.outputText);
