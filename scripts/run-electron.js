const { spawn } = require('child_process');
const path = require('path');

const electronExe = require('electron');
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
if (process.argv.includes('--dev')) {
  env.MANIA_DEV = '1';
}

const child = spawn(electronExe, [path.resolve(__dirname, '..')], {
  stdio: 'inherit',
  env
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
