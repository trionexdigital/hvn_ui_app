const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

module.exports = function load(filename, dependencies = {}) {
  const absolute = path.resolve(filename);
  const testModule = new Module(absolute, module);
  testModule.require = name => dependencies[name] || require(name);
  const output = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  testModule._compile(output, absolute);
  return testModule.exports;
};
