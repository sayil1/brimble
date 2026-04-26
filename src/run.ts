import { mkdtemp } from "fs/promises";
import db from "./db.js";
import { spawn } from 'child_process';
import { join } from "path/posix";
import { tmpdir } from "os";
import { startContainer } from "./start-container.js";
import { logEmitter } from "./logs.js"; 

const railpackPath = '/usr/local/bin/railpack';

const log = (id: string, message: string) => {
    console.log(`[BUILD ${id}]: ${message}`);
    logEmitter.emit('log', { id, message });
    db.prepare('INSERT INTO logs (deploy_id, message) VALUES (?, ?)').run(id, message);
};

export async function run(id: string, gitUrl: string) {
    try {
        db.prepare('UPDATE deployments SET status = ? WHERE id = ?').run('BUILDING', id);
        log(id, '🔨 Cloning repository...');

        const tempDir = await mkdtemp(join(tmpdir(), `brimble-${id}`));

        await new Promise<void>((resolve, reject) => {
            const git = spawn('git', ['clone', gitUrl, tempDir]);

            git.stdout.on('data', (d) => log(id, d.toString()));
            git.stderr.on('data', (d) => log(id, d.toString())); 

            git.on('close', (code) => {
                if (code === 0) {
                    log(id, 'Clone complete.');
                    resolve();
                } else {
                    reject(new Error(`git clone failed with code ${code}`));
                }
            });

            git.on('error', reject);
        });

        log(id, '📦 Building image with Railpack...');

        const build = spawn(railpackPath, ['build', '--name', `app-${id}`, tempDir], {
            env: {
                ...process.env,
                BUILDKIT_HOST: 'docker-container://buildkit'
            }
        });

        build.on('error', (err) => {
            log(id, `Failed to start build: ${err.message}`);
            handleFailure(id, `Internal System Error: ${err.message}`);
        });

        build.stdout.on('data', (data) => log(id, data.toString()));
        build.stderr.on('data', (data) => log(id, data.toString()));

        build.on('close', async (code) => {
            if (code === 0) {
                log(id, 'Build complete. Starting container...');
                db.prepare('UPDATE deployments SET status = ? WHERE id = ?').run('DEPLOYING', id);

                const port = await startContainer(id);
                log(id, ` Container running on port ${port}`);

                db.prepare('UPDATE deployments SET status = ?, port = ? WHERE id = ?')
                    .run('DEPLOYING', port, id);

                handleSuccess(id);
                log(id, `🌍 Live at http://localhost/app-${id}/`);
            } else {
                handleFailure(id, `Build failed with exit code ${code}`);
            }
        });

    } catch (err: any) {
        log(id, `Error: ${err.message}`);
        handleFailure(id, err.message);
    }
}

function handleFailure(id: string, reason: string) {
    log(id, `Deployment failed: ${reason}`);
    db.prepare('UPDATE deployments SET status = ? WHERE id = ?').run('FAILED', id);
}

function handleSuccess(id: string) {
    db.prepare('UPDATE deployments SET status = ? WHERE id = ?').run('RUNNING', id);
}