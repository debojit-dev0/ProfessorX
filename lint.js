import fs from 'fs';
import path from 'path';

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    if (isDirectory) {
      walkDir(dirPath, callback);
    } else {
      callback(dirPath);
    }
  });
}

console.log("Starting ProfessorX custom project linter...");
let hasErrors = false;

walkDir('./src', (filePath) => {
  if (filePath.endsWith('.js') || filePath.endsWith('.jsx')) {
    const content = fs.readFileSync(filePath, 'utf8');

    // Check for debugger statements
    if (content.includes('debugger;')) {
      console.error(`Lint Error: Debugger statement found in ${filePath}`);
      hasErrors = true;
    }

    // Check for console.log left-overs in code (optional, we can just warn)
    if (content.includes('eval(')) {
      console.error(`Lint Error: Eval is not allowed in ${filePath}`);
      hasErrors = true;
    }
  }
});

if (hasErrors) {
  console.error("ProfessorX custom linter: FAILED.");
  process.exit(1);
} else {
  console.log("ProfessorX custom linter: 0 errors found. PASS!");
  process.exit(0);
}
