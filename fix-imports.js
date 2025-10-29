#!/usr/bin/env node

import fs from 'fs';
import path from 'path';

// Function to recursively find all TypeScript/JavaScript files
function findFiles(dir, extensions = ['.ts', '.tsx', '.js', '.jsx']) {
  let results = [];
  const list = fs.readdirSync(dir);
  
  list.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat && stat.isDirectory()) {
      // Skip node_modules and other directories
      if (!['node_modules', '.git', 'dist', 'build'].includes(file)) {
        results = results.concat(findFiles(filePath, extensions));
      }
    } else if (extensions.some(ext => file.endsWith(ext))) {
      results.push(filePath);
    }
  });
  
  return results;
}

// Function to fix import statements
function fixImports(filePath) {
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    let changed = false;
    
    // Fix versioned imports
    const importFixes = [
      { from: /from "sonner@[^"]*"/g, to: 'from "sonner"' },
      { from: /from "@radix-ui\/react-[^"]*@[^"]*"/g, to: (match) => match.replace(/@[^"]*"/, '"') },
      { from: /from "lucide-react@[^"]*"/g, to: 'from "lucide-react"' },
      { from: /from "class-variance-authority@[^"]*"/g, to: 'from "class-variance-authority"' },
      { from: /from "clsx"/g, to: 'from "clsx"' },
      { from: /from "tailwind-merge"/g, to: 'from "tailwind-merge"' },
      { from: /from "cmdk@[^"]*"/g, to: 'from "cmdk"' },
      { from: /from "vaul@[^"]*"/g, to: 'from "vaul"' },
      { from: /from "embla-carousel-react@[^"]*"/g, to: 'from "embla-carousel-react"' },
      { from: /from "recharts@[^"]*"/g, to: 'from "recharts"' },
      { from: /from "react-day-picker@[^"]*"/g, to: 'from "react-day-picker"' },
      { from: /from "react-hook-form@[^"]*"/g, to: 'from "react-hook-form"' },
      { from: /from "input-otp@[^"]*"/g, to: 'from "input-otp"' },
      { from: /from "react-resizable-panels@[^"]*"/g, to: 'from "react-resizable-panels"' },
      { from: /from "next-themes@[^"]*"/g, to: 'from "next-themes"' }
    ];
    
    importFixes.forEach(fix => {
      if (typeof fix.to === 'function') {
        const newContent = content.replace(fix.from, fix.to);
        if (newContent !== content) {
          content = newContent;
          changed = true;
        }
      } else {
        const newContent = content.replace(fix.from, fix.to);
        if (newContent !== content) {
          content = newContent;
          changed = true;
        }
      }
    });
    
    if (changed) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`Fixed imports in: ${filePath}`);
    }
  } catch (error) {
    console.error(`Error processing ${filePath}:`, error.message);
  }
}

// Main execution
console.log('Fixing import statements...');

const files = findFiles('.');
let fixedCount = 0;

files.forEach(file => {
  fixImports(file);
  fixedCount++;
});

console.log(`Processed ${fixedCount} files`);
console.log('Import fixes complete!');
