const fs = require("node:fs");
const path = require("node:path");

const source = path.resolve(__dirname, "../../frontend/dist");
const destination = path.resolve(__dirname, "../renderer-dist");

if (!fs.existsSync(path.join(source, "index.html"))) {
  throw new Error("frontend/dist/index.html não encontrado. Execute o build do frontend antes do empacotamento.");
}

fs.rmSync(destination, { recursive: true, force: true });
fs.cpSync(source, destination, { recursive: true });

// Electron carrega o renderer pelo protocolo file://. O build web usa caminhos
// absolutos, então tornamos apenas o shell inicial relativo para o app instalado.
const indexPath = path.join(destination, "index.html");
let index = fs.readFileSync(indexPath, "utf8");
index = index
  .replaceAll('href="/manifest.webmanifest"', 'href="./manifest.webmanifest"')
  .replaceAll('href="/icons/', 'href="./icons/')
  .replaceAll('href="/assets/', 'href="./assets/')
  .replaceAll('src="/assets/', 'src="./assets/');
fs.writeFileSync(indexPath, index, "utf8");

console.log(`Renderer local preparado em ${destination}`);

