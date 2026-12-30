// Ejecuta un archivo TypeScript del proyecto con Vite, sin dependencias extra: node herramientas/correr.mjs archivo.ts [opciones]
import { runnerImport } from 'vite';

const [, , archivo, ...resto] = process.argv;
process.argv = [process.argv[0], archivo, ...resto];
await runnerImport(archivo, { configFile: false, logLevel: 'warn' });
