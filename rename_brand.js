const fs = require('fs');
const path = require('path');

const DIRECTORIES = [
  'apps/web/app',
  'apps/web/components',
  'apps/web/lib',
  'apps/cbt-app/src',
  'apps/cbt-app/src-tauri',
];

const EXTENSIONS = ['.tsx', '.ts', '.js', '.json', '.html', '.md', '.css'];

function walkDir(dir, callback) {
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    if (isDirectory) {
      walkDir(dirPath, callback);
    } else {
      if (EXTENSIONS.includes(path.extname(dirPath))) {
        callback(dirPath);
      }
    }
  });
}

let modifiedFiles = 0;

DIRECTORIES.forEach(dir => {
  walkDir(dir, (filePath) => {
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // Image references
    content = content.replace(/\/Myeduportal-logo\.png/g, '/schmgt_logo.png');
    content = content.replace(/Myeduportal-logo\.png/g, 'schmgt_logo.png');

    // Text replacements
    // Case sensitive replacements
    content = content.replace(/MyEduPortal/g, 'SchMgtPortal');
    content = content.replace(/myEduPortal/g, 'schMgtPortal');
    content = content.replace(/myEduportal/g, 'schMgtPortal');
    content = content.replace(/myeduportal/g, 'schmgtportal');

    if (content !== original) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`Updated: ${filePath}`);
      modifiedFiles++;
    }
  });
});

console.log(`Done. Modified ${modifiedFiles} files.`);
