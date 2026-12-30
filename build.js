const fs = require('fs');
const path = require('path');
const config = require('./js/cloudinary-config.js');

// Set to false (and remove the [[redirects]] block in netlify.toml) to restore the full site.
const MAINTENANCE_MODE = true;

// 1. Load environment variables manually to avoid unnecessary dependencies
if (fs.existsSync('.env')) {
  const envFile = fs.readFileSync('.env', 'utf-8');
  envFile.split('\n').forEach(line => {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (match) {
      const key = match[1];
      let value = match[2] || '';
      value = value.replace(/(^['"]|['"]$)/g, '').trim();
      process.env[key] = value;
    }
  });
}

const cloudName = process.env.CLOUDINARY_CLOUD_NAME || config.cloudName;

if (!cloudName) {
  console.error("ERROR: CLOUDINARY_CLOUD_NAME is not set in .env or config.");
  process.exit(1);
}

// 2. Define standard transformations
const baseCloudinaryUrl = `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto`;

// 3. Helper to determine the optimal width parameter based on the image key
function getTransformation(key) {
  if (key.toLowerCase().includes('hero')) {
    return 'w_1600'; // Hero images are large
  }
  if (key.includes('blog') || key.includes('residential') || key.includes('commercial') || key.includes('industrial') || key.includes('underground') || key.includes('overhead') || key.includes('sump')) {
    return 'w_1024'; // Cards and inner images
  }
  return 'w_800'; // Default fallback
}

// 4. File Processing Setup
const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, { recursive: true, force: true });
}
fs.mkdirSync(distDir, { recursive: true });

// Ensure nested directories exist in dist
const directoriesToCopy = MAINTENANCE_MODE
  ? ['assets']
  : ['css', 'js', 'blog', 'assets/fonts']; // exclude assets/images
directoriesToCopy.forEach(dir => {
  const dest = path.join(distDir, dir);
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
});

// 5. Function to copy directories (excluding images)
function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      if (!fs.existsSync(destPath)) fs.mkdirSync(destPath, { recursive: true });
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// Copy static assets
console.log('Copying static assets...');
if (!MAINTENANCE_MODE) {
  copyDir(path.join(__dirname, 'css'), path.join(distDir, 'css'));
  copyDir(path.join(__dirname, 'js'), path.join(distDir, 'js'));
}
copyDir(path.join(__dirname, 'assets'), path.join(distDir, 'assets'));

const rootFiles = MAINTENANCE_MODE
  ? ['robots.txt', 'favicon.ico']
  : ['robots.txt', 'sitemap.xml', 'favicon.ico'];
rootFiles.forEach(file => {
  if (fs.existsSync(file)) {
    fs.copyFileSync(file, path.join(distDir, file));
  }
});

// 6. Process HTML Files

const pathReplacements = {
  'assets/images/logo.png': '{{img:logo}}',
  '../assets/images/logo.png': '{{img:logo}}',
  'assets/images/logo-footer.png': '{{img:logoFooter}}',
  '../assets/images/logo-footer.png': '{{img:logoFooter}}',
  'assets/images/hero_cleaning_tank.jpg': '{{img:heroHome}}',
  '../assets/images/hero_cleaning_tank.jpg': '{{img:heroHome}}',
  'assets/images/about_hero_clean.jpg': '{{img:heroAbout}}',
  'assets/images/services_hero_clean.jpg': '{{img:heroServices}}',
  'assets/images/ganga-residential-water-tank-cleaning.jpg': '{{img:residential}}',
  '../assets/images/ganga-residential-water-tank-cleaning.jpg': '{{img:residential}}',
  'assets/images/ganga-commercial-water-tank-cleaning.jpg': '{{img:commercial}}',
  '../assets/images/ganga-commercial-water-tank-cleaning.jpg': '{{img:commercial}}',
  'assets/images/ganga-overhead-tank-cleaning.jpg': '{{img:overhead}}',
  '../assets/images/ganga-overhead-tank-cleaning.jpg': '{{img:overhead}}',
  'assets/images/ganga-underground-tank-cleaning.jpg': '{{img:underground}}',
  '../assets/images/ganga-underground-tank-cleaning.jpg': '{{img:underground}}',
  'assets/images/ganga-industrial-tank-cleaning.jpg': '{{img:industrial}}',
  '../assets/images/ganga-industrial-tank-cleaning.jpg': '{{img:industrial}}',
  'assets/images/ganga-sump-sintex-tank-cleaning.jpg': '{{img:sumpSintex}}',
  '../assets/images/ganga-sump-sintex-tank-cleaning.jpg': '{{img:sumpSintex}}',
  'assets/images/ganga-emergency-water-tank-cleaning.jpg': '{{img:emergency}}',
  '../assets/images/ganga-emergency-water-tank-cleaning.jpg': '{{img:emergency}}',
  'assets/images/ganga-blog-why-regular-water-tank-cleaning.jpg': '{{img:blog1}}',
  'assets/images/ganga-blog-why-regular-water-tank-cleaning.jpg?v=2': '{{img:blog1}}',
  '../assets/images/ganga-blog-why-regular-water-tank-cleaning.jpg': '{{img:blog1}}',
  '../assets/images/ganga-blog-why-regular-water-tank-cleaning.jpg?v=2': '{{img:blog1}}',
  'assets/images/ganga-blog-how-often-clean-water-tank.jpg': '{{img:blog2}}',
  'assets/images/ganga-blog-how-often-clean-water-tank.jpg?v=2': '{{img:blog2}}',
  '../assets/images/ganga-blog-how-often-clean-water-tank.jpg': '{{img:blog2}}',
  '../assets/images/ganga-blog-how-often-clean-water-tank.jpg?v=2': '{{img:blog2}}',
};

function processHtmlFile(filePath, destPath) {
  if (!fs.existsSync(filePath)) return;
  let html = fs.readFileSync(filePath, 'utf-8');
  const sortedKeys = Object.keys(pathReplacements).sort((a, b) => b.length - a.length);
  for (const search of sortedKeys) {
    const replace = pathReplacements[search];
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp('(?:\\.\\./)*' + escapedSearch, 'g');
    html = html.replace(regex, replace);
  }

  // Replace {{img:key}}
  html = html.replace(/\{\{img:([a-zA-Z0-9]+)\}\}/g, (match, key) => {
    const assetPath = config.images[key];
    if (!assetPath) {
      console.warn(`WARNING: Missing Cloudinary mapping for key: ${key}`);
      return match;
    }
    
    // Check if it's the logo which shouldn't be constrained identically to hero
    const transform = key.includes('logo') ? 'w_400' : getTransformation(key);
    
    return `${baseCloudinaryUrl},${transform}/${assetPath}`;
  });

  fs.writeFileSync(destPath, html);
  console.log(`Processed: ${filePath} -> ${destPath}`);
}

// Find all HTML files in root and blog
if (MAINTENANCE_MODE) {
  console.log('Maintenance mode enabled: publishing maintenance page only.');
  const maintenanceSrc = path.join(__dirname, 'maintenance.html');
  ['maintenance.html', 'index.html', '404.html'].forEach(outputFile => {
    processHtmlFile(maintenanceSrc, path.join(distDir, outputFile));
  });
  console.log('Build complete! Maintenance page generated in dist/');
  process.exit(0);
}

const htmlFiles = fs.readdirSync(__dirname).filter(f => f.endsWith('.html'));
const blogFiles = fs.existsSync('blog') ? fs.readdirSync('blog').filter(f => f.endsWith('.html')).map(f => `blog/${f}`) : [];

const allFilesToProcess = [...htmlFiles, ...blogFiles, 'css/style.css'];

console.log('Injecting Cloudinary URLs into HTML and CSS...');
allFilesToProcess.forEach(file => {
  const src = path.join(__dirname, file);
  const dest = path.join(distDir, file);
  // Ensure the CSS directory exists in dist before writing
  if (file.includes('css/') && !fs.existsSync(path.dirname(dest))) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
  }
  processHtmlFile(src, dest);
});

console.log('Build complete! Output generated in dist/');
