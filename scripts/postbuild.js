// After `react-scripts build`: the paper world becomes the homepage, and the React app moves to app.html,
// where Firebase still serves it for its own routes (see the rewrite in firebase.json).
const fs = require('fs');
const path = require('path');

const build = path.join(__dirname, '..', 'build');
const reactIndex = path.join(build, 'index.html');
const world = path.join(build, 'paper-world', 'site.html');

fs.renameSync(reactIndex, path.join(build, 'app.html'));
// served at "/", so point relative module/asset paths at the world's folder
const html = fs.readFileSync(world, 'utf8').replace('<head>', '<head>\n<base href="/paper-world/">');
if (!html.includes('<base href="/paper-world/">')) throw new Error('postbuild: no <head> in paper-world/site.html');
fs.writeFileSync(reactIndex, html);
console.log('postbuild: / -> paper world, React app -> /app.html');
