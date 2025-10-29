const fs = require('fs');
const path = require('path');

// SVG content for the warehouse icon
const svgContent = `<svg width="100" height="100" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Roof shadow for depth -->
  <path d="M50 15 L90 40 L85 40 L50 20 L15 40 L10 40 Z" fill="rgba(0, 0, 0, 0.2)"/>
  
  <!-- Roof with red gradient -->
  <path d="M50 15 L90 38 L10 38 Z" fill="url(#roofGradient)"/>
  
  <!-- Main building body with glass effect -->
  <rect x="15" y="38" width="70" height="50" fill="url(#buildingGradient)"/>
  
  <!-- Glass overlay for transparency effect -->
  <rect x="15" y="38" width="70" height="50" fill="url(#glassOverlay)" opacity="0.4"/>
  
  <!-- Loading dock doors -->
  <rect x="25" y="55" width="18" height="28" rx="2" fill="rgba(0, 0, 0, 0.3)"/>
  <rect x="57" y="55" width="18" height="28" rx="2" fill="rgba(0, 0, 0, 0.3)"/>
  
  <!-- Door highlights for glass effect -->
  <rect x="25" y="55" width="18" height="8" rx="2" fill="rgba(255, 255, 255, 0.2)"/>
  <rect x="57" y="55" width="18" height="8" rx="2" fill="rgba(255, 255, 255, 0.2)"/>
  
  <!-- Horizontal door panels -->
  <line x1="25" y1="63" x2="43" y2="63" stroke="rgba(0, 0, 0, 0.2)" stroke-width="1"/>
  <line x1="25" y1="71" x2="43" y2="71" stroke="rgba(0, 0, 0, 0.2)" stroke-width="1"/>
  <line x1="57" y1="63" x2="75" y2="63" stroke="rgba(0, 0, 0, 0.2)" stroke-width="1"/>
  <line x1="57" y1="71" x2="75" y2="71" stroke="rgba(0, 0, 0, 0.2)" stroke-width="1"/>
  
  <!-- Window on top -->
  <rect x="42" y="48" width="16" height="10" rx="1" fill="rgba(255, 255, 255, 0.3)"/>
  <line x1="50" y1="48" x2="50" y2="58" stroke="rgba(0, 0, 0, 0.2)" stroke-width="1"/>
  
  <!-- Roof edge highlight -->
  <path d="M50 15 L90 38 L85 38 L50 18 Z" fill="rgba(255, 255, 255, 0.15)"/>
  
  <!-- Building edge shine -->
  <rect x="15" y="38" width="5" height="50" fill="rgba(255, 255, 255, 0.1)"/>
  
  <defs>
    <!-- Roof gradient - red -->
    <linearGradient id="roofGradient" x1="50" y1="15" x2="50" y2="38" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#dc2626"/>
      <stop offset="100%" stop-color="#b91c1c"/>
    </linearGradient>
    
    <!-- Building gradient - darker red -->
    <linearGradient id="buildingGradient" x1="50" y1="38" x2="50" y2="88" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#991b1b"/>
      <stop offset="100%" stop-color="#7f1d1d"/>
    </linearGradient>
    
    <!-- Glass overlay for transparency effect -->
    <linearGradient id="glassOverlay" x1="50" y1="38" x2="50" y2="88" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="50%" stop-color="transparent"/>
      <stop offset="100%" stop-color="#000000"/>
    </linearGradient>
  </defs>
</svg>`;

// Create a simple HTML file that can be opened in a browser to generate PNGs
const htmlContent = `<!DOCTYPE html>
<html>
<head>
    <title>Favicon Generator</title>
    <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        canvas { border: 1px solid #ccc; margin: 10px; }
        .size-group { display: inline-block; margin: 20px; text-align: center; }
    </style>
</head>
<body>
    <h1>Woo Inventory Favicon Generator</h1>
    <p>Right-click on each canvas below and "Save image as..." to download the PNG files.</p>
    
    <div class="size-group">
        <h3>16x16 (favicon-16x16.png)</h3>
        <canvas id="canvas16" width="16" height="16"></canvas>
    </div>
    
    <div class="size-group">
        <h3>32x32 (favicon-32x32.png)</h3>
        <canvas id="canvas32" width="32" height="32"></canvas>
    </div>
    
    <div class="size-group">
        <h3>48x48 (apple-touch-icon.png)</h3>
        <canvas id="canvas48" width="48" height="48"></canvas>
    </div>

    <script>
        const svgContent = \`${svgContent}\`;
        
        function drawFavicon(canvasId, size) {
            const canvas = document.getElementById(canvasId);
            const ctx = canvas.getContext('2d');
            
            const img = new Image();
            const svgBlob = new Blob([svgContent], {type: 'image/svg+xml'});
            const url = URL.createObjectURL(svgBlob);
            
            img.onload = function() {
                ctx.clearRect(0, 0, size, size);
                ctx.drawImage(img, 0, 0, size, size);
                URL.revokeObjectURL(url);
            };
            
            img.src = url;
        }

        // Generate all sizes when page loads
        window.onload = function() {
            drawFavicon('canvas16', 16);
            drawFavicon('canvas32', 32);
            drawFavicon('canvas48', 48);
        };
    </script>
</body>
</html>`;

// Write the HTML file
fs.writeFileSync('favicon-generator.html', htmlContent);

console.log('✅ Favicon generator created!');
console.log('📁 Open favicon-generator.html in your browser');
console.log('📥 Right-click each canvas and save as:');
console.log('   - favicon-16x16.png');
console.log('   - favicon-32x32.png');
console.log('   - apple-touch-icon.png');
console.log('📂 Place the PNG files in src/public/ directory');



