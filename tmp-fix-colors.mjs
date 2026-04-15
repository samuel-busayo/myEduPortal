import fs from 'fs';
import path from 'path';

const REPLACEMENTS = {
    'bg-indigo-600': 'bg-primary',
    'text-indigo-600': 'text-primary',
    'bg-indigo-50': 'bg-primary/10',
    'border-indigo-600': 'border-primary',
    'hover:bg-indigo-600': 'hover:bg-primary',
    'hover:bg-indigo-700': 'hover:bg-primary/90',
    'hover:text-indigo-600': 'hover:text-primary',
    'shadow-indigo-100': 'shadow-primary/20',
    'shadow-indigo-200': 'shadow-primary/30',
    'bg-indigo-100': 'bg-primary/20',
    'border-indigo-100': 'border-primary/20',
    'border-indigo-200': 'border-primary/30',
    'border-indigo-800': 'border-primary/70',
    'text-indigo-500': 'text-primary/70',
    'ring-indigo-600': 'ring-primary'
};

function walkDir(dir, callback) {
    fs.readdirSync(dir).forEach(f => {
        let dirPath = path.join(dir, f);
        let isDirectory = fs.statSync(dirPath).isDirectory();
        if (isDirectory) {
            walkDir(dirPath, callback);
        } else {
            callback(path.join(dir, f));
        }
    });
}

const targetDir = "c:\\Users\\user\\myportal\\apps\\web\\app";

let filesModified = 0;

walkDir(targetDir, (filePath) => {
    if (!filePath.endsWith('.tsx') && !filePath.endsWith('.ts')) return;
    
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;
    
    for (const [key, value] of Object.entries(REPLACEMENTS)) {
        // Replace all instances using global regex
        const regex = new RegExp(key, 'g');
        content = content.replace(regex, value);
    }
    
    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        filesModified++;
        console.log(`Updated colors in ${filePath}`);
    }
});

console.log(`Complete. Modified ${filesModified} files.`);
